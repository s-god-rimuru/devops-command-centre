package com.dcc.agents;

import com.dcc.agents.dto.AgentNetworkMetricRequest;
import com.dcc.agents.dto.AgentNetworkMetricResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/v1/agents/{agentId}/network-metrics")
public class AgentNetworkMetricsController {
    private final AgentNetworkMetricsService networkMetricsService;

    public AgentNetworkMetricsController(AgentNetworkMetricsService networkMetricsService) {
        this.networkMetricsService = networkMetricsService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public List<AgentNetworkMetricResponse> recordMetrics(
        @PathVariable String agentId,
        @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
        @RequestBody @NotEmpty @Size(max = 64) List<@Valid AgentNetworkMetricRequest> requests
    ) {
        if (!authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bearer authentication required");
        }
        String credential = authorization.substring(7).trim();
        if (credential.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Agent credential missing");
        }
        return networkMetricsService.recordMetrics(agentId, credential, requests);
    }

    @GetMapping
    public List<AgentNetworkMetricResponse> getMetrics(
        @PathVariable String agentId,
        @RequestParam(name = "hours", defaultValue = "1") int hours
    ) {
        return networkMetricsService.getMetrics(agentId, hours);
    }
}
