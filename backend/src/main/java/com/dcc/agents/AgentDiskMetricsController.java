package com.dcc.agents;

import com.dcc.agents.dto.AgentDiskMetricRequest;
import com.dcc.agents.dto.AgentDiskMetricResponse;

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
@RequestMapping("/api/v1/agents/{agentId}/disk-metrics")
public class AgentDiskMetricsController {

    private final AgentDiskMetricsService diskMetricsService;

    public AgentDiskMetricsController(
        AgentDiskMetricsService diskMetricsService
    ) {
        this.diskMetricsService = diskMetricsService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public List<AgentDiskMetricResponse> recordMetrics(
        @PathVariable String agentId,
        @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
        @RequestBody
        @NotEmpty
        @Size(max = 64)
        List<@Valid AgentDiskMetricRequest> requests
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

        return diskMetricsService.recordMetrics(
            agentId,
            credential,
            requests
        );
    }

    @GetMapping
    public List<AgentDiskMetricResponse> getMetrics(
        @PathVariable String agentId,
        @RequestParam(name = "hours", defaultValue = "1") int hours
    ) {
        return diskMetricsService.getMetrics(agentId, hours);
    }
}
