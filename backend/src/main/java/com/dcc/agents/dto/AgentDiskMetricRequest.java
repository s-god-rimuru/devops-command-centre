package com.dcc.agents.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record AgentDiskMetricRequest(

    @NotBlank
    @Size(max = 255)
    String mountPoint,

    @NotBlank
    @Size(max = 100)
    String filesystem,

    @NotNull
    @Positive
    Long totalBytes,

    @NotNull
    @PositiveOrZero
    Long usedBytes,

    @NotNull
    @PositiveOrZero
    Long availableBytes,

    @NotNull
    @DecimalMin("0.0")
    @DecimalMax("100.0")
    BigDecimal usagePercent

) {}
