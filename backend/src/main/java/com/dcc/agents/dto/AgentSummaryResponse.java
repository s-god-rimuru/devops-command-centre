package com.dcc.agents.dto;

import com.dcc.agents.Agent;
import java.time.LocalDateTime;

public record AgentSummaryResponse(
    String agentId,
    String hostname,
    String platform,
    String osVersion,
    String agentVersion,
    String architecture,
    String ipAddress,
    Integer cpuCores,
    Long memoryBytes,
    String status,
    LocalDateTime lastHeartbeatAt,
    LocalDateTime inventoryUpdatedAt,
    LocalDateTime registeredAt
) {
    public static AgentSummaryResponse from(Agent agent) {
        return new AgentSummaryResponse(
            agent.getAgentId(),
            agent.getHostname(),
            agent.getPlatform(),
            agent.getOsVersion(),
            agent.getAgentVersion(),
            agent.getArchitecture(),
            agent.getIpAddress(),
            agent.getCpuCores(),
            agent.getMemoryBytes(),
            agent.getStatus(),
            agent.getLastHeartbeatAt(),
            agent.getInventoryUpdatedAt(),
            agent.getRegisteredAt()
        );
    }
}
