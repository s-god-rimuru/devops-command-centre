package com.dcc.agents;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "agent_metrics")
public class AgentMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "agent_id", nullable = false, length = 36, columnDefinition = "CHAR(36)")
    private String agentId;

    @Column(name = "cpu_usage_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal cpuUsagePercent;

    @Column(name = "memory_used_bytes", nullable = false)
    private Long memoryUsedBytes;

    @Column(name = "memory_total_bytes", nullable = false)
    private Long memoryTotalBytes;

    @Column(name = "memory_usage_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal memoryUsagePercent;

    @Column(name = "collected_at", nullable = false)
    private LocalDateTime collectedAt;

    protected AgentMetric() {}

    public AgentMetric(
        String agentId,
        BigDecimal cpuUsagePercent,
        Long memoryUsedBytes,
        Long memoryTotalBytes,
        BigDecimal memoryUsagePercent
    ) {
        this.agentId = agentId;
        this.cpuUsagePercent = cpuUsagePercent;
        this.memoryUsedBytes = memoryUsedBytes;
        this.memoryTotalBytes = memoryTotalBytes;
        this.memoryUsagePercent = memoryUsagePercent;
        this.collectedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public Long getId() { return id; }
    public String getAgentId() { return agentId; }
    public BigDecimal getCpuUsagePercent() { return cpuUsagePercent; }
    public Long getMemoryUsedBytes() { return memoryUsedBytes; }
    public Long getMemoryTotalBytes() { return memoryTotalBytes; }
    public BigDecimal getMemoryUsagePercent() { return memoryUsagePercent; }
    public LocalDateTime getCollectedAt() { return collectedAt; }
}
