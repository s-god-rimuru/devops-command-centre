package com.dcc.integrations;

import com.dcc.integrations.dto.IntegrationDtos.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.web.util.UriUtils;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Service
public class DeliveryIntegrationsService {
    private static final String MANIFEST_ACCEPT = String.join(",",
        "application/vnd.oci.image.index.v1+json",
        "application/vnd.oci.image.manifest.v1+json",
        "application/vnd.docker.distribution.manifest.list.v2+json",
        "application/vnd.docker.distribution.manifest.v2+json"
    );

    private final RestClient client;
    private final String gitlabUrl;
    private final String gitlabToken;
    private final String argocdUrl;
    private final String argocdToken;
    private final String zotUrl;
    private final String zotUsername;
    private final String zotPassword;

    public DeliveryIntegrationsService(
        RestClient.Builder builder,
        @Value("${DCC_GITLAB_URL:}") String gitlabUrl,
        @Value("${DCC_GITLAB_TOKEN:}") String gitlabToken,
        @Value("${DCC_ARGOCD_URL:}") String argocdUrl,
        @Value("${DCC_ARGOCD_TOKEN:}") String argocdToken,
        @Value("${DCC_ZOT_URL:}") String zotUrl,
        @Value("${DCC_ZOT_USERNAME:}") String zotUsername,
        @Value("${DCC_ZOT_PASSWORD:}") String zotPassword
    ) {
        this.client = builder.build();
        this.gitlabUrl = trimSlash(gitlabUrl);
        this.gitlabToken = gitlabToken == null ? "" : gitlabToken.trim();
        this.argocdUrl = trimSlash(argocdUrl);
        this.argocdToken = argocdToken == null ? "" : argocdToken.trim();
        this.zotUrl = trimSlash(zotUrl);
        this.zotUsername = zotUsername == null ? "" : zotUsername;
        this.zotPassword = zotPassword == null ? "" : zotPassword;
    }

    public IntegrationOverviewResponse overview() {
        return new IntegrationOverviewResponse(
            configured(gitlabUrl, gitlabToken),
            configured(argocdUrl, argocdToken),
            configured(zotUrl, "configured")
        );
    }

    public List<GitLabProjectResponse> gitlabProjects(int perPage) {
        requireConfigured(gitlabUrl, gitlabToken, "GitLab");
        int pageSize = clamp(perPage, 1, 100);
        JsonNode root = gitlabGet(gitlabUrl + "/api/v4/projects?simple=true&order_by=last_activity_at&sort=desc&per_page=" + pageSize);
        List<GitLabProjectResponse> result = new ArrayList<>();
        for (JsonNode item : array(root)) {
            result.add(new GitLabProjectResponse(
                item.path("id").asLong(), text(item, "name"), text(item, "path_with_namespace"),
                text(item, "web_url"), text(item, "default_branch"), text(item, "last_activity_at")
            ));
        }
        return result;
    }

    public List<GitLabPipelineResponse> gitlabPipelines(long projectId, int perPage) {
        requireConfigured(gitlabUrl, gitlabToken, "GitLab");
        if (projectId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "projectId must be positive");
        int pageSize = clamp(perPage, 1, 100);
        String url = gitlabUrl + "/api/v4/projects/" + projectId + "/pipelines?order_by=id&sort=desc&per_page=" + pageSize;
        JsonNode root = gitlabGet(url);
        List<GitLabPipelineResponse> result = new ArrayList<>();
        for (JsonNode item : array(root)) {
            result.add(new GitLabPipelineResponse(
                item.path("id").asLong(), text(item, "status"), text(item, "ref"), text(item, "sha"),
                text(item, "web_url"), text(item, "created_at"), text(item, "updated_at"), number(item, "duration")
            ));
        }
        return result;
    }

    public List<GitLabJobResponse> gitlabJobs(long projectId, long pipelineId, int perPage) {
        requireConfigured(gitlabUrl, gitlabToken, "GitLab");
        if (projectId <= 0 || pipelineId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "projectId and pipelineId must be positive");
        int pageSize = clamp(perPage, 1, 100);
        String url = gitlabUrl + "/api/v4/projects/" + projectId + "/pipelines/" + pipelineId + "/jobs?per_page=" + pageSize;
        JsonNode root = gitlabGet(url);
        List<GitLabJobResponse> result = new ArrayList<>();
        for (JsonNode item : array(root)) {
            result.add(new GitLabJobResponse(
                item.path("id").asLong(), text(item, "name"), text(item, "stage"), text(item, "status"),
                item.path("allow_failure").asBoolean(false), text(item, "started_at"), text(item, "finished_at"),
                number(item, "duration"), text(item, "web_url")
            ));
        }
        return result;
    }

    public List<ArgoApplicationResponse> argocdApplications() {
        requireConfigured(argocdUrl, argocdToken, "Argo CD");
        JsonNode root = argoGet(argocdUrl + "/api/v1/applications");
        JsonNode items = root.isArray() ? root : root.path("items");
        List<ArgoApplicationResponse> result = new ArrayList<>();
        if (!items.isArray()) return result;
        for (JsonNode item : items) {
            JsonNode metadata = item.path("metadata");
            JsonNode spec = item.path("spec");
            JsonNode source = spec.path("source");
            JsonNode destination = spec.path("destination");
            JsonNode status = item.path("status");
            JsonNode sync = status.path("sync");
            JsonNode health = status.path("health");
            JsonNode operation = status.path("operationState");
            result.add(new ArgoApplicationResponse(
                text(metadata, "name"), text(spec, "project"), text(source, "repoURL"),
                text(source, "path"), text(source, "targetRevision"), text(destination, "server"),
                text(destination, "namespace"), text(sync, "status"), text(health, "status"),
                text(sync, "revision"), text(operation, "phase"), text(operation, "finishedAt")
            ));
        }
        return result;
    }

