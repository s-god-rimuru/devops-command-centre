package com.dcc.kubernetes.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;

public record UpdateKubernetesAlertRuleRequest(
    @NotNull @DecimalMin("0.0") BigDecimal warningThreshold,
    @NotNull @DecimalMin("0.0") BigDecimal criticalThreshold,
    @NotNull Boolean enabled
) {}
