package com.dcc.agents;

import com.dcc.agents.dto.AgentHeartbeatRequest;
import com.dcc.agents.dto.AgentRegistrationRequest;
import com.dcc.agents.dto.AgentRegistrationResponse;
import com.dcc.agents.dto.AgentSummaryResponse;
import com.dcc.agents.dto.HeartbeatResponse;

import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/agents")
public class AgentController {

    private final AgentService agentService;
    private final AgentReadService agentReadService;

    public AgentController(
        AgentService agentService,
        AgentReadService agentReadService
    ) {
        this.agentService = agentService;
        this.agentReadService = agentReadService;
    }

    @GetMapping
    public List<AgentSummaryResponse> getAgents(
        @RequestParam(required = false) String status
    ) {
        return agentReadService.getAgents(status);
    }

    @GetMapping("/{agentId}")
    public AgentSummaryResponse getAgent(
        @PathVariable String agentId
    ) {
        return agentReadService.getAgent(agentId);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AgentRegistrationResponse register(
        @Valid @RequestBody AgentRegistrationRequest request
    ) {
        return agentService.register(request);
    }

    @PostMapping("/{agentId}/heartbeat")
    public HeartbeatResponse heartbeat(
        @PathVariable String agentId,
        @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
        @Valid @RequestBody AgentHeartbeatRequest request
    ) {
        if (!authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Bearer authentication required"
            );
        }

        String credential = authorization.substring(7).trim();

        if (credential.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Agent credential missing"
            );
        }

        return agentService.heartbeat(agentId, credential, request);
    }
}
