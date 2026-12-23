package com.dcc.alerts;
import jakarta.validation.constraints.DecimalMin; import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
public record UpdateAlertRuleRequest(@NotNull @DecimalMin("0.0") BigDecimal warningThreshold,
 @NotNull @DecimalMin("0.0") BigDecimal criticalThreshold,boolean enabled) {}
