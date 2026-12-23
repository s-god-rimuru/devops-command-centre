
package com.dcc.agents.dto;

public record AgentRegistrationResponse(
    String agentId,
    String credential,
    String status,
    String message
) {}
