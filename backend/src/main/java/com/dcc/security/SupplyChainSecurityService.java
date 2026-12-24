package com.dcc.security;

import com.dcc.security.dto.SupplyChainDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class SupplyChainSecurityService {
    private static final Set<String> SEVERITIES = Set.of("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN");
    private final SupplyChainScanRepository repository;
    private final byte[] ingestToken;

    public SupplyChainSecurityService(
        SupplyChainScanRepository repository,
        @Value("${DCC_SUPPLY_CHAIN_INGEST_TOKEN:}") String ingestToken
    ) {
        this.repository = repository;
        this.ingestToken = ingestToken == null ? new byte[0] : ingestToken.getBytes(StandardCharsets.UTF_8);
    }

    @Transactional
    public SupplyChainReportSummaryResponse ingest(String suppliedToken, SupplyChainReportRequest request) {
        authenticate(suppliedToken);
        validate(request);
        String status = deriveStatus(request);
        LocalDateTime scannedAt = parseScannedAt(request.scannedAt());
        String imageDigest = request.imageDigest().trim().toLowerCase(Locale.ROOT);

        SupplyChainScan scan = repository.findByProjectPathAndPipelineIdAndImageDigest(
            request.projectPath().trim(), request.pipelineId(), imageDigest
        ).orElseGet(SupplyChainScan::new);
        scan.apply(request, status, scannedAt);
        List<VulnerabilityFindingRequest> findings = request.findings() == null ? List.of() : request.findings();
        for (VulnerabilityFindingRequest finding : findings) scan.addFinding(new SupplyChainFinding(finding));

        return toSummary(repository.saveAndFlush(scan));
    }

    @Transactional(readOnly = true)
    public SupplyChainOverviewResponse overview() {
        long total = repository.count();
        SupplyChainScan latest = repository.findTopByOrderByScannedAtDesc().orElse(null);
        Long criticalTotal = repository.sumCriticalFindings();
        return new SupplyChainOverviewResponse(
            total,
            repository.countByScanStatus("PASS"),
            repository.countByScanStatus("WARN"),
            repository.countByScanStatus("FAIL"),
            criticalTotal == null ? 0 : criticalTotal,
            repository.countBySignatureVerifiedFalse(),
            latest == null ? null : latest.getScannedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<SupplyChainReportSummaryResponse> reports(int requestedLimit) {
        int limit = Math.max(1, Math.min(requestedLimit, 100));
        return repository.findTop100ByOrderByScannedAtDescIdDesc().stream()
            .limit(limit).map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public SupplyChainReportDetailResponse report(long id) {
        if (id <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Report id must be positive");
        SupplyChainScan scan = repository.findWithFindingsById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Supply-chain report not found"));
        List<VulnerabilityFindingResponse> findings = scan.getFindings().stream()
            .map(f -> new VulnerabilityFindingResponse(f.getId(), f.getVulnerabilityId(), f.getPackageName(),
                f.getInstalledVersion(), f.getFixedVersion(), f.getSeverity(), f.getTitle(), f.getPrimaryUrl()))
            .toList();
        return new SupplyChainReportDetailResponse(toSummary(scan), findings);
    }

    private void authenticate(String suppliedToken) {
        if (ingestToken.length < 32) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Supply-chain ingestion is disabled: configure a token of at least 32 characters on the DCC backend");
        }
        byte[] candidate = suppliedToken == null ? new byte[0] : suppliedToken.getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(ingestToken, candidate)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid supply-chain ingestion token");
        }
    }

    private void validate(SupplyChainReportRequest r) {
        if (r == null) bad("Request body is required");
        requireText(r.projectPath(), 255, "projectPath");
        requirePositive(r.pipelineId(), "pipelineId");
        requireText(r.imageReference(), 512, "imageReference");
        if (r.imageDigest() == null || !r.imageDigest().matches("(?i)^sha256:[0-9a-f]{64}$")) bad("imageDigest must be a sha256 digest");
        if (r.commitSha() != null && r.commitSha().length() > 64) bad("commitSha is too long");
        validateOptionalHttpUrl(r.projectUrl(), "projectUrl", 512);
        validateOptionalHttpUrl(r.pipelineUrl(), "pipelineUrl", 512);
        nonNegative(r.criticalCount(), "criticalCount");
        nonNegative(r.highCount(), "highCount");
        nonNegative(r.mediumCount(), "mediumCount");
        nonNegative(r.lowCount(), "lowCount");
        nonNegative(r.unknownCount(), "unknownCount");
        requireText(r.sbomFormat(), 32, "sbomFormat");
        if (r.sbomDigest() == null || !r.sbomDigest().matches("(?i)^sha256:[0-9a-f]{64}$")) bad("sbomDigest must be a sha256 digest");
        nonNegative(r.sbomComponentCount(), "sbomComponentCount");
        requireArtifactName(r.sbomArtifactName(), "sbomArtifactName");
        requireArtifactName(r.trivyArtifactName(), "trivyArtifactName");
        if (r.signatureVerified() == null) bad("signatureVerified is required");
        if (r.signatureVerificationMethod() != null && r.signatureVerificationMethod().length() > 64) bad("signatureVerificationMethod is too long");
        if (r.signerIdentity() != null && r.signerIdentity().length() > 512) bad("signerIdentity is too long");
        if (r.signatureIssuer() != null && r.signatureIssuer().length() > 512) bad("signatureIssuer is too long");
        List<VulnerabilityFindingRequest> findings = r.findings() == null ? List.of() : r.findings();
        if (findings.size() > 50) bad("A maximum of 50 top findings may be submitted");
        for (VulnerabilityFindingRequest f : findings) {
            if (f == null) bad("Finding cannot be null");
            requireText(f.vulnerabilityId(), 100, "finding.vulnerabilityId");
            requireText(f.packageName(), 255, "finding.packageName");
            if (f.installedVersion() != null && f.installedVersion().length() > 255) bad("finding.installedVersion is too long");
            if (f.fixedVersion() != null && f.fixedVersion().length() > 255) bad("finding.fixedVersion is too long");
            if (f.severity() == null || !SEVERITIES.contains(f.severity().toUpperCase(Locale.ROOT))) bad("finding.severity is invalid");
            if (f.title() != null && f.title().length() > 1000) bad("finding.title is too long");
            validateOptionalHttpUrl(f.primaryUrl(), "finding.primaryUrl", 1024);
        }
        parseScannedAt(r.scannedAt());
    }

    private static String deriveStatus(SupplyChainReportRequest r) {
        if (!Boolean.TRUE.equals(r.signatureVerified()) || r.criticalCount() > 0) return "FAIL";
        if (r.highCount() > 0 || r.unknownCount() > 0) return "WARN";
        return "PASS";
    }

    private static LocalDateTime parseScannedAt(String value) {
        if (value == null || value.isBlank()) return LocalDateTime.now(ZoneOffset.UTC);
        try { return OffsetDateTime.parse(value).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime(); }
        catch (DateTimeParseException ignored) {
            try { return LocalDateTime.parse(value); }
            catch (DateTimeParseException ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scannedAt must be an ISO-8601 timestamp"); }
        }
    }

    private static void validateOptionalHttpUrl(String value, String field, int maxLength) {
        if (value == null || value.isBlank()) return;
        if (value.length() > maxLength) bad(field + " is too long");
        try {
            URI uri = URI.create(value);
            if (!("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null || uri.getUserInfo() != null) bad(field + " must be an HTTP(S) URL without embedded credentials");
        } catch (IllegalArgumentException ex) { bad(field + " is not a valid URL"); }
    }

    private static void requireArtifactName(String value, String field) {
        requireText(value, 255, field);
        if (value.contains("/") || value.contains("\\") || value.contains("..")) bad(field + " must be a filename, not a path");
    }

    private static void requirePositive(Long value, String field) { if (value == null || value <= 0) bad(field + " must be positive"); }
    private static void nonNegative(Integer value, String field) { if (value == null || value < 0) bad(field + " must be zero or greater"); }
    private static void requireText(String value, int max, String field) { if (value == null || value.isBlank() || value.length() > max) bad(field + " is required and must be at most " + max + " characters"); }
    private static void bad(String message) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }

    private SupplyChainReportSummaryResponse toSummary(SupplyChainScan s) {
        return new SupplyChainReportSummaryResponse(s.getId(), s.getProjectPath(), s.getProjectUrl(), s.getPipelineId(), s.getPipelineUrl(),
            s.getCommitSha(), s.getImageReference(), s.getImageDigest(), s.getScanStatus(), s.getCriticalCount(), s.getHighCount(),
            s.getMediumCount(), s.getLowCount(), s.getUnknownCount(), s.getSbomFormat(), s.getSbomDigest(), s.getSbomComponentCount(),
            s.getSbomArtifactName(), s.getTrivyArtifactName(), s.getSignatureVerified(), s.getSignatureVerificationMethod(),
            s.getSignerIdentity(), s.getSignatureIssuer(), s.getScannedAt(), s.getReceivedAt());
    }
}
