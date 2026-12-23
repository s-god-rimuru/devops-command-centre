package com.dcc.alerts;
import java.math.BigDecimal;
public record AlertRuleResponse(Long id,String ruleKey,String displayName,String metricKey,
 BigDecimal warningThreshold,BigDecimal criticalThreshold,boolean enabled) {}
