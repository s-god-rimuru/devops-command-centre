package com.dcc.kubernetes;

import com.dcc.kubernetes.dto.KubernetesClusterDetailResponse;
import com.dcc.kubernetes.dto.KubernetesClusterRegistrationRequest;
import com.dcc.kubernetes.dto.KubernetesClusterRegistrationResponse;
import com.dcc.kubernetes.dto.KubernetesClusterSummaryResponse;
import com.dcc.kubernetes.dto.KubernetesSnapshotRequest;
import com.dcc.kubernetes.dto.KubernetesResourceMetricResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/v1/kubernetes")
public class KubernetesMonitoringController {
    private final KubernetesMonitoringService service;

    public KubernetesMonitoringController(KubernetesMonitoringService service) {
        this.service = service;
    }

    @PostMapping("/clusters/register")
    @ResponseStatus(HttpStatus.CREATED)
    public KubernetesClusterRegistrationResponse register(
        @RequestHeader(value = "X-DCC-Enrollment-Token", required = false) String enrollmentToken,
        @Valid @RequestBody KubernetesClusterRegistrationRequest request
    ) {
        return service.register(request, enrollmentToken);
    }

    @PostMapping("/clusters/{clusterId}/snapshots")
    @ResponseStatus(HttpStatus.CREATED)
    public void recordSnapshot(
        @PathVariable String clusterId,
        @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
        @Valid @RequestBody KubernetesSnapshotRequest request
    ) {
        if (authorization == null || !authorization.startsWith("Bearer ") || authorization.substring(7).isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bearer cluster credential required");
        }
        service.recordSnapshot(clusterId, authorization.substring(7).trim(), request);
    }

    @GetMapping("/clusters")
    public List<KubernetesClusterSummaryResponse> listClusters() {
        return service.listClusters();
    }

    @GetMapping("/clusters/{clusterId}")
    public KubernetesClusterDetailResponse getCluster(@PathVariable String clusterId) {
        return service.getCluster(clusterId);
    }

    @GetMapping("/clusters/{clusterId}/resource-metrics")
    public List<KubernetesResourceMetricResponse> getResourceMetrics(
        @PathVariable String clusterId,
        @RequestParam(defaultValue = "1") int hours
    ) {
        return service.getResourceMetrics(clusterId, hours);
    }
}
