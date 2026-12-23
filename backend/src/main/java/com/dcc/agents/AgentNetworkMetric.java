package com.dcc.agents;

import com.dcc.agents.dto.AgentNetworkMetricRequest;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "agent_network_metrics")
public class AgentNetworkMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "agent_id", nullable = false, length = 36, columnDefinition = "CHAR(36)")
    private String agentId;

    @Column(name = "interface_name", nullable = false, length = 64)
    private String interfaceName;

    @Column(name = "interface_index", nullable = false)
    private Integer interfaceIndex;

    @Column(name = "mac_address", length = 32)
    private String macAddress;

    @Column(name = "ip_addresses", length = 512)
    private String ipAddresses;

    @Column(name = "oper_state", nullable = false, length = 16)
    private String operState;

    @Column(name = "rx_bytes", nullable = false) private Long rxBytes;
    @Column(name = "tx_bytes", nullable = false) private Long txBytes;
    @Column(name = "rx_packets", nullable = false) private Long rxPackets;
    @Column(name = "tx_packets", nullable = false) private Long txPackets;
    @Column(name = "rx_errors", nullable = false) private Long rxErrors;
    @Column(name = "tx_errors", nullable = false) private Long txErrors;
    @Column(name = "rx_dropped", nullable = false) private Long rxDropped;
    @Column(name = "tx_dropped", nullable = false) private Long txDropped;

    @Column(name = "rx_bytes_per_second", nullable = false, precision = 20, scale = 2)
    private BigDecimal rxBytesPerSecond;
    @Column(name = "tx_bytes_per_second", nullable = false, precision = 20, scale = 2)
    private BigDecimal txBytesPerSecond;
    @Column(name = "rx_packets_per_second", nullable = false, precision = 20, scale = 2)
    private BigDecimal rxPacketsPerSecond;
    @Column(name = "tx_packets_per_second", nullable = false, precision = 20, scale = 2)
    private BigDecimal txPacketsPerSecond;

    @Column(name = "collected_at", nullable = false)
    private LocalDateTime collectedAt;

    protected AgentNetworkMetric() {}

    public AgentNetworkMetric(String agentId, AgentNetworkMetricRequest request) {
        this.agentId = agentId;
        this.interfaceName = request.interfaceName();
        this.interfaceIndex = request.interfaceIndex();
        this.macAddress = request.macAddress();
        this.ipAddresses = request.ipAddresses();
        this.operState = request.operState();
        this.rxBytes = request.rxBytes();
        this.txBytes = request.txBytes();
        this.rxPackets = request.rxPackets();
        this.txPackets = request.txPackets();
        this.rxErrors = request.rxErrors();
        this.txErrors = request.txErrors();
        this.rxDropped = request.rxDropped();
        this.txDropped = request.txDropped();
        this.rxBytesPerSecond = scale(request.rxBytesPerSecond());
        this.txBytesPerSecond = scale(request.txBytesPerSecond());
        this.rxPacketsPerSecond = scale(request.rxPacketsPerSecond());
        this.txPacketsPerSecond = scale(request.txPacketsPerSecond());
        this.collectedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    private static BigDecimal scale(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    public Long getId() { return id; }
    public String getAgentId() { return agentId; }
    public String getInterfaceName() { return interfaceName; }
    public Integer getInterfaceIndex() { return interfaceIndex; }
    public String getMacAddress() { return macAddress; }
    public String getIpAddresses() { return ipAddresses; }
    public String getOperState() { return operState; }
    public Long getRxBytes() { return rxBytes; }
    public Long getTxBytes() { return txBytes; }
    public Long getRxPackets() { return rxPackets; }
    public Long getTxPackets() { return txPackets; }
    public Long getRxErrors() { return rxErrors; }
    public Long getTxErrors() { return txErrors; }
    public Long getRxDropped() { return rxDropped; }
    public Long getTxDropped() { return txDropped; }
    public BigDecimal getRxBytesPerSecond() { return rxBytesPerSecond; }
    public BigDecimal getTxBytesPerSecond() { return txBytesPerSecond; }
    public BigDecimal getRxPacketsPerSecond() { return rxPacketsPerSecond; }
    public BigDecimal getTxPacketsPerSecond() { return txPacketsPerSecond; }
    public LocalDateTime getCollectedAt() { return collectedAt; }
}
