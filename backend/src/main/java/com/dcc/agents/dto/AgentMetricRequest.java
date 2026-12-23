package com.dcc.agents.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

public record AgentMetricRequest(

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("100.0")
    BigDecimal cpuUsagePercent,

    @NotNull
    @PositiveOrZero
    Long memoryUsedBytes,

    @NotNull
    @PositiveOrZero
    Long memoryTotalBytes,

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("100.0")
    BigDecimal memoryUsagePercent

) {}
