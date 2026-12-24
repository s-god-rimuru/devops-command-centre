CREATE TABLE supply_chain_scans (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_path VARCHAR(255) NOT NULL,
    project_url VARCHAR(512) NULL,
    pipeline_id BIGINT NOT NULL,
    pipeline_url VARCHAR(512) NULL,
    commit_sha VARCHAR(64) NULL,
    image_reference VARCHAR(512) NOT NULL,
    image_digest VARCHAR(80) NOT NULL,
    scan_status VARCHAR(16) NOT NULL,
    critical_count INT NOT NULL DEFAULT 0,
    high_count INT NOT NULL DEFAULT 0,
    medium_count INT NOT NULL DEFAULT 0,
    low_count INT NOT NULL DEFAULT 0,
    unknown_count INT NOT NULL DEFAULT 0,
    sbom_format VARCHAR(32) NOT NULL,
    sbom_digest VARCHAR(80) NOT NULL,
    sbom_component_count INT NOT NULL DEFAULT 0,
    sbom_artifact_name VARCHAR(255) NOT NULL,
    trivy_artifact_name VARCHAR(255) NOT NULL,
    signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
    signature_verification_method VARCHAR(64) NULL,
    signer_identity VARCHAR(512) NULL,
    signature_issuer VARCHAR(512) NULL,
    scanned_at TIMESTAMP(6) NOT NULL,
    received_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uq_supply_chain_pipeline_image
        UNIQUE (project_path, pipeline_id, image_digest),
    INDEX idx_supply_chain_scanned_at (scanned_at),
    INDEX idx_supply_chain_status_scanned (scan_status, scanned_at),
    INDEX idx_supply_chain_image_digest (image_digest)
);

CREATE TABLE supply_chain_findings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    scan_id BIGINT NOT NULL,
    vulnerability_id VARCHAR(100) NOT NULL,
    package_name VARCHAR(255) NOT NULL,
    installed_version VARCHAR(255) NULL,
    fixed_version VARCHAR(255) NULL,
    severity VARCHAR(16) NOT NULL,
    title VARCHAR(1000) NULL,
    primary_url VARCHAR(1024) NULL,
    CONSTRAINT fk_supply_chain_findings_scan
        FOREIGN KEY (scan_id) REFERENCES supply_chain_scans(id) ON DELETE CASCADE,
    INDEX idx_supply_chain_findings_scan (scan_id),
    INDEX idx_supply_chain_findings_severity (severity)
);
