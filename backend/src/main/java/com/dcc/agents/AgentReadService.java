package com.dcc.agents;

import com.dcc.agents.dto.AgentSummaryResponse;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@Service
public class AgentReadService {

    private final AgentRepository agentRepository;

    public AgentReadService(AgentRepository agentRepository) {
        this.agentRepository = agentRepository;
    }

    public List<AgentSummaryResponse> getAgents(String status) {
        List<Agent> agents = agentRepository.findAll(
            Sort.by(Sort.Direction.DESC, "registeredAt")
        );

        if (status != null && !status.isBlank()) {
            String normalizedStatus = status.trim().toUpperCase();

            if (!Set.of("ONLINE", "OFFLINE").contains(normalizedStatus)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status must be ONLINE or OFFLINE"
                );
            }

            agents = agents.stream()
                .filter(agent -> normalizedStatus.equals(agent.getStatus()))
                .toList();
        }

        return agents.stream()
            .map(AgentSummaryResponse::from)
            .toList();
    }

    public AgentSummaryResponse getAgent(String agentId) {
        Agent agent = agentRepository.findById(agentId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Agent not found"
            ));

        return AgentSummaryResponse.from(agent);
    }
}
