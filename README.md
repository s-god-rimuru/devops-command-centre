# DCC delivery integrations: GitLab, Zot and Argo CD

This is an incremental, read-only integration module for the existing DevOps Command Center. It adds backend proxies and dashboard views for GitLab projects/pipelines/jobs, Zot repositories/tags/image digests, and Argo CD applications.

## Security model

- All external credentials remain on the DCC backend as environment variables. They are never sent to the browser.
- GitLab uses a token with `read_api` access and only the projects visible to that token's user.
- Argo CD uses a token limited to read access for applications. Do not use an admin token.
- Zot should use a read/pull-only account if authentication is enabled. Zot credentials are optional only when the registry's read endpoints are intentionally anonymous on a trusted private network.
- These endpoints are read-only. DCC does not start pipelines, retry jobs, sync Argo applications, delete artifacts or mutate registry data.
- The current DCC PoC API does not yet have OIDC/RBAC enforcement. Keep it on the trusted management network until that workstream is completed.
- Keep TLS verification enabled. For internal/self-signed certificates, add the issuing CA to the JVM truststore used by the backend. Never disable certificate validation to make an integration work.

## Files in this update

```text
backend/src/main/java/com/dcc/integrations/
  DeliveryIntegrationsController.java
  DeliveryIntegrationsService.java
  dto/IntegrationDtos.java
frontend/src/App.tsx
frontend/src/App.css
```

No database migration is required. Integration configuration is externalized to backend environment variables.

## Backend configuration

Set these in the same terminal/session that starts Spring Boot. Retain the existing `DCC_DB_URL`, `DCC_DB_USERNAME` and `DCC_DB_PASSWORD` variables too.

```bash
export DCC_GITLAB_URL="https://YOUR_GITLAB_HOST"
read -s -p "GitLab read_api token: " DCC_GITLAB_TOKEN
echo
export DCC_GITLAB_TOKEN

export DCC_ARGOCD_URL="https://YOUR_ARGOCD_HOST"
read -s -p "Argo CD read-only API token: " DCC_ARGOCD_TOKEN
echo
export DCC_ARGOCD_TOKEN

export DCC_ZOT_URL="https://YOUR_ZOT_HOST:5000"
read -p "Zot read-only username (leave blank for anonymous): " DCC_ZOT_USERNAME
export DCC_ZOT_USERNAME
if [ -n "$DCC_ZOT_USERNAME" ]; then
  read -s -p "Zot read-only password: " DCC_ZOT_PASSWORD
  echo
  export DCC_ZOT_PASSWORD
fi

cd ~/devops-command-center/backend
mvn clean test
mvn spring-boot:run
```

Use the real hostnames already configured in your environment. For the known lab services, examples are the GitLab CE hostname, the Argo CD API hostname reachable from the backend, and `zot-poc.mig.in:5000`; verify the actual scheme, port and certificate before setting the variables.

To run in an unattended systemd service, place these variables in a root-readable EnvironmentFile or retrieve them from your secrets manager. Do not place tokens in Git, frontend `.env` files, shell history or application logs.

## Frontend

The existing Vite proxy sends `/api` requests to the backend. No external token is needed in Vite.

```bash
cd ~/devops-command-center/frontend
npm run build
npm run dev
```

The **Delivery Integrations** section appears below Kubernetes Monitoring. It refreshes overview/projects/pipelines/Argo applications approximately every 30 seconds and Zot tags every 60 seconds.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/integrations/overview` | Reports which integrations are configured on the backend (configuration, not connectivity test) |
| GET | `/api/v1/integrations/gitlab/projects` | Lists projects visible to the configured token; accepts `perPage` |
| GET | `/api/v1/integrations/gitlab/projects/{projectId}/pipelines` | Recent pipelines for a project; accepts `perPage` |
| GET | `/api/v1/integrations/gitlab/projects/{projectId}/pipelines/{pipelineId}/jobs` | Jobs in a pipeline; accepts `perPage` |
| GET | `/api/v1/integrations/argocd/applications` | Application sync/health and source/destination metadata |
| GET | `/api/v1/integrations/zot/repositories` | OCI catalog |
| GET | `/api/v1/integrations/zot/tags?repository=team/image` | Tags and registry-provided manifest digests, where HEAD is supported |

Example checks:

```bash
curl -sS http://localhost:8080/api/v1/integrations/overview | jq .
curl -sS http://localhost:8080/api/v1/integrations/gitlab/projects | jq .
curl -sS http://localhost:8080/api/v1/integrations/argocd/applications | jq .
curl -sS http://localhost:8080/api/v1/integrations/zot/repositories | jq .
```

A service that is not configured returns HTTP 503 from its data endpoint. A configured but unreachable service returns HTTP 502. Check backend connectivity, DNS, firewall rules, token scopes/permissions and JVM CA trust. A Zot tag may display without a digest if the registry does not return `Docker-Content-Digest` to the manifest HEAD request.

## Validation checklist

1. `mvn clean test` compiles the backend and runs any existing tests.
2. `npm run build` completes in the existing frontend environment.
3. `/api/v1/integrations/overview` shows the expected configured flags.
4. GitLab returns accessible projects and recent pipeline statuses.
5. Selecting a pipeline shows its jobs and stages.
6. Argo CD returns app sync and health status for the configured token's permitted applications.
7. Zot returns repository names, tags and digests where available.
8. Browser Network/DevTools confirms that no GitLab, Argo CD or Zot token is sent to the frontend.

## Current scope / next work

This increment is a read-only status view, not a deployment control plane. It does not yet persist pipeline/deployment history, receive GitLab webhooks, expose security scan/SBOM/signature attestations, correlate deployments to Kubernetes workloads, or trigger Argo sync/rollback. Those are follow-up increments. Before enabling mutating operations, implement OIDC/RBAC, approval/audit trails and scoped service identities.
