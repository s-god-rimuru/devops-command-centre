package com.dcc.agents;

import com.dcc.agents.dto.AgentHeartbeatRequest;
import com.dcc.agents.dto.AgentRegistrationRequest;
import com.dcc.agents.dto.AgentRegistrationResponse;
import com.dcc.agents.dto.HeartbeatResponse;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class AgentService {

    private final AgentRepository agentRepository;
    private final JdbcTemplate jdbcTemplate;
    private final SecureRandom secureRandom = new SecureRandom();

    public AgentService(
        AgentRepository agentRepository,
        JdbcTemplate jdbcTemplate
    ) {
        this.agentRepository = agentRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    public AgentRegistrationResponse register(
        AgentRegistrationRequest request
    ) {
        String enrollmentHash = sha256(request.enrollmentToken());

        int consumed = jdbcTemplate.update("""
            UPDATE agent_enrollment_tokens
            SET consumed_at = UTC_TIMESTAMP(6)
            WHERE token_hash = ?
              AND consumed_at IS NULL
              AND expires_at > UTC_TIMESTAMP(6)
            """, enrollmentHash);

        if (consumed != 1) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid or expired enrollment token"
            );
        }

        String agentId = UUID.randomUUID().toString();
        String credential = generateCredential();

        Agent agent = new Agent(
            agentId,
            request.hostname(),
            request.platform(),
            request.osVersion(),
            request.agentVersion(),
            sha256(credential)
        );

        agentRepository.save(agent);

        return new AgentRegistrationResponse(
            agentId,
            credential,
            "OFFLINE",
            "Agent registered successfully"
        );
    }

    @Transactional
    public HeartbeatResponse heartbeat(
        String agentId,
        String credential,
        AgentHeartbeatRequest request
    ) {
        String credentialHash = sha256(credential);

        Agent agent = agentRepository
            .findByAgentIdAndCredentialHash(agentId, credentialHash)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid agent credentials"
            ));

        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);

        agent.updateInventory(
            request.hostname(),
            request.platform(),
            request.osVersion(),
            request.agentVersion(),
            request.architecture(),
            request.ipAddress(),
            request.cpuCores(),
            request.memoryBytes(),
            now
        );

        agent.setStatus("ONLINE");
        agent.setLastHeartbeatAt(now);

        agentRepository.save(agent);

        return new HeartbeatResponse(
            agentId,
            "ONLINE",
            Instant.now().toString()
        );
    }

    private String generateCredential() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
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
