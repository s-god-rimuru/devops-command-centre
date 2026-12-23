package com.dcc.kubernetes.dto;

import java.time.LocalDateTime;
import java.util.List;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest.NodeSnapshot;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest.PodSnapshot;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest.WorkloadSnapshot;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest.NodeResourceMetric;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest.PodResourceMetric;

public record KubernetesClusterDetailResponse(
    KubernetesClusterSummaryResponse summary,
    List<NodeSnapshot> nodes,
    List<WorkloadSnapshot> workloads,
    List<PodSnapshot> pods,
    boolean resourceMetricsAvailable,
    String resourceMetricsError,
    List<NodeResourceMetric> nodeMetrics,
    List<PodResourceMetric> podMetrics,
    LocalDateTime collectedAt
) {}
