package com.dcc.agents.dto;

import com.dcc.agents.AgentNetworkMetric;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AgentNetworkMetricResponse(
    Long id,
    String agentId,
    String interfaceName,
    Integer interfaceIndex,
    String macAddress,
    String ipAddresses,
    String operState,
    Long rxBytes,
    Long txBytes,
    Long rxPackets,
    Long txPackets,
    Long rxErrors,
    Long txErrors,
    Long rxDropped,
    Long txDropped,
    BigDecimal rxBytesPerSecond,
    BigDecimal txBytesPerSecond,
    BigDecimal rxPacketsPerSecond,
    BigDecimal txPacketsPerSecond,
    LocalDateTime collectedAt
) {
    public static AgentNetworkMetricResponse from(AgentNetworkMetric metric) {
        return new AgentNetworkMetricResponse(
            metric.getId(), metric.getAgentId(), metric.getInterfaceName(),
            metric.getInterfaceIndex(), metric.getMacAddress(), metric.getIpAddresses(),
            metric.getOperState(), metric.getRxBytes(), metric.getTxBytes(),
            metric.getRxPackets(), metric.getTxPackets(), metric.getRxErrors(),
            metric.getTxErrors(), metric.getRxDropped(), metric.getTxDropped(),
            metric.getRxBytesPerSecond(), metric.getTxBytesPerSecond(),
            metric.getRxPacketsPerSecond(), metric.getTxPacketsPerSecond(),
            metric.getCollectedAt()
        );
    }
}
