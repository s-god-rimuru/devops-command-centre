package com.dcc.security;

import com.dcc.security.dto.SupplyChainDtos.SupplyChainReportRequest;
import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "supply_chain_scans")
public class SupplyChainScan {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_path", nullable = false, length = 255)
    private String projectPath;
    @Column(name = "project_url", length = 512)
    private String projectUrl;
    @Column(name = "pipeline_id", nullable = false)
    private Long pipelineId;
    @Column(name = "pipeline_url", length = 512)
    private String pipelineUrl;
    @Column(name = "commit_sha", length = 64)
    private String commitSha;
    @Column(name = "image_reference", nullable = false, length = 512)
    private String imageReference;
    @Column(name = "image_digest", nullable = false, length = 80)
    private String imageDigest;
    @Column(name = "scan_status", nullable = false, length = 16)
    private String scanStatus;
    @Column(name = "critical_count", nullable = false)
    private Integer criticalCount;
    @Column(name = "high_count", nullable = false)
    private Integer highCount;
    @Column(name = "medium_count", nullable = false)
    private Integer mediumCount;
    @Column(name = "low_count", nullable = false)
    private Integer lowCount;
    @Column(name = "unknown_count", nullable = false)
    private Integer unknownCount;
    @Column(name = "sbom_format", nullable = false, length = 32)
    private String sbomFormat;
    @Column(name = "sbom_digest", nullable = false, length = 80)
    private String sbomDigest;
    @Column(name = "sbom_component_count", nullable = false)
    private Integer sbomComponentCount;
    @Column(name = "sbom_artifact_name", nullable = false, length = 255)
    private String sbomArtifactName;
    @Column(name = "trivy_artifact_name", nullable = false, length = 255)
    private String trivyArtifactName;
    @Column(name = "signature_verified", nullable = false)
    private Boolean signatureVerified;
    @Column(name = "signature_verification_method", length = 64)
    private String signatureVerificationMethod;
    @Column(name = "signer_identity", length = 512)
    private String signerIdentity;
    @Column(name = "signature_issuer", length = 512)
    private String signatureIssuer;
    @Column(name = "scanned_at", nullable = false)
    private LocalDateTime scannedAt;
    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt;

    @OneToMany(mappedBy = "scan", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<SupplyChainFinding> findings = new ArrayList<>();

    protected SupplyChainScan() {}

    public void apply(SupplyChainReportRequest request, String derivedStatus, LocalDateTime scanTime) {
        this.projectPath = request.projectPath().trim();
        this.projectUrl = request.projectUrl();
        this.pipelineId = request.pipelineId();
        this.pipelineUrl = request.pipelineUrl();
        this.commitSha = request.commitSha();
        this.imageReference = request.imageReference().trim();
        this.imageDigest = request.imageDigest().trim().toLowerCase();
        this.scanStatus = derivedStatus;
        this.criticalCount = request.criticalCount();
        this.highCount = request.highCount();
        this.mediumCount = request.mediumCount();
        this.lowCount = request.lowCount();
        this.unknownCount = request.unknownCount();
        this.sbomFormat = request.sbomFormat().trim();
        this.sbomDigest = request.sbomDigest().trim().toLowerCase();
        this.sbomComponentCount = request.sbomComponentCount();
        this.sbomArtifactName = request.sbomArtifactName().trim();
        this.trivyArtifactName = request.trivyArtifactName().trim();
        this.signatureVerified = request.signatureVerified();
        this.signatureVerificationMethod = request.signatureVerificationMethod();
        this.signerIdentity = request.signerIdentity();
        this.signatureIssuer = request.signatureIssuer();
        this.scannedAt = scanTime == null ? LocalDateTime.now(ZoneOffset.UTC) : scanTime;
        this.receivedAt = LocalDateTime.now(ZoneOffset.UTC);
        this.findings.clear();
    }

    public void addFinding(SupplyChainFinding finding) {
        finding.setScan(this);
        this.findings.add(finding);
    }

    public Long getId() { return id; }
    public String getProjectPath() { return projectPath; }
    public String getProjectUrl() { return projectUrl; }
    public Long getPipelineId() { return pipelineId; }
    public String getPipelineUrl() { return pipelineUrl; }
    public String getCommitSha() { return commitSha; }
    public String getImageReference() { return imageReference; }
    public String getImageDigest() { return imageDigest; }
    public String getScanStatus() { return scanStatus; }
    public Integer getCriticalCount() { return criticalCount; }
    public Integer getHighCount() { return highCount; }
    public Integer getMediumCount() { return mediumCount; }
    public Integer getLowCount() { return lowCount; }
    public Integer getUnknownCount() { return unknownCount; }
    public String getSbomFormat() { return sbomFormat; }
    public String getSbomDigest() { return sbomDigest; }
    public Integer getSbomComponentCount() { return sbomComponentCount; }
    public String getSbomArtifactName() { return sbomArtifactName; }
    public String getTrivyArtifactName() { return trivyArtifactName; }
    public Boolean getSignatureVerified() { return signatureVerified; }
    public String getSignatureVerificationMethod() { return signatureVerificationMethod; }
    public String getSignerIdentity() { return signerIdentity; }
    public String getSignatureIssuer() { return signatureIssuer; }
    public LocalDateTime getScannedAt() { return scannedAt; }
    public LocalDateTime getReceivedAt() { return receivedAt; }
    public List<SupplyChainFinding> getFindings() { return findings; }
}
