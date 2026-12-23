package com.dcc.kubernetes;

import com.dcc.kubernetes.dto.KubernetesAlertEventResponse;
import com.dcc.kubernetes.dto.KubernetesAlertRuleResponse;
import com.dcc.kubernetes.dto.UpdateKubernetesAlertRuleRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.util.List;

@Service
public class KubernetesAlertService {
    private final JdbcTemplate jdbc;
    public KubernetesAlertService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public List<KubernetesAlertEventResponse> listEvents(String clusterId, String status) {
        StringBuilder sql = new StringBuilder("""
            SELECT e.id,e.cluster_id,c.cluster_name,c.site,e.rule_key,e.resource,e.severity,e.status,
              e.summary,e.observed_value,e.threshold_value,e.first_seen_at,e.last_seen_at,
              e.acknowledged_at,e.acknowledged_by,e.resolved_at
            FROM k8s_alert_events e JOIN k8s_clusters c ON c.cluster_id=e.cluster_id
            WHERE 1=1
            """);
        if (clusterId != null && !clusterId.isBlank()) sql.append(" AND e.cluster_id=?");
        if ("ACTIVE".equalsIgnoreCase(status)) sql.append(" AND e.status IN ('FIRING','ACKNOWLEDGED')");
        else if (status != null && !status.isBlank()) sql.append(" AND e.status=?");
        sql.append(" ORDER BY CASE e.severity WHEN 'CRITICAL' THEN 0 ELSE 1 END,e.last_seen_at DESC LIMIT 500");
        if (clusterId != null && !clusterId.isBlank() && status != null && !status.isBlank()
            && !"ACTIVE".equalsIgnoreCase(status) && !"ALL".equalsIgnoreCase(status)) {
            return jdbc.query(sql.toString(), (rs, n) -> mapEvent(rs), clusterId, status.toUpperCase());
        }
        if (clusterId != null && !clusterId.isBlank()) return jdbc.query(sql.toString(), (rs, n) -> mapEvent(rs), clusterId);
        if (status != null && !status.isBlank() && !"ACTIVE".equalsIgnoreCase(status)
            && !"ALL".equalsIgnoreCase(status)) {
            // Status-only filtering is intentionally supported for operator history views.
            return jdbc.query(sql.toString(), (rs, n) -> mapEvent(rs), status.toUpperCase());
        }
        return jdbc.query(sql.toString(), (rs, n) -> mapEvent(rs));
    }

    @Transactional(readOnly = true)
    public List<KubernetesAlertRuleResponse> listRules() {
        return jdbc.query("""
            SELECT id,rule_key,display_name,metric_key,warning_threshold,critical_threshold,enabled
            FROM k8s_alert_rules ORDER BY id
            """, (rs, n) -> new KubernetesAlertRuleResponse(
                rs.getLong("id"), rs.getString("rule_key"), rs.getString("display_name"),
                rs.getString("metric_key"), rs.getBigDecimal("warning_threshold"),
                rs.getBigDecimal("critical_threshold"), rs.getBoolean("enabled")));
    }

    @Transactional
    public void updateRule(long id, UpdateKubernetesAlertRuleRequest request) {
        if (request.criticalThreshold().compareTo(request.warningThreshold()) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Critical threshold must exceed warning threshold");
        }
        int updated = jdbc.update("""
            UPDATE k8s_alert_rules SET warning_threshold=?,critical_threshold=?,enabled=? WHERE id=?
            """, request.warningThreshold(), request.criticalThreshold(), request.enabled(), id);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Kubernetes alert rule not found");
    }

    @Transactional
    public void acknowledge(long id, String who) {
        int updated = jdbc.update("""
            UPDATE k8s_alert_events SET status='ACKNOWLEDGED',acknowledged_at=UTC_TIMESTAMP(6),acknowledged_by=?
            WHERE id=? AND status='FIRING'
            """, who == null || who.isBlank() ? "operator" : who, id);
        if (updated == 0) {
            Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM k8s_alert_events WHERE id=?", Integer.class, id);
            if (exists == null || exists == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Kubernetes alert not found");
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Kubernetes alert is no longer firing");
        }
    }

    private KubernetesAlertEventResponse mapEvent(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new KubernetesAlertEventResponse(
            rs.getLong("id"), rs.getString("cluster_id"), rs.getString("cluster_name"), rs.getString("site"),
            rs.getString("rule_key"), rs.getString("resource"), rs.getString("severity"), rs.getString("status"),
            rs.getString("summary"), rs.getBigDecimal("observed_value"), rs.getBigDecimal("threshold_value"),
            local(rs.getTimestamp("first_seen_at")), local(rs.getTimestamp("last_seen_at")),
            local(rs.getTimestamp("acknowledged_at")), rs.getString("acknowledged_by"), local(rs.getTimestamp("resolved_at")));
    }

    private java.time.LocalDateTime local(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
}
