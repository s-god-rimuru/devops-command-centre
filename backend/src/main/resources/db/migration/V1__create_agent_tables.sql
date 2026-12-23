
CREATE TABLE agents (
    agent_id CHAR(36) PRIMARY KEY,
    hostname VARCHAR(255) NOT NULL,
    platform VARCHAR(100) NOT NULL,
    os_version VARCHAR(255),
    agent_version VARCHAR(50),
    status VARCHAR(30) NOT NULL DEFAULT 'OFFLINE',
    credential_hash CHAR(64) NOT NULL UNIQUE,
    last_heartbeat_at TIMESTAMP(6) NULL,
    registered_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
        ON UPDATE CURRENT_TIMESTAMP(6),
    metadata JSON,
    INDEX idx_agents_status (status),
    INDEX idx_agents_last_heartbeat (last_heartbeat_at),
    INDEX idx_agents_hostname (hostname)
);

CREATE TABLE agent_enrollment_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    expires_at TIMESTAMP(6) NOT NULL,
    consumed_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_by VARCHAR(255),
    INDEX idx_enrollment_expiry (expires_at)
);
