ALTER TABLE k8s_cluster_snapshots
    ADD COLUMN resource_metrics_available BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN resource_metrics_error VARCHAR(500) NULL,
    ADD COLUMN node_metrics_json JSON NULL,
    ADD COLUMN pod_metrics_json JSON NULL;

CREATE TABLE k8s_resource_metrics (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cluster_id CHAR(36) NOT NULL,
    resource_type VARCHAR(8) NOT NULL,
    namespace VARCHAR(120) NULL,
    resource_name VARCHAR(255) NOT NULL,
    node_name VARCHAR(255) NULL,
    cpu_usage_millicores BIGINT NOT NULL DEFAULT 0,
    memory_usage_bytes BIGINT NOT NULL DEFAULT 0,
    cpu_capacity_millicores BIGINT NULL,
    memory_capacity_bytes BIGINT NULL,
    cpu_utilization_percent DECIMAL(7,2) NULL,
    memory_utilization_percent DECIMAL(7,2) NULL,
    collected_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_k8s_resource_metrics_cluster FOREIGN KEY (cluster_id)
        REFERENCES k8s_clusters(cluster_id) ON DELETE CASCADE,
    INDEX idx_k8s_resource_metrics_cluster_time (cluster_id, collected_at),
    INDEX idx_k8s_resource_metrics_type_name_time (cluster_id, resource_type, resource_name, collected_at),
    INDEX idx_k8s_resource_metrics_pod (cluster_id, namespace, resource_name, collected_at)
);

CREATE TABLE k8s_alert_rules (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_key VARCHAR(80) NOT NULL UNIQUE,
    display_name VARCHAR(160) NOT NULL,
    metric_key VARCHAR(80) NOT NULL,
    warning_threshold DECIMAL(20,4) NOT NULL,
    critical_threshold DECIMAL(20,4) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
);

CREATE TABLE k8s_alert_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cluster_id CHAR(36) NOT NULL,
    rule_key VARCHAR(80) NOT NULL,
    resource VARCHAR(255) NOT NULL DEFAULT 'cluster',
    severity VARCHAR(16) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'FIRING',
    summary VARCHAR(500) NOT NULL,
    observed_value DECIMAL(20,4) NULL,
    threshold_value DECIMAL(20,4) NULL,
    first_seen_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    last_seen_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    acknowledged_at TIMESTAMP(6) NULL,
    acknowledged_by VARCHAR(120) NULL,
    resolved_at TIMESTAMP(6) NULL,
    CONSTRAINT fk_k8s_alert_events_cluster FOREIGN KEY (cluster_id)
        REFERENCES k8s_clusters(cluster_id) ON DELETE CASCADE,
    INDEX idx_k8s_alert_events_status_time (status, last_seen_at),
    INDEX idx_k8s_alert_events_cluster_status (cluster_id, status, last_seen_at),
    INDEX idx_k8s_alert_events_rule_resource (cluster_id, rule_key, resource, status)
);

INSERT INTO k8s_alert_rules(rule_key, display_name, metric_key, warning_threshold, critical_threshold, enabled) VALUES
('k8s_nodes_not_ready', 'Kubernetes nodes not ready', 'nodes_not_ready', 1, 2, TRUE),
('k8s_pods_pending', 'Kubernetes pods pending', 'pending_pods', 1, 5, TRUE),
('k8s_pods_failed', 'Kubernetes pods failed', 'failed_pods', 1, 3, TRUE),
('k8s_image_pull_failures', 'Kubernetes image pull failures', 'image_pull_failed_pods', 1, 3, TRUE),
('k8s_workloads_unavailable', 'Kubernetes workloads unavailable', 'unhealthy_workloads', 1, 3, TRUE),
('k8s_pods_restarting', 'Pods with repeated restarts', 'pods_restarting', 1, 3, TRUE),
('k8s_node_cpu_high', 'Kubernetes node CPU utilization', 'node_cpu_percent', 80, 90, TRUE),
('k8s_node_memory_high', 'Kubernetes node memory utilization', 'node_memory_percent', 85, 95, TRUE),
('k8s_resource_metrics_unavailable', 'Kubernetes resource metrics unavailable', 'resource_metrics_available', 1, 1, FALSE);
-- This rule is evaluated by the backend lifecycle monitor when collector reports become stale.
INSERT INTO k8s_alert_rules(rule_key, display_name, metric_key, warning_threshold, critical_threshold, enabled) VALUES
('k8s_cluster_offline', 'Kubernetes cluster collector offline', 'cluster_offline', 1, 1, TRUE);
