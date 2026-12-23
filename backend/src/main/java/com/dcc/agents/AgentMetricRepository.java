
package com.dcc.agents;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface AgentMetricRepository
    extends JpaRepository<AgentMetric, Long> {

    List<AgentMetric> findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(
        String agentId,
        LocalDateTime startTime
    );
}
