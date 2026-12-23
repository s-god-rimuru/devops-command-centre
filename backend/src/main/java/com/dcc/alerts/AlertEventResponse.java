package com.dcc.alerts;
import java.math.BigDecimal; import java.time.LocalDateTime;
public record AlertEventResponse(Long id,String ruleKey,String agentId,String hostname,String resource,
 String severity,String status,String summary,BigDecimal observedValue,BigDecimal thresholdValue,
 LocalDateTime firstSeenAt,LocalDateTime lastSeenAt,LocalDateTime acknowledgedAt,
 String acknowledgedBy,LocalDateTime resolvedAt) {}
