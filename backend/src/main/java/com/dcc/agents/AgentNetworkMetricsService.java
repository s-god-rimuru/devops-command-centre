package com.dcc.agents;

import com.dcc.agents.dto.AgentNetworkMetricRequest;
import com.dcc.agents.dto.AgentNetworkMetricResponse;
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
public class AgentNetworkMetricsService {
    private static final Set<Integer> ALLOWED_HOURS = Set.of(1, 6, 24, 168);
    private final AgentRepository agentRepository;
    private final AgentNetworkMetricRepository networkMetricRepository;

    public AgentNetworkMetricsService(
        AgentRepository agentRepository,
        AgentNetworkMetricRepository networkMetricRepository
    ) {
        this.agentRepository = agentRepository;
        this.networkMetricRepository = networkMetricRepository;
    }

    @Transactional
    public List<AgentNetworkMetricResponse> recordMetrics(
        String agentId,
        String credential,
        List<AgentNetworkMetricRequest> requests
    ) {
        String credentialHash = sha256(credential);
        agentRepository.findByAgentIdAndCredentialHash(agentId, credentialHash)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Invalid agent credentials"
            ));

        List<AgentNetworkMetric> metrics = requests.stream()
            .map(request -> new AgentNetworkMetric(agentId, request))
            .toList();
        return networkMetricRepository.saveAll(metrics).stream()
            .map(AgentNetworkMetricResponse::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AgentNetworkMetricResponse> getMetrics(String agentId, int hours) {
        if (!ALLOWED_HOURS.contains(hours)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Supported hours: 1, 6, 24, 168");
        }
        if (!agentRepository.existsById(agentId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Agent not found");
        }
        LocalDateTime startTime = LocalDateTime.now(ZoneOffset.UTC).minusHours(hours);
        return networkMetricRepository
            .findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(agentId, startTime)
            .stream().map(AgentNetworkMetricResponse::from).toList();
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            throw new IllegalStateException("Unable to generate credential hash", e);
        }
    }
}
