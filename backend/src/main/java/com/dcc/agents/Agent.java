package com.dcc.agents;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "agents")
public class Agent {

    @Id
    @Column(name = "agent_id", length = 36, columnDefinition = "CHAR(36)")
    private String agentId;

    @Column(name = "hostname", nullable = false)
    private String hostname;

    @Column(name = "platform", nullable = false, length = 100)
    private String platform;

    @Column(name = "os_version")
    private String osVersion;

    @Column(name = "agent_version", length = 50)
    private String agentVersion;

    @Column(name = "architecture", length = 50)
    private String architecture;

    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    @Column(name = "cpu_cores")
    private Integer cpuCores;

    @Column(name = "memory_bytes")
    private Long memoryBytes;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "credential_hash", nullable = false,
            length = 64, columnDefinition = "CHAR(64)")
    private String credentialHash;

    @Column(name = "last_heartbeat_at")
    private LocalDateTime lastHeartbeatAt;

    @Column(name = "inventory_updated_at")
    private LocalDateTime inventoryUpdatedAt;

    @Column(name = "registered_at", insertable = false, updatable = false)
    private LocalDateTime registeredAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    protected Agent() {}

    public Agent(String agentId, String hostname, String platform,
                 String osVersion, String agentVersion,
                 String credentialHash) {
        this.agentId = agentId;
        this.hostname = hostname;
        this.platform = platform;
        this.osVersion = osVersion;
        this.agentVersion = agentVersion;
        this.credentialHash = credentialHash;
        this.status = "OFFLINE";
    }

    public String getAgentId() { return agentId; }
    public String getHostname() { return hostname; }
    public String getPlatform() { return platform; }
    public String getOsVersion() { return osVersion; }
    public String getAgentVersion() { return agentVersion; }
    public String getArchitecture() { return architecture; }
    public String getIpAddress() { return ipAddress; }
    public Integer getCpuCores() { return cpuCores; }
    public Long getMemoryBytes() { return memoryBytes; }
    public String getStatus() { return status; }
    public LocalDateTime getLastHeartbeatAt() { return lastHeartbeatAt; }
    public LocalDateTime getInventoryUpdatedAt() { return inventoryUpdatedAt; }
    public LocalDateTime getRegisteredAt() { return registeredAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public void setStatus(String status) {
        this.status = status;
    }

    public void setLastHeartbeatAt(LocalDateTime timestamp) {
        this.lastHeartbeatAt = timestamp;
    }

    public void updateInventory(
        String hostname,
        String platform,
        String osVersion,
        String agentVersion,
        String architecture,
        String ipAddress,
        Integer cpuCores,
        Long memoryBytes,
        LocalDateTime timestamp
    ) {
        this.hostname = hostname;
        this.platform = platform;
        this.osVersion = osVersion;
        this.agentVersion = agentVersion;
        this.architecture = architecture;
        this.ipAddress = ipAddress;
        this.cpuCores = cpuCores;
        this.memoryBytes = memoryBytes;
        this.inventoryUpdatedAt = timestamp;
    }
}
