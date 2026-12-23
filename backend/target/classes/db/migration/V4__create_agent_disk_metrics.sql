CREATE TABLE agent_disk_metrics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,

    agent_id CHAR(36) NOT NULL,

    mount_point VARCHAR(255) NOT NULL,
    filesystem VARCHAR(100),

    total_bytes BIGINT NOT NULL,
    used_bytes BIGINT NOT NULL,
    available_bytes BIGINT NOT NULL,

    usage_percent DECIMAL(5,2) NOT NULL,

    collected_at TIMESTAMP(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_agent_disk_metrics_agent
        FOREIGN KEY (agent_id)
        REFERENCES agents(agent_id)
        ON DELETE CASCADE,

    INDEX idx_disk_agent_mount_time
        (agent_id, mount_point, collected_at),

    INDEX idx_disk_collected_at (collected_at)
);
