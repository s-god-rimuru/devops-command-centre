package com.dcc.integrations;

import com.dcc.integrations.dto.IntegrationDtos.*;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/integrations")
public class DeliveryIntegrationsController {
    private final DeliveryIntegrationsService service;

    public DeliveryIntegrationsController(DeliveryIntegrationsService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    public IntegrationOverviewResponse overview() {
        return service.overview();
    }

    @GetMapping("/gitlab/projects")
    public List<GitLabProjectResponse> gitlabProjects(
        @RequestParam(defaultValue = "50") int perPage
    ) {
        return service.gitlabProjects(perPage);
    }

    @GetMapping("/gitlab/projects/{projectId}/pipelines")
    public List<GitLabPipelineResponse> gitlabPipelines(
        @PathVariable long projectId,
        @RequestParam(defaultValue = "20") int perPage
    ) {
        return service.gitlabPipelines(projectId, perPage);
    }

    @GetMapping("/gitlab/projects/{projectId}/pipelines/{pipelineId}/jobs")
    public List<GitLabJobResponse> gitlabJobs(
        @PathVariable long projectId,
        @PathVariable long pipelineId,
        @RequestParam(defaultValue = "50") int perPage
    ) {
        return service.gitlabJobs(projectId, pipelineId, perPage);
    }

    @GetMapping("/argocd/applications")
    public List<ArgoApplicationResponse> argocdApplications() {
        return service.argocdApplications();
    }

    @GetMapping("/zot/repositories")
    public List<ZotRepositoryResponse> zotRepositories() {
        return service.zotRepositories();
    }

    @GetMapping("/zot/tags")
    public List<ZotTagResponse> zotTags(@RequestParam String repository) {
        return service.zotTags(repository);
    }
}
