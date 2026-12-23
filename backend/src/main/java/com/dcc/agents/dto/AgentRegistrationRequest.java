
package com.dcc.agents.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AgentRegistrationRequest(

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

    @NotBlank
    @Size(min = 32, max = 128)
    String enrollmentToken

) {}
