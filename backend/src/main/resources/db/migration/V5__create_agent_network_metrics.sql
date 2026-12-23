CREATE TABLE agent_network_metrics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    agent_id CHAR(36) NOT NULL,

    interface_name VARCHAR(64) NOT NULL,
    interface_index INT NOT NULL DEFAULT 0,
    mac_address VARCHAR(32),
    ip_addresses VARCHAR(512),
    oper_state VARCHAR(16) NOT NULL DEFAULT 'unknown',

    rx_bytes BIGINT NOT NULL,
    tx_bytes BIGINT NOT NULL,
    rx_packets BIGINT NOT NULL,
    tx_packets BIGINT NOT NULL,
    rx_errors BIGINT NOT NULL,
    tx_errors BIGINT NOT NULL,
    rx_dropped BIGINT NOT NULL,
    tx_dropped BIGINT NOT NULL,

    rx_bytes_per_second DECIMAL(20,2) NOT NULL DEFAULT 0,
    tx_bytes_per_second DECIMAL(20,2) NOT NULL DEFAULT 0,
    rx_packets_per_second DECIMAL(20,2) NOT NULL DEFAULT 0,
    tx_packets_per_second DECIMAL(20,2) NOT NULL DEFAULT 0,

    collected_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_agent_network_metrics_agent
        FOREIGN KEY (agent_id)
        REFERENCES agents(agent_id)
        ON DELETE CASCADE,

    INDEX idx_network_agent_interface_time
        (agent_id, interface_name, collected_at),
    INDEX idx_network_agent_time (agent_id, collected_at),
    INDEX idx_network_collected_at (collected_at)
);
