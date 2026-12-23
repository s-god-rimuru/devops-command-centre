
CREATE TABLE alert_rules (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, rule_key VARCHAR(80) NOT NULL UNIQUE,
 display_name VARCHAR(160) NOT NULL, metric_key VARCHAR(80) NOT NULL,
 warning_threshold DECIMAL(20,4) NOT NULL, critical_threshold DECIMAL(20,4) NOT NULL,
 enabled BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
);
CREATE TABLE alert_events (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, rule_key VARCHAR(80) NOT NULL,
 agent_id CHAR(36) NOT NULL, hostname VARCHAR(255) NOT NULL,
 resource VARCHAR(255) NOT NULL DEFAULT 'host', severity VARCHAR(16) NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'FIRING', summary VARCHAR(500) NOT NULL,
 observed_value DECIMAL(20,4), threshold_value DECIMAL(20,4),
 first_seen_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 last_seen_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 acknowledged_at TIMESTAMP(6), acknowledged_by VARCHAR(120), resolved_at TIMESTAMP(6),
 CONSTRAINT fk_alert_events_agent FOREIGN KEY(agent_id) REFERENCES agents(agent_id) ON DELETE CASCADE,
 INDEX idx_alert_events_status_time(status,last_seen_at),
 INDEX idx_alert_events_agent_time(agent_id,last_seen_at)
);
INSERT INTO alert_rules(rule_key,display_name,metric_key,warning_threshold,critical_threshold) VALUES
('cpu_high','High CPU utilization','cpu_usage_percent',80,90),
('memory_high','High memory utilization','memory_usage_percent',85,95),
('disk_high','High filesystem utilization','disk_usage_percent',80,90),
('network_errors','Network errors and drops','network_error_count',1,10);
