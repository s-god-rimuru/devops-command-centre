package com.dcc.kubernetes;

import com.dcc.kubernetes.dto.KubernetesSnapshotRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class KubernetesAlertEvaluator {
    private final JdbcTemplate jdbc;

    public KubernetesAlertEvaluator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public void evaluate(String clusterId, KubernetesSnapshotRequest snapshot) {
        Map<String, Rule> rules = new HashMap<>();
        jdbc.query("SELECT rule_key,warning_threshold,critical_threshold,enabled FROM k8s_alert_rules", rs -> {
            rules.put(rs.getString("rule_key"), new Rule(
                rs.getString("rule_key"), rs.getBigDecimal("warning_threshold"),
                rs.getBigDecimal("critical_threshold"), rs.getBoolean("enabled")));
        });

        Set<String> activeKeys = new HashSet<>();
        long nodesNotReady = snapshot.nodes().stream().filter(n -> !Boolean.TRUE.equals(n.ready())).count();
        long pendingPods = snapshot.pods().stream().filter(p -> "Pending".equalsIgnoreCase(p.phase())).count();
        long failedPods = snapshot.pods().stream().filter(p -> "Failed".equalsIgnoreCase(p.phase())).count();
        long imagePullFailures = snapshot.pods().stream().filter(p ->
            "ImagePullBackOff".equalsIgnoreCase(p.reason()) || "ErrImagePull".equalsIgnoreCase(p.reason())
        ).count();
        long unavailableWorkloads = snapshot.workloads().stream().filter(w ->
            number(w.readyReplicas()) < number(w.desiredReplicas())).count();
        long restartingPods = snapshot.pods().stream().filter(p -> number(p.restartCount()) >= 5).count();

        consider(rules.get("k8s_nodes_not_ready"), clusterId, "cluster", nodesNotReady,
            "Kubernetes nodes not ready: " + nodesNotReady, activeKeys);
        consider(rules.get("k8s_pods_pending"), clusterId, "cluster", pendingPods,
            "Kubernetes pods pending: " + pendingPods, activeKeys);
        consider(rules.get("k8s_pods_failed"), clusterId, "cluster", failedPods,
            "Kubernetes pods failed: " + failedPods, activeKeys);
        consider(rules.get("k8s_image_pull_failures"), clusterId, "cluster", imagePullFailures,
            "Pods with ImagePullBackOff or ErrImagePull: " + imagePullFailures, activeKeys);
        consider(rules.get("k8s_workloads_unavailable"), clusterId, "cluster", unavailableWorkloads,
            "Kubernetes workloads below desired ready replicas: " + unavailableWorkloads, activeKeys);
        consider(rules.get("k8s_pods_restarting"), clusterId, "cluster", restartingPods,
            "Pods with at least five container restarts: " + restartingPods, activeKeys);

        if (Boolean.TRUE.equals(snapshot.resourceMetricsAvailable())) {
            for (var metric : safe(snapshot.nodeMetrics())) {
                consider(rules.get("k8s_node_cpu_high"), clusterId, "node:" + metric.name(),
                    decimal(metric.cpuUtilizationPercent()), "Node CPU utilization on " + metric.name(), activeKeys);
                consider(rules.get("k8s_node_memory_high"), clusterId, "node:" + metric.name(),
                    decimal(metric.memoryUtilizationPercent()), "Node memory utilization on " + metric.name(), activeKeys);
            }
            consider(rules.get("k8s_resource_metrics_unavailable"), clusterId, "cluster", 0,
                "Kubernetes resource metrics are available", activeKeys);
        } else {
            consider(rules.get("k8s_resource_metrics_unavailable"), clusterId, "cluster", 1,
                "Kubernetes Metrics API unavailable: " + safeText(snapshot.resourceMetricsError()), activeKeys);
        }

        resolveUnobserved(clusterId, activeKeys);
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void detectOfflineClusters() {
        List<String> offline = jdbc.query("""
            SELECT cluster_id FROM k8s_clusters
            WHERE last_report_at IS NOT NULL
              AND last_report_at < UTC_TIMESTAMP(6) - INTERVAL 90 SECOND
            """, (rs, row) -> rs.getString(1));
        Set<String> offlineIds = new HashSet<>(offline);
        List<String> all = jdbc.query("SELECT cluster_id FROM k8s_clusters", (rs, row) -> rs.getString(1));
        for (String clusterId : all) {
            if (offlineIds.contains(clusterId)) {
                Map<String, Rule> rule = loadRule("k8s_cluster_offline");
                if (!rule.isEmpty()) consider(rule.get("k8s_cluster_offline"), clusterId, "cluster", 1,
                    "No Kubernetes collector report received for more than 90 seconds", new HashSet<>());
            } else {
                jdbc.update("""
                    UPDATE k8s_alert_events SET status='RESOLVED',resolved_at=UTC_TIMESTAMP(6)
                    WHERE cluster_id=? AND rule_key='k8s_cluster_offline'
                      AND status IN ('FIRING','ACKNOWLEDGED')
                    """, clusterId);
            }
        }
    }

    private Map<String, Rule> loadRule(String key) {
        Map<String, Rule> result = new HashMap<>();
        jdbc.query("SELECT rule_key,warning_threshold,critical_threshold,enabled FROM k8s_alert_rules WHERE rule_key=?",
            rs -> {
                result.put(rs.getString("rule_key"), new Rule(rs.getString("rule_key"),
                    rs.getBigDecimal("warning_threshold"), rs.getBigDecimal("critical_threshold"), rs.getBoolean("enabled")));
            }, key);
        return result;
    }

    private void consider(Rule rule, String clusterId, String resource, long value, String label, Set<String> active) {
        consider(rule, clusterId, resource, BigDecimal.valueOf(value), label, active);
    }

    private void consider(Rule rule, String clusterId, String resource, BigDecimal value, String label, Set<String> active) {
        if (rule == null || !rule.enabled()) return;
        String key = rule.key() + "|" + resource;
        if (value.compareTo(rule.critical()) >= 0) {
            fire(rule, clusterId, resource, "CRITICAL", label + " = " + value + " (critical threshold " + rule.critical() + ")", value, rule.critical());
            active.add(key);
        } else if (value.compareTo(rule.warning()) >= 0) {
            fire(rule, clusterId, resource, "WARNING", label + " = " + value + " (warning threshold " + rule.warning() + ")", value, rule.warning());
            active.add(key);
        }
    }

    private void fire(Rule rule, String clusterId, String resource, String severity,
                      String summary, BigDecimal observed, BigDecimal threshold) {
        List<Long> ids = jdbc.query("""
            SELECT id FROM k8s_alert_events WHERE cluster_id=? AND rule_key=? AND resource=?
              AND status IN ('FIRING','ACKNOWLEDGED') ORDER BY id DESC LIMIT 1
            """, (rs, row) -> rs.getLong(1), clusterId, rule.key(), resource);
        if (ids.isEmpty()) {
            jdbc.update("""
                INSERT INTO k8s_alert_events(cluster_id,rule_key,resource,severity,status,summary,observed_value,threshold_value)
                VALUES(?,?,?,?,'FIRING',?,?,?)
                """, clusterId, rule.key(), resource, severity, summary, observed, threshold);
        } else {
            jdbc.update("""
                UPDATE k8s_alert_events SET severity=?,summary=?,observed_value=?,threshold_value=?,
                    last_seen_at=UTC_TIMESTAMP(6) WHERE id=?
                """, severity, summary, observed, threshold, ids.get(0));
        }
    }

    private void resolveUnobserved(String clusterId, Set<String> activeKeys) {
        List<ActiveAlert> current = jdbc.query("""
            SELECT id,rule_key,resource FROM k8s_alert_events
            WHERE cluster_id=? AND status IN ('FIRING','ACKNOWLEDGED')
            """, (rs, row) -> new ActiveAlert(rs.getLong("id"), rs.getString("rule_key"), rs.getString("resource")), clusterId);
        for (ActiveAlert alert : current) {
            if (!activeKeys.contains(alert.ruleKey() + "|" + alert.resource())) {
                jdbc.update("UPDATE k8s_alert_events SET status='RESOLVED',resolved_at=UTC_TIMESTAMP(6) WHERE id=?",
                    alert.id());
            }
        }
    }

    private List<KubernetesSnapshotRequest.NodeResourceMetric> safe(List<KubernetesSnapshotRequest.NodeResourceMetric> values) {
        return values == null ? List.of() : values;
    }
    private int number(Integer value) { return value == null ? 0 : value; }
    private BigDecimal decimal(Double value) { return value == null ? BigDecimal.ZERO : BigDecimal.valueOf(value); }
    private String safeText(String value) { return value == null || value.isBlank() ? "collector did not provide details" : value; }

    private record Rule(String key, BigDecimal warning, BigDecimal critical, boolean enabled) {}
    private record ActiveAlert(long id, String ruleKey, String resource) {}
}
