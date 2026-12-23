package com.dcc.kubernetes;

import com.dcc.kubernetes.dto.KubernetesAlertEventResponse;
import com.dcc.kubernetes.dto.KubernetesAlertRuleResponse;
import com.dcc.kubernetes.dto.UpdateKubernetesAlertRuleRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/v1/kubernetes")
public class KubernetesAlertController {
    private final KubernetesAlertService service;
    public KubernetesAlertController(KubernetesAlertService service) { this.service = service; }

    @GetMapping("/alerts")
    public List<KubernetesAlertEventResponse> listEvents(
        @RequestParam(required = false) String clusterId,
        @RequestParam(required = false, defaultValue = "ACTIVE") String status
    ) { return service.listEvents(clusterId, status); }

    @GetMapping("/alert-rules")
    public List<KubernetesAlertRuleResponse> listRules() { return service.listRules(); }

    @PutMapping("/alert-rules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateRule(@PathVariable long id, @Valid @RequestBody UpdateKubernetesAlertRuleRequest request) {
        service.updateRule(id, request);
    }

    @PostMapping("/alerts/{id}/acknowledge")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void acknowledge(@PathVariable long id, @RequestHeader(value = "X-Operator", required = false) String operator) {
        service.acknowledge(id, operator);
    }
}
