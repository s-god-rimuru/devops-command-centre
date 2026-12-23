package com.dcc.agents.dto;

import com.dcc.agents.AgentMetric;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AgentMetricResponse(
    Long id,
    String agentId,
    BigDecimal cpuUsagePercent,
    Long memoryUsedBytes,
    Long memoryTotalBytes,
    BigDecimal memoryUsagePercent,
    LocalDateTime collectedAt
) {
    public static AgentMetricResponse from(AgentMetric metric) {
        return new AgentMetricResponse(
            metric.getId(),
            metric.getAgentId(),
            metric.getCpuUsagePercent(),
            metric.getMemoryUsedBytes(),
            metric.getMemoryTotalBytes(),
            metric.getMemoryUsagePercent(),
            metric.getCollectedAt()
        );
    }
}
