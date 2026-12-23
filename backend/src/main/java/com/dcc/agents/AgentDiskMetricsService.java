package com.dcc.agents;

import com.dcc.agents.dto.AgentDiskMetricRequest;
import com.dcc.agents.dto.AgentDiskMetricResponse;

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
public class AgentDiskMetricsService {

    private static final Set<Integer> ALLOWED_HOURS =
        Set.of(1, 6, 24, 168);

    private final AgentRepository agentRepository;
    private final AgentDiskMetricRepository diskMetricRepository;

    public AgentDiskMetricsService(
        AgentRepository agentRepository,
        AgentDiskMetricRepository diskMetricRepository
    ) {
        this.agentRepository = agentRepository;
        this.diskMetricRepository = diskMetricRepository;
    }

    @Transactional
    public List<AgentDiskMetricResponse> recordMetrics(
        String agentId,
        String credential,
        List<AgentDiskMetricRequest> requests
    ) {
        String credentialHash = sha256(credential);

        agentRepository.findByAgentIdAndCredentialHash(
            agentId,
            credentialHash
        ).orElseThrow(() -> new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "Invalid agent credentials"
        ));

        for (AgentDiskMetricRequest request : requests) {
            if (request.totalBytes() <= 0 ||
                request.usedBytes() > request.totalBytes() ||
                request.availableBytes() > request.totalBytes() ||
                request.usedBytes() + request.availableBytes()
                    < request.usedBytes()) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid disk usage values"
                );
            }
        }

        List<AgentDiskMetric> metrics = requests.stream()
            .map(request -> new AgentDiskMetric(
                agentId,
                request.mountPoint(),
                request.filesystem(),
                request.totalBytes(),
                request.usedBytes(),
                request.availableBytes(),
                request.usagePercent()
            ))
            .toList();

        return diskMetricRepository.saveAll(metrics)
            .stream()
            .map(AgentDiskMetricResponse::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AgentDiskMetricResponse> getMetrics(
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

        return diskMetricRepository
            .findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(
                agentId,
                startTime
            )
            .stream()
            .map(AgentDiskMetricResponse::from)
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
