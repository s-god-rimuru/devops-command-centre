package com.dcc.agents.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AgentHeartbeatRequest(
    @NotBlank
    @Size(max = 255)
    String hostname,

    @NotBlank
    @Size(max = 100)
    String platform,

    @Size(max = 255)
    String osVersion,

    @Size(max = 50)
    String agentVersion,

    @Size(max = 50)
    String architecture,

    @Size(max = 45)
    String ipAddress,

    @Min(1)
    Integer cpuCores,

    @Min(1)
    Long memoryBytes
) {}
