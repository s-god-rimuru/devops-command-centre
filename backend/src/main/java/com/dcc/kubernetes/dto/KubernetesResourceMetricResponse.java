package com.dcc.kubernetes.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record KubernetesResourceMetricResponse(
    Long id, String resourceType, String namespace, String resourceName, String nodeName,
    Long cpuUsageMillicores, Long memoryUsageBytes, BigDecimal cpuUtilizationPercent,
    BigDecimal memoryUtilizationPercent, LocalDateTime collectedAt
) {}
