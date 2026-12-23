package com.dcc.agents;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "agent_disk_metrics")
public class AgentDiskMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(
        name = "agent_id",
        nullable = false,
        length = 36,
        columnDefinition = "CHAR(36)"
    )
    private String agentId;

    @Column(name = "mount_point", nullable = false, length = 255)
    private String mountPoint;

    @Column(name = "filesystem", length = 100)
    private String filesystem;

    @Column(name = "total_bytes", nullable = false)
    private Long totalBytes;

    @Column(name = "used_bytes", nullable = false)
    private Long usedBytes;

    @Column(name = "available_bytes", nullable = false)
    private Long availableBytes;

    @Column(name = "usage_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal usagePercent;

    @Column(name = "collected_at", nullable = false)
    private LocalDateTime collectedAt;

    protected AgentDiskMetric() {}

    public AgentDiskMetric(
        String agentId,
        String mountPoint,
        String filesystem,
        Long totalBytes,
        Long usedBytes,
        Long availableBytes,
        BigDecimal usagePercent
    ) {
        this.agentId = agentId;
        this.mountPoint = mountPoint;
        this.filesystem = filesystem;
        this.totalBytes = totalBytes;
        this.usedBytes = usedBytes;
        this.availableBytes = availableBytes;
        this.usagePercent = usagePercent;
        this.collectedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public Long getId() { return id; }
    public String getAgentId() { return agentId; }
    public String getMountPoint() { return mountPoint; }
    public String getFilesystem() { return filesystem; }
    public Long getTotalBytes() { return totalBytes; }
    public Long getUsedBytes() { return usedBytes; }
    public Long getAvailableBytes() { return availableBytes; }
    public BigDecimal getUsagePercent() { return usagePercent; }
    public LocalDateTime getCollectedAt() { return collectedAt; }
}
