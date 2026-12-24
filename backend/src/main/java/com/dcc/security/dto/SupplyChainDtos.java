package com.dcc.security.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class SupplyChainDtos {
    private SupplyChainDtos() {}

    public record VulnerabilityFindingRequest(
        String vulnerabilityId,
        String packageName,
        String installedVersion,
        String fixedVersion,
        String severity,
        String title,
        String primaryUrl
    ) {}

    public record SupplyChainReportRequest(
        String projectPath,
        String projectUrl,
        Long pipelineId,
        String pipelineUrl,
        String commitSha,
        String imageReference,
        String imageDigest,
        Integer criticalCount,
        Integer highCount,
        Integer mediumCount,
        Integer lowCount,
        Integer unknownCount,
        String sbomFormat,
        String sbomDigest,
        Integer sbomComponentCount,
        String sbomArtifactName,
        String trivyArtifactName,
        Boolean signatureVerified,
        String signatureVerificationMethod,
        String signerIdentity,
        String signatureIssuer,
        String scannedAt,
        List<VulnerabilityFindingRequest> findings
    ) {}

    public record SupplyChainOverviewResponse(
        long totalScans,
        long passedScans,
        long warningScans,
        long failedScans,
        long criticalVulnerabilities,
        long unverifiedSignatures,
        LocalDateTime latestScannedAt
    ) {}

    public record SupplyChainReportSummaryResponse(
        Long id,
        String projectPath,
        String projectUrl,
        Long pipelineId,
        String pipelineUrl,
        String commitSha,
        String imageReference,
        String imageDigest,
        String scanStatus,
        Integer criticalCount,
        Integer highCount,
        Integer mediumCount,
        Integer lowCount,
        Integer unknownCount,
        String sbomFormat,
        String sbomDigest,
        Integer sbomComponentCount,
        String sbomArtifactName,
        String trivyArtifactName,
        Boolean signatureVerified,
        String signatureVerificationMethod,
        String signerIdentity,
        String signatureIssuer,
        LocalDateTime scannedAt,
        LocalDateTime receivedAt
    ) {}

    public record VulnerabilityFindingResponse(
        Long id,
        String vulnerabilityId,
        String packageName,
        String installedVersion,
        String fixedVersion,
        String severity,
        String title,
        String primaryUrl
    ) {}

    public record SupplyChainReportDetailResponse(
        SupplyChainReportSummaryResponse report,
        List<VulnerabilityFindingResponse> findings
    ) {}
}
