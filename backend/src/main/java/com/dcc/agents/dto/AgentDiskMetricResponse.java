package com.dcc.agents.dto;

import com.dcc.agents.AgentDiskMetric;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AgentDiskMetricResponse(
    Long id,
    String agentId,
    String mountPoint,
    String filesystem,
    Long totalBytes,
    Long usedBytes,
    Long availableBytes,
    BigDecimal usagePercent,
    LocalDateTime collectedAt
) {
    public static AgentDiskMetricResponse from(AgentDiskMetric metric) {
        return new AgentDiskMetricResponse(
            metric.getId(),
            metric.getAgentId(),
            metric.getMountPoint(),
            metric.getFilesystem(),
            metric.getTotalBytes(),
            metric.getUsedBytes(),
            metric.getAvailableBytes(),
            metric.getUsagePercent(),
            metric.getCollectedAt()
        );
    }
}
