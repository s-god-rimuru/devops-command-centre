package com.dcc.kubernetes.dto;

import java.time.LocalDateTime;

public record KubernetesClusterSummaryResponse(
    String clusterId,
    String clusterName,
    String site,
    String status,
    String kubernetesVersion,
    int nodeCount,
    int readyNodeCount,
    int namespaceCount,
    int podCount,
    int runningPodCount,
    int pendingPodCount,
    int failedPodCount,
    int unhealthyWorkloadCount,
    long totalRestarts,
    LocalDateTime lastReportAt
) {}
