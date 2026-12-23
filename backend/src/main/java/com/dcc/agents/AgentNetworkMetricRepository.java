package com.dcc.agents;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface AgentNetworkMetricRepository extends JpaRepository<AgentNetworkMetric, Long> {
    List<AgentNetworkMetric> findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(
        String agentId, LocalDateTime startTime
    );
}
