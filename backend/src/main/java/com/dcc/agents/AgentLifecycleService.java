package com.dcc.agents;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
public class AgentLifecycleService {

    private final AgentRepository agentRepository;

    public AgentLifecycleService(AgentRepository agentRepository) {
        this.agentRepository = agentRepository;
    }

    @Scheduled(fixedDelay = 15000)
    @Transactional
    public void detectOfflineAgents() {
        LocalDateTime cutoff = LocalDateTime.now(ZoneOffset.UTC)
            .minusSeconds(90);

        int updated = agentRepository.markStaleAgentsOffline(cutoff);

        if (updated > 0) {
            System.out.println(
                "DCC lifecycle monitor: marked "
                + updated + " stale agent(s) OFFLINE"
            );
        }
    }
}
