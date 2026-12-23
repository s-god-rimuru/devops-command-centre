CREATE TABLE agent_metrics (
    id BIGINT NOT NULL AUTO_INCREMENT,
    agent_id CHAR(36) NOT NULL,
    cpu_usage_percent DECIMAL(5,2) NOT NULL,
    memory_used_bytes BIGINT NOT NULL,
    memory_total_bytes BIGINT NOT NULL,
    memory_usage_percent DECIMAL(5,2) NOT NULL,
    collected_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    PRIMARY KEY (id),

    CONSTRAINT fk_agent_metrics_agent
        FOREIGN KEY (agent_id)
        REFERENCES agents(agent_id)
        ON DELETE CASCADE,

    INDEX idx_agent_metrics_agent_time (agent_id, collected_at),
    INDEX idx_agent_metrics_collected_at (collected_at)
);
