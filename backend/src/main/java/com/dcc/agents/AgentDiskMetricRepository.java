package com.dcc.agents;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface AgentDiskMetricRepository
    extends JpaRepository<AgentDiskMetric, Long> {

    List<AgentDiskMetric>
    findByAgentIdAndCollectedAtGreaterThanEqualOrderByCollectedAtAsc(
        String agentId,
        LocalDateTime startTime
    );
}
