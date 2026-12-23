package com.dcc.agents;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface AgentRepository extends JpaRepository<Agent, String> {

    Optional<Agent> findByAgentIdAndCredentialHash(
        String agentId,
        String credentialHash
    );

    @Modifying
    @Query("""
        UPDATE Agent a
        SET a.status = 'OFFLINE'
        WHERE a.status = 'ONLINE'
          AND a.lastHeartbeatAt < :cutoff
        """)
    int markStaleAgentsOffline(
        @Param("cutoff") LocalDateTime cutoff
    );
}
