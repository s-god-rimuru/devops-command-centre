package com.dcc.kubernetes.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record KubernetesAlertEventResponse(
    Long id, String clusterId, String clusterName, String site, String ruleKey,
    String resource, String severity, String status, String summary,
    BigDecimal observedValue, BigDecimal thresholdValue,
    LocalDateTime firstSeenAt, LocalDateTime lastSeenAt,
    LocalDateTime acknowledgedAt, String acknowledgedBy, LocalDateTime resolvedAt
) {}
