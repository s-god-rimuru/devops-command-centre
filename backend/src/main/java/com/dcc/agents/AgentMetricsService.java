
package com.dcc.agents;

import com.dcc.agents.dto.AgentMetricRequest;
import com.dcc.agents.dto.AgentMetricResponse;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;

@Service
public class AgentMetricsService {

    private static final Set<Integer> ALLOWED_HOURS =
        Set.of(1, 6, 24, 168);

    private final AgentRepository agentRepository;
    private final AgentMetricRepository metricRepository;

    public AgentMetricsService(
        AgentRepository agentRepository,
        AgentMetricRepository metricRepository
    ) {
        this.agentRepository = agentRepository;
        this.metricRepository = metricRepository;
    }

    @Transactional
    public AgentMetricResponse recordMetric(
        String agentId,
        String credential,
        AgentMetricRequest request
    ) {
        String credentialHash = sha256(credential);

        agentRepository.findByAgentIdAndCredentialHash(
            agentId,
            credentialHash
        ).orElseThrow(() -> new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "Invalid agent credentials"
        ));

        if (request.memoryTotalBytes() <= 0 ||
            request.memoryUsedBytes() > request.memoryTotalBytes()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid memory usage values"
            );
        }

        AgentMetric metric = new AgentMetric(
            agentId,
            request.cpuUsagePercent(),
            request.memoryUsedBytes(),
            request.memoryTotalBytes(),
            request.memoryUsagePercent()
        );

        return AgentMetricResponse.from(metricRepository.save(metric));
    }

    @Transactional(readOnly = true)
    public List<AgentMetricResponse> getMetrics(
        String agentId,
        int hours
    ) {
        if (!ALLOWED_HOURS.contains(hours)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Supported hours: 1, 6, 24, 168"
            );
        }

        if (!agentRepository.existsById(agentId)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Agent not found"
            );
        }

        LocalDateTime startTime =
            LocalDateTime.now(ZoneOffset.UTC).minusHours(hours);

        List<AgentMetric> metrics =
            metricRepository
                .findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(
                    agentId,
                    startTime
                );

        return metrics.stream()
            .map(AgentMetricResponse::from)
            .toList();
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(
                value.getBytes(StandardCharsets.UTF_8)
            );
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException(
                "Unable to generate credential hash", e
            );
        }
    }
}
