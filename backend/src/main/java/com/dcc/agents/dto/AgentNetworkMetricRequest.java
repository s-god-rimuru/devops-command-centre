package com.dcc.agents.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record AgentNetworkMetricRequest(
    @NotBlank @Size(max = 64)
    String interfaceName,

    @NotNull @PositiveOrZero
    Integer interfaceIndex,

    @Size(max = 32)
    String macAddress,

    @Size(max = 512)
    String ipAddresses,

    @NotBlank @Pattern(regexp = "up|down|unknown")
    String operState,

    @NotNull @PositiveOrZero Long rxBytes,
    @NotNull @PositiveOrZero Long txBytes,
    @NotNull @PositiveOrZero Long rxPackets,
    @NotNull @PositiveOrZero Long txPackets,
    @NotNull @PositiveOrZero Long rxErrors,
    @NotNull @PositiveOrZero Long txErrors,
    @NotNull @PositiveOrZero Long rxDropped,
    @NotNull @PositiveOrZero Long txDropped,

    @NotNull @DecimalMin("0.0") BigDecimal rxBytesPerSecond,
    @NotNull @DecimalMin("0.0") BigDecimal txBytesPerSecond,
    @NotNull @DecimalMin("0.0") BigDecimal rxPacketsPerSecond,
    @NotNull @DecimalMin("0.0") BigDecimal txPacketsPerSecond
) {}
