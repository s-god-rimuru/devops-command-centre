package com.dcc.kubernetes.dto;

public record KubernetesClusterRegistrationResponse(
    String clusterId,
    String clusterName,
    String site,
    String credential
) {}
