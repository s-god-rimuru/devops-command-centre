package com.dcc.kubernetes.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

public record KubernetesSnapshotRequest(
    @NotBlank @Size(max = 80) String kubernetesVersion,
    @NotNull @PositiveOrZero Integer namespaceCount,
    @NotNull @Size(max = 300) List<@Valid NodeSnapshot> nodes,
    @NotNull @Size(max = 10000) List<@Valid WorkloadSnapshot> workloads,
    @NotNull @Size(max = 30000) List<@Valid PodSnapshot> pods,
    Boolean resourceMetricsAvailable,
    @Size(max = 500) String resourceMetricsError,
    @Size(max = 300) List<@Valid NodeResourceMetric> nodeMetrics,
    @Size(max = 30000) List<@Valid PodResourceMetric> podMetrics
) {
    public record NodeSnapshot(
        @NotBlank @Size(max = 255) String name,
        @NotNull Boolean ready,
        @Size(max = 255) String roles,
        @Size(max = 80) String kubeletVersion,
        @Size(max = 255) String osImage,
        @Size(max = 80) String kernelVersion,
        @Size(max = 80) String architecture,
        @Size(max = 120) String containerRuntimeVersion,
        @PositiveOrZero Long capacityCpuMillicores,
        @PositiveOrZero Long capacityMemoryBytes,
        @PositiveOrZero Long allocatableCpuMillicores,
        @PositiveOrZero Long allocatableMemoryBytes,
        @Size(max = 1000) String conditions
    ) {}

    public record WorkloadSnapshot(
        @NotBlank @Size(max = 120) String namespace,
        @NotBlank @Size(max = 255) String name,
        @NotBlank @Size(max = 40) String kind,
        @PositiveOrZero Integer desiredReplicas,
        @PositiveOrZero Integer readyReplicas,
        @PositiveOrZero Integer availableReplicas,
        @Size(max = 2000) String images
    ) {}

    public record PodSnapshot(
        @NotBlank @Size(max = 120) String namespace,
        @NotBlank @Size(max = 255) String name,
        @Size(max = 255) String nodeName,
        @NotBlank @Size(max = 40) String phase,
        @PositiveOrZero Integer readyContainers,
        @PositiveOrZero Integer totalContainers,
        @PositiveOrZero Integer restartCount,
        @Size(max = 255) String reason,
        @Size(max = 80) String createdAt
    ) {}

    public record NodeResourceMetric(
        @NotBlank @Size(max = 255) String name,
        @PositiveOrZero Long cpuUsageMillicores,
        @PositiveOrZero Long memoryUsageBytes,
        @PositiveOrZero Double cpuUtilizationPercent,
        @PositiveOrZero Double memoryUtilizationPercent
    ) {}

    public record PodResourceMetric(
        @NotBlank @Size(max = 120) String namespace,
        @NotBlank @Size(max = 255) String name,
        @PositiveOrZero Long cpuUsageMillicores,
        @PositiveOrZero Long memoryUsageBytes
    ) {}
}
