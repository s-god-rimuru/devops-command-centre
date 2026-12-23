package com.dcc.kubernetes.dto;

import java.math.BigDecimal;

public record KubernetesAlertRuleResponse(
    Long id, String ruleKey, String displayName, String metricKey,
    BigDecimal warningThreshold, BigDecimal criticalThreshold, boolean enabled
) {}
