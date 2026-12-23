package com.dcc.kubernetes;

import com.dcc.kubernetes.dto.KubernetesClusterDetailResponse;
import com.dcc.kubernetes.dto.KubernetesClusterRegistrationRequest;
import com.dcc.kubernetes.dto.KubernetesClusterRegistrationResponse;
import com.dcc.kubernetes.dto.KubernetesClusterSummaryResponse;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest;
import com.dcc.kubernetes.dto.KubernetesResourceMetricResponse;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.Base64;

@Service
public class KubernetesMonitoringService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final String enrollmentToken;
    private final KubernetesAlertEvaluator alertEvaluator;
    private final SecureRandom secureRandom = new SecureRandom();

    public KubernetesMonitoringService(
        JdbcTemplate jdbc,
        ObjectMapper objectMapper,
        KubernetesAlertEvaluator alertEvaluator,
        @Value("${DCC_K8S_ENROLLMENT_TOKEN:}") String enrollmentToken
    ) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.alertEvaluator = alertEvaluator;
        this.enrollmentToken = enrollmentToken;
    }

    @Transactional
    public KubernetesClusterRegistrationResponse register(
        KubernetesClusterRegistrationRequest request,
        String suppliedEnrollmentToken
    ) {
        if (enrollmentToken == null || enrollmentToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Kubernetes cluster enrollment is disabled; configure DCC_K8S_ENROLLMENT_TOKEN");
        }
        if (suppliedEnrollmentToken == null || !MessageDigest.isEqual(
            enrollmentToken.getBytes(StandardCharsets.UTF_8),
            suppliedEnrollmentToken.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid enrollment token");
        }

        String clusterId = UUID.randomUUID().toString();
        byte[] rawCredential = new byte[32];
        secureRandom.nextBytes(rawCredential);
        String credential = Base64.getUrlEncoder().withoutPadding().encodeToString(rawCredential);

        try {
            jdbc.update("""
                INSERT INTO k8s_clusters(cluster_id, cluster_name, site, credential_hash, status)
                VALUES(?,?,?,?, 'UNKNOWN')
                """, clusterId, request.clusterName().trim(), request.site().trim(), sha256(credential));
        } catch (org.springframework.dao.DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "A cluster with this name and site is already registered", ex);
        }
        return new KubernetesClusterRegistrationResponse(
            clusterId, request.clusterName().trim(), request.site().trim(), credential);
    }

    @Transactional
    public void recordSnapshot(String clusterId, String credential, KubernetesSnapshotRequest request) {
        String credentialHash = sha256(credential);
        Integer matched = jdbc.queryForObject(
            "SELECT COUNT(*) FROM k8s_clusters WHERE cluster_id=? AND credential_hash=?",
            Integer.class, clusterId, credentialHash);
        if (matched == null || matched != 1) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid cluster credentials");
        }

        int nodeCount = request.nodes().size();
        int readyNodeCount = (int) request.nodes().stream().filter(n -> Boolean.TRUE.equals(n.ready())).count();
        int podCount = request.pods().size();
        int runningPods = (int) request.pods().stream().filter(p -> "Running".equalsIgnoreCase(p.phase())).count();
        int pendingPods = (int) request.pods().stream().filter(p -> "Pending".equalsIgnoreCase(p.phase())).count();
        int failedPods = (int) request.pods().stream().filter(p -> "Failed".equalsIgnoreCase(p.phase())).count();
        int unhealthyWorkloads = (int) request.workloads().stream().filter(w ->
            safeInt(w.readyReplicas()) < safeInt(w.desiredReplicas())).count();
        long totalRestarts = request.pods().stream().mapToLong(p -> safeInt(p.restartCount())).sum();

        try {
            String nodesJson = objectMapper.writeValueAsString(request.nodes());
            String workloadsJson = objectMapper.writeValueAsString(request.workloads());
            String podsJson = objectMapper.writeValueAsString(request.pods());
            var nodeMetrics = request.nodeMetrics() == null ? List.<KubernetesSnapshotRequest.NodeResourceMetric>of() : request.nodeMetrics();
            var podMetrics = request.podMetrics() == null ? List.<KubernetesSnapshotRequest.PodResourceMetric>of() : request.podMetrics();
            String nodeMetricsJson = objectMapper.writeValueAsString(nodeMetrics);
            String podMetricsJson = objectMapper.writeValueAsString(podMetrics);
            boolean resourceMetricsAvailable = Boolean.TRUE.equals(request.resourceMetricsAvailable());

            jdbc.update("""
                INSERT INTO k8s_cluster_snapshots(
                    cluster_id,kubernetes_version,node_count,ready_node_count,namespace_count,
                    pod_count,running_pod_count,pending_pod_count,failed_pod_count,
                    unhealthy_workload_count,total_restarts,nodes_json,workloads_json,pods_json,
                    resource_metrics_available,resource_metrics_error,node_metrics_json,pod_metrics_json
                ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, clusterId, request.kubernetesVersion(), nodeCount, readyNodeCount,
                request.namespaceCount(), podCount, runningPods, pendingPods, failedPods,
                unhealthyWorkloads, totalRestarts, nodesJson, workloadsJson, podsJson,
                resourceMetricsAvailable, request.resourceMetricsError(), nodeMetricsJson, podMetricsJson);

            if (resourceMetricsAvailable) {
                Map<String, KubernetesSnapshotRequest.NodeSnapshot> nodeInventory = new java.util.HashMap<>();
                request.nodes().forEach(node -> nodeInventory.put(node.name(), node));
                for (var metric : nodeMetrics) {
                    var node = nodeInventory.get(metric.name());
                    long cpuCapacity = node == null || node.allocatableCpuMillicores() == null ? 0 : node.allocatableCpuMillicores();
                    long memoryCapacity = node == null || node.allocatableMemoryBytes() == null ? 0 : node.allocatableMemoryBytes();
                    jdbc.update("""
                        INSERT INTO k8s_resource_metrics(
                            cluster_id,resource_type,resource_name,node_name,cpu_usage_millicores,
                            memory_usage_bytes,cpu_capacity_millicores,memory_capacity_bytes,
                            cpu_utilization_percent,memory_utilization_percent
                        ) VALUES(?,'NODE',?,?,?,?,?,?,?,?)
                        """, clusterId, metric.name(), metric.name(), safeLong(metric.cpuUsageMillicores()),
                        safeLong(metric.memoryUsageBytes()), cpuCapacity, memoryCapacity,
                        metric.cpuUtilizationPercent(), metric.memoryUtilizationPercent());
                }
                Map<String, String> podNodes = new java.util.HashMap<>();
                request.pods().forEach(pod -> podNodes.put(pod.namespace() + "/" + pod.name(), pod.nodeName()));
                for (var metric : podMetrics) {
                    jdbc.update("""
                        INSERT INTO k8s_resource_metrics(
                            cluster_id,resource_type,namespace,resource_name,node_name,
                            cpu_usage_millicores,memory_usage_bytes
                        ) VALUES(?,'POD',?,?,?,?,?)
                        """, clusterId, metric.namespace(), metric.name(),
                        podNodes.get(metric.namespace() + "/" + metric.name()),
                        safeLong(metric.cpuUsageMillicores()), safeLong(metric.memoryUsageBytes()));
                }
            }

            jdbc.update("""
                UPDATE k8s_clusters SET kubernetes_version=?, status='ONLINE', node_count=?,
                    ready_node_count=?, namespace_count=?, pod_count=?, running_pod_count=?,
                    pending_pod_count=?, failed_pod_count=?, unhealthy_workload_count=?,
                    total_restarts=?, last_report_at=UTC_TIMESTAMP(6), updated_at=UTC_TIMESTAMP(6)
                WHERE cluster_id=?
                """, request.kubernetesVersion(), nodeCount, readyNodeCount, request.namespaceCount(),
                podCount, runningPods, pendingPods, failedPods, unhealthyWorkloads, totalRestarts, clusterId);
            alertEvaluator.evaluate(clusterId, request);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to persist Kubernetes snapshot", ex);
        }
    }

    @Transactional(readOnly = true)
    public List<KubernetesClusterSummaryResponse> listClusters() {
        return jdbc.query("""
            SELECT cluster_id,cluster_name,site,
              CASE WHEN last_report_at IS NULL THEN 'UNKNOWN' WHEN last_report_at >= UTC_TIMESTAMP(6) - INTERVAL 90 SECOND THEN 'ONLINE' ELSE 'OFFLINE' END AS computed_status,
              kubernetes_version,node_count,ready_node_count,namespace_count,pod_count,
              running_pod_count,pending_pod_count,failed_pod_count,unhealthy_workload_count,
              total_restarts,last_report_at
            FROM k8s_clusters ORDER BY site,cluster_name
            """, (rs, rowNum) -> new KubernetesClusterSummaryResponse(
                rs.getString("cluster_id"), rs.getString("cluster_name"), rs.getString("site"),
                rs.getString("computed_status"), rs.getString("kubernetes_version"),
                rs.getInt("node_count"), rs.getInt("ready_node_count"), rs.getInt("namespace_count"),
                rs.getInt("pod_count"), rs.getInt("running_pod_count"), rs.getInt("pending_pod_count"),
                rs.getInt("failed_pod_count"), rs.getInt("unhealthy_workload_count"),
                rs.getLong("total_restarts"), localDateTime(rs.getTimestamp("last_report_at"))
            ));
    }

    @Transactional(readOnly = true)
    public KubernetesClusterDetailResponse getCluster(String clusterId) {
        List<KubernetesClusterSummaryResponse> summaries = jdbc.query("""
            SELECT cluster_id,cluster_name,site,
              CASE WHEN last_report_at IS NULL THEN 'UNKNOWN' WHEN last_report_at >= UTC_TIMESTAMP(6) - INTERVAL 90 SECOND THEN 'ONLINE' ELSE 'OFFLINE' END AS computed_status,
              kubernetes_version,node_count,ready_node_count,namespace_count,pod_count,
              running_pod_count,pending_pod_count,failed_pod_count,unhealthy_workload_count,
              total_restarts,last_report_at
            FROM k8s_clusters WHERE cluster_id=?
            """, (rs, rowNum) -> new KubernetesClusterSummaryResponse(
                rs.getString("cluster_id"), rs.getString("cluster_name"), rs.getString("site"),
                rs.getString("computed_status"), rs.getString("kubernetes_version"),
                rs.getInt("node_count"), rs.getInt("ready_node_count"), rs.getInt("namespace_count"),
                rs.getInt("pod_count"), rs.getInt("running_pod_count"), rs.getInt("pending_pod_count"),
                rs.getInt("failed_pod_count"), rs.getInt("unhealthy_workload_count"),
                rs.getLong("total_restarts"), localDateTime(rs.getTimestamp("last_report_at"))
            ), clusterId);
        if (summaries.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Kubernetes cluster not found");

        List<SnapshotRow> rows = jdbc.query("""
            SELECT nodes_json,workloads_json,pods_json,resource_metrics_available,resource_metrics_error,
              node_metrics_json,pod_metrics_json,collected_at
            FROM k8s_cluster_snapshots WHERE cluster_id=? ORDER BY collected_at DESC,id DESC LIMIT 1
            """, (rs, rowNum) -> new SnapshotRow(
                rs.getString("nodes_json"), rs.getString("workloads_json"), rs.getString("pods_json"),
                rs.getBoolean("resource_metrics_available"), rs.getString("resource_metrics_error"),
                rs.getString("node_metrics_json"), rs.getString("pod_metrics_json"), rs.getTimestamp("collected_at")
            ), clusterId);
        if (rows.isEmpty()) {
            return new KubernetesClusterDetailResponse(summaries.get(0), List.of(), List.of(), List.of(), false,
                "No cluster snapshot received yet", List.of(), List.of(), null);
        }
        SnapshotRow row = rows.get(0);
        try {
            return new KubernetesClusterDetailResponse(
                summaries.get(0),
                objectMapper.readValue(row.nodesJson(), new TypeReference<List<KubernetesSnapshotRequest.NodeSnapshot>>() {}),
                objectMapper.readValue(row.workloadsJson(), new TypeReference<List<KubernetesSnapshotRequest.WorkloadSnapshot>>() {}),
                objectMapper.readValue(row.podsJson(), new TypeReference<List<KubernetesSnapshotRequest.PodSnapshot>>() {}),
                row.resourceMetricsAvailable(), row.resourceMetricsError(),
                readList(row.nodeMetricsJson(), new TypeReference<List<KubernetesSnapshotRequest.NodeResourceMetric>>() {}),
                readList(row.podMetricsJson(), new TypeReference<List<KubernetesSnapshotRequest.PodResourceMetric>>() {}),
                localDateTime(row.collectedAt())
            );
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to read Kubernetes snapshot", ex);
        }
    }

    @Transactional(readOnly = true)
    public List<KubernetesResourceMetricResponse> getResourceMetrics(String clusterId, int hours) {
        if (!List.of(1, 6, 24, 168).contains(hours)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "hours must be one of 1, 6, 24 or 168");
        }
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM k8s_clusters WHERE cluster_id=?", Integer.class, clusterId);
        if (exists == null || exists == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Kubernetes cluster not found");
        return jdbc.query("""
            SELECT * FROM (
                SELECT id,resource_type,namespace,resource_name,node_name,cpu_usage_millicores,
                  memory_usage_bytes,cpu_utilization_percent,memory_utilization_percent,collected_at
                FROM k8s_resource_metrics
                WHERE cluster_id=? AND resource_type='NODE' AND collected_at >= TIMESTAMPADD(HOUR, -?, UTC_TIMESTAMP(6))
                ORDER BY collected_at DESC,id DESC LIMIT 10000
            ) recent ORDER BY collected_at ASC,id ASC
            """, (rs, row) -> new KubernetesResourceMetricResponse(
                rs.getLong("id"), rs.getString("resource_type"), rs.getString("namespace"),
                rs.getString("resource_name"), rs.getString("node_name"), rs.getLong("cpu_usage_millicores"),
                rs.getLong("memory_usage_bytes"), rs.getBigDecimal("cpu_utilization_percent"),
                rs.getBigDecimal("memory_utilization_percent"), localDateTime(rs.getTimestamp("collected_at"))
            ), clusterId, hours);
    }

    @Scheduled(cron = "0 20 3 * * *")
    @Transactional
    public void purgeOldSnapshots() {
        jdbc.update("DELETE FROM k8s_cluster_snapshots WHERE collected_at < UTC_TIMESTAMP(6) - INTERVAL 7 DAY");
        jdbc.update("DELETE FROM k8s_resource_metrics WHERE resource_type='POD' AND collected_at < UTC_TIMESTAMP(6) - INTERVAL 1 DAY");
        jdbc.update("DELETE FROM k8s_resource_metrics WHERE resource_type='NODE' AND collected_at < UTC_TIMESTAMP(6) - INTERVAL 7 DAY");
    }

    private record SnapshotRow(String nodesJson, String workloadsJson, String podsJson,
        boolean resourceMetricsAvailable, String resourceMetricsError, String nodeMetricsJson,
        String podMetricsJson, java.sql.Timestamp collectedAt) {}

    private int safeInt(Integer value) { return value == null ? 0 : value; }
    private long safeLong(Long value) { return value == null ? 0L : value; }
    private <T> T readList(String json, TypeReference<T> type) throws Exception {
        return json == null || json.isBlank() ? objectMapper.readValue("[]", type) : objectMapper.readValue(json, type);
    }

    private LocalDateTime localDateTime(java.sql.Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }

    private String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to hash cluster credential", ex);
        }
    }
}
