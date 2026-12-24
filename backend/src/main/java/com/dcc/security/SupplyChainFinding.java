package com.dcc.security;

import com.dcc.security.dto.SupplyChainDtos.VulnerabilityFindingRequest;
import jakarta.persistence.*;

@Entity
@Table(name = "supply_chain_findings")
public class SupplyChainFinding {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "scan_id", nullable = false)
    private SupplyChainScan scan;

    @Column(name = "vulnerability_id", nullable = false, length = 100)
    private String vulnerabilityId;
    @Column(name = "package_name", nullable = false, length = 255)
    private String packageName;
    @Column(name = "installed_version", length = 255)
    private String installedVersion;
    @Column(name = "fixed_version", length = 255)
    private String fixedVersion;
    @Column(name = "severity", nullable = false, length = 16)
    private String severity;
    @Column(name = "title", length = 1000)
    private String title;
    @Column(name = "primary_url", length = 1024)
    private String primaryUrl;

    protected SupplyChainFinding() {}

    public SupplyChainFinding(VulnerabilityFindingRequest request) {
        this.vulnerabilityId = request.vulnerabilityId().trim();
        this.packageName = request.packageName().trim();
        this.installedVersion = request.installedVersion();
        this.fixedVersion = request.fixedVersion();
        this.severity = request.severity().trim().toUpperCase();
        this.title = request.title();
        this.primaryUrl = request.primaryUrl();
    }

    void setScan(SupplyChainScan scan) { this.scan = scan; }
    public Long getId() { return id; }
    public String getVulnerabilityId() { return vulnerabilityId; }
    public String getPackageName() { return packageName; }
    public String getInstalledVersion() { return installedVersion; }
    public String getFixedVersion() { return fixedVersion; }
    public String getSeverity() { return severity; }
    public String getTitle() { return title; }
    public String getPrimaryUrl() { return primaryUrl; }
}
