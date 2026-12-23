package com.dcc.integrations.dto;

public final class IntegrationDtos {
    private IntegrationDtos() {}

    public record IntegrationOverviewResponse(
        boolean gitlabConfigured,
        boolean argocdConfigured,
        boolean zotConfigured
    ) {}

    public record GitLabProjectResponse(
        long id,
        String name,
        String pathWithNamespace,
        String webUrl,
        String defaultBranch,
        String lastActivityAt
    ) {}

    public record GitLabPipelineResponse(
        long id,
        String status,
        String ref,
        String sha,
        String webUrl,
        String createdAt,
        String updatedAt,
        Double duration
    ) {}

    public record GitLabJobResponse(
        long id,
        String name,
        String stage,
        String status,
        boolean allowFailure,
        String startedAt,
        String finishedAt,
        Double duration,
        String webUrl
    ) {}

    public record ArgoApplicationResponse(
        String name,
        String project,
        String repositoryUrl,
        String path,
        String targetRevision,
        String destinationServer,
        String namespace,
        String syncStatus,
        String healthStatus,
        String revision,
        String operationPhase,
        String finishedAt
    ) {}

    public record ZotRepositoryResponse(String name) {}

    public record ZotTagResponse(String name, String digest, String mediaType) {}
}
