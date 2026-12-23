
package com.dcc.agents;

import com.dcc.agents.dto.AgentMetricRequest;
import com.dcc.agents.dto.AgentMetricResponse;

import jakarta.validation.Valid;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/v1/agents/{agentId}/metrics")
public class AgentMetricsController {

    private final AgentMetricsService metricsService;

    public AgentMetricsController(AgentMetricsService metricsService) {
        this.metricsService = metricsService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AgentMetricResponse recordMetric(
        @PathVariable String agentId,
        @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
        @Valid @RequestBody AgentMetricRequest request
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

        return metricsService.recordMetric(agentId, credential, request);
    }

    @GetMapping
    public List<AgentMetricResponse> getMetrics(
        @PathVariable String agentId,
        @RequestParam(name = "hours", defaultValue = "1") int hours
    ) {
        return metricsService.getMetrics(agentId, hours);
    }
}
