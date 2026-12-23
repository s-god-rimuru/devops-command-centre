package com.dcc.kubernetes.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record KubernetesClusterRegistrationRequest(
    @NotBlank @Size(max = 120) String clusterName,
    @NotBlank @Size(max = 80) String site
) {}
