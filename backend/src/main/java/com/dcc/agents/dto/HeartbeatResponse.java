
package com.dcc.agents.dto;

public record HeartbeatResponse(
    String agentId,
    String status,
    String timestamp
) {}