    public List<ZotRepositoryResponse> zotRepositories() {
        requireConfigured(zotUrl, "configured", "Zot");
        JsonNode root = zotGet(zotUrl + "/v2/_catalog?n=500");
        JsonNode repositories = root.path("repositories");
        List<ZotRepositoryResponse> result = new ArrayList<>();
        if (repositories.isArray()) repositories.forEach(item -> result.add(new ZotRepositoryResponse(item.asText())));
        return result;
    }

    public List<ZotTagResponse> zotTags(String repository) {
        requireConfigured(zotUrl, "configured", "Zot");
        String safeRepository = validateRepository(repository);
        String encodedRepository = encodeRepository(safeRepository);
        JsonNode root = zotGet(zotUrl + "/v2/" + encodedRepository + "/tags/list?n=100");
        JsonNode tags = root.path("tags");
        List<ZotTagResponse> result = new ArrayList<>();
        if (!tags.isArray()) return result;
        int count = 0;
        for (JsonNode tagNode : tags) {
            if (count++ >= 100) break;
            String tag = tagNode.asText();
            String digest = manifestDigest(encodedRepository, tag);
            result.add(new ZotTagResponse(tag, digest, null));
        }
        return result;
    }

    private JsonNode gitlabGet(String url) {
        return getJson(url, "PRIVATE-TOKEN", gitlabToken, null);
    }

    private JsonNode argoGet(String url) {
        return getJson(url, HttpHeaders.AUTHORIZATION, "Bearer " + argocdToken, null);
    }

    private JsonNode zotGet(String url) {
        String basic = Base64.getEncoder().encodeToString((zotUsername + ":" + zotPassword).getBytes(StandardCharsets.UTF_8));
        String authorization = zotUsername.isBlank() && zotPassword.isBlank() ? null : "Basic " + basic;
        return getJson(url, authorization == null ? null : HttpHeaders.AUTHORIZATION, authorization, null);
    }

    private JsonNode getJson(String url, String headerName, String headerValue, String accept) {
        try {
            RestClient.RequestHeadersSpec<?> request = client.get().uri(url).accept(MediaType.APPLICATION_JSON);
            if (headerName != null && headerValue != null) request = request.header(headerName, headerValue);
            if (accept != null) request = request.header(HttpHeaders.ACCEPT, accept);
            JsonNode body = request.retrieve().body(JsonNode.class);
            return body == null ? JsonNodeFactory.instance.objectNode() : body;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "Integration request failed. Check service URL, TLS trust, network access and token permissions.");
        }
    }

    private String manifestDigest(String encodedRepository, String tag) {
        try {
            String encodedTag = UriUtils.encodePathSegment(tag, StandardCharsets.UTF_8);
            String url = zotUrl + "/v2/" + encodedRepository + "/manifests/" + encodedTag;
            return client.method(HttpMethod.HEAD).uri(url)
                .header(HttpHeaders.ACCEPT, MANIFEST_ACCEPT)
                .headers(headers -> applyZotAuth(headers))
                .exchange((request, response) -> response.getHeaders().getFirst("Docker-Content-Digest"));
        } catch (Exception ignored) {
            return null;
        }
    }

    private void applyZotAuth(HttpHeaders headers) {
        if (!zotUsername.isBlank() || !zotPassword.isBlank()) {
            String value = Base64.getEncoder().encodeToString((zotUsername + ":" + zotPassword).getBytes(StandardCharsets.UTF_8));
            headers.set(HttpHeaders.AUTHORIZATION, "Basic " + value);
        }
    }

    private static List<JsonNode> array(JsonNode node) {
        List<JsonNode> result = new ArrayList<>();
        if (node != null && node.isArray()) node.forEach(result::add);
        return result;
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() || value.isMissingNode() ? null : value.asText();
    }

    private static Double number(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() || !value.isNumber() ? null : value.asDouble();
    }

    private static String validateRepository(String repository) {
        if (repository == null || repository.isBlank() || repository.length() > 512 ||
            repository.startsWith("/") || repository.endsWith("/") || repository.contains("..") ||
            !repository.matches("[A-Za-z0-9._/-]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Zot repository name");
        }
        return repository;
    }

    private static String encodeRepository(String repository) {
        String[] segments = repository.split("/");
        List<String> encoded = new ArrayList<>();
        for (String segment : segments) encoded.add(UriUtils.encodePathSegment(segment, StandardCharsets.UTF_8));
        return String.join("/", encoded);
    }

    private static boolean configured(String url, String credential) {
        return url != null && !url.isBlank() && credential != null && !credential.isBlank();
    }

    private static void requireConfigured(String url, String credential, String service) {
        if (!configured(url, credential)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, service + " integration is not configured on the DCC backend");
        }
    }

    private static String trimSlash(String value) {
        if (value == null) return "";
        String result = value.trim();
        while (result.endsWith("/")) result = result.substring(0, result.length() - 1);
        return result;
    }

    private static int clamp(int value, int minimum, int maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }
}
