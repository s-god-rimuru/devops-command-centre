# DevOps Command Center (DCC)

**A self-hosted dashboard for monitoring infrastructure, Kubernetes clusters, alerts, and delivery-platform health.**

DevOps Command Center (DCC) brings operational signals from Linux hosts, K3s/Kubernetes, GitLab, Zot, and Argo CD into one web interface. It is designed for private-network and on-premises environments where teams need a central view of infrastructure and delivery status without moving operational credentials into the browser.

> **Project status:** Active proof of concept (PoC). The host, Kubernetes, alerting, and read-only delivery-integration modules are implemented in the current development line. Authentication/RBAC, audit-grade attribution, advanced network probes, centralized logs/traces, database observability, and backup/recovery views remain future work. Review the [Security and limitations](#security-and-current-limitations) section before deploying.

---

## Contents

- [What DCC provides](#what-dcc-provides)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Configure external integrations](#configure-external-integrations)
- [Run the host agent](#run-the-host-agent)
- [Kubernetes collector](#kubernetes-collector)
- [API overview](#api-overview)
- [Development workflow](#development-workflow)
- [Security and current limitations](#security-and-current-limitations)
- [Roadmap](#roadmap)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## What DCC provides

### Host monitoring

A lightweight Go agent reports host inventory and telemetry to the Spring Boot API. The dashboard currently includes:

- Agent enrollment, heartbeat, online/offline state, and host inventory.
- CPU and memory utilization history.
- Filesystem capacity and usage history by mount point.
- Per-interface network state, RX/TX throughput, packet rates, errors, and drops.
- Agent and metric refresh in the dashboard.

Network rates are calculated from interface counter deltas. The first sample after agent startup establishes a baseline; meaningful rates require subsequent samples. Virtual and bridge interfaces may be included, so summing every interface does not always represent physical-link traffic.

### Alert Center

The host Alert Center evaluates configurable thresholds and maintains an event lifecycle:

- `FIRING`
- `ACKNOWLEDGED`
- `RESOLVED`

Default host rules cover CPU, memory, disk usage, network error/drop counter changes, and agent availability. Events are deduplicated while a condition remains active. Rules can be enabled/disabled and thresholds can be adjusted from the dashboard.

### Kubernetes monitoring

A separate read-only collector reports each registered cluster to DCC. The current module provides:

- Multiple cluster inventory, including separate sites/clusters.
- Node readiness and cluster summary information.
- Namespace, workload, and pod inventory/status.
- Node CPU and memory usage from the Kubernetes Metrics API (`metrics.k8s.io`).
- Pod CPU and memory usage.
- Historical node resource metrics.
- Kubernetes alert rules and events for node readiness, pending/failed pods, image-pull failures, unavailable workloads, restarts, high node CPU/memory, and collector availability.

The collector uses scoped read-only Kubernetes permissions. It does not need to read Kubernetes Secrets or modify workloads. Resource metrics require a working Metrics API, commonly provided by Metrics Server.

### Delivery-platform integrations

DCC includes read-only backend integrations and dashboard views for:

| Platform | Current visibility |
|---|---|
| GitLab | Projects, recent pipelines, pipeline jobs, stages, statuses, durations, and links to GitLab |
| Argo CD | Applications, source/destination metadata, sync status, health status, and revision |
| Zot | OCI repositories, tags, and manifest digests when the registry returns them |

These integrations use credentials configured on the backend. DCC does **not** currently start/retry pipelines, sync or roll back Argo CD applications, or modify/delete registry artifacts.

## Architecture

```mermaid
flowchart LR
    subgraph Hosts[Linux hosts]
        A[DCC Go agent]
    end

    subgraph Clusters[K3s / Kubernetes clusters]
        K1[Read-only DCC K8s collector]
        M[Metrics API]
        M --> K1
    end

    subgraph DCC[DCC server]
        UI[React dashboard]
        API[Spring Boot REST API]
        DB[(MySQL 8)]
        UI -->|/api requests| API
        A -->|HTTPS / agent credential| API
        K1 -->|HTTPS / cluster credential| API
        API --> DB
    end

    subgraph Delivery[Delivery platforms]
        GL[GitLab]
        AR[Argo CD]
        Z[Zot registry]
    end

    API -->|Read-only API| GL
    API -->|Read-only API| AR
    API -->|OCI catalog / tags| Z
```

The browser communicates with the DCC backend through the frontend's `/api` proxy. GitLab, Argo CD, and Zot credentials are held by the backend and are not intended to be sent to the browser.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Axios, ECharts, Lucide React |
| Backend | Java 17, Spring Boot 3.5.x, Spring Data JPA, Spring Web, Maven |
| Database | MySQL 8, Flyway database migrations |
| Host telemetry | Go agent, Linux `/proc` and `/sys` metrics |
| Kubernetes telemetry | Go collector, Kubernetes API, `metrics.k8s.io` |
| Integrations | GitLab API, Argo CD API, Zot OCI registry API |

## Repository layout

The main source directories are:

```text
 devops-command-center/
 ├── backend/          # Spring Boot API, persistence, Flyway migrations
 ├── frontend/         # React + TypeScript dashboard
 ├── agent/            # Linux host monitoring agent (Go)
 └── k8s-collector/    # Read-only Kubernetes collector and deployment manifests
```

Additional documentation and deployment files may be present as the project evolves.

## Prerequisites

Install the following on the development machine or server:

- **Java 17**
- **Maven** (compatible with the backend project)
- **MySQL 8**
- **Node.js and npm** (use a version supported by the frontend dependencies)
- **Go** matching the version declared in `agent/go.mod` and `k8s-collector/go.mod`
- **Git**
- For Kubernetes collection: access to each target cluster and a functioning Kubernetes Metrics API if CPU/memory metrics are required.
- For external integrations: network connectivity from the DCC backend to GitLab, Argo CD, and Zot, including trusted TLS certificates.

## Getting started

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd devops-command-center
```

Replace the placeholder with your GitHub repository URL.

### 2. Create the MySQL database and application user

Connect to MySQL as an administrative user and create a database and a dedicated DCC user. Replace the example password with a strong secret:

```sql
CREATE DATABASE dcc
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'dcc_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON dcc.* TO 'dcc_app'@'localhost';
```

The backend uses Flyway to apply schema migrations at startup. The configured database user therefore needs the schema privileges required by those migrations. Restrict the account to the DCC database; do not use the MySQL root account for the application.

### 3. Start the backend

Open a terminal and export the database configuration in the **same shell** that will run Spring Boot:

```bash
cd backend

export DCC_DB_URL="jdbc:mysql://127.0.0.1:3306/dcc"
export DCC_DB_USERNAME="dcc_app"
read -s -p "DCC MySQL password: " DCC_DB_PASSWORD
echo
export DCC_DB_PASSWORD
export DCC_OIDC_ISSUER_URI="https://identity.example.internal/realms/dcc"
export DCC_OIDC_AUDIENCE="dcc-api"

mvn clean test
mvn spring-boot:run
```

Flyway applies pending migrations automatically. The backend listens on port `8080` by default.

Check the health endpoint from another terminal:

```bash
curl -sS http://localhost:8080/api/v1/system/health | jq .
```

### 4. Start the frontend

Configure the frontend with the same OIDC provider. Register the frontend callback and post-logout URLs with the provider (both default to the Vite origin):

```bash
export VITE_OIDC_AUTHORITY="https://identity.example.internal/realms/dcc"
export VITE_OIDC_CLIENT_ID="dcc-dashboard"
export VITE_OIDC_REDIRECT_URI="http://localhost:5173"
export VITE_OIDC_POST_LOGOUT_REDIRECT_URI="http://localhost:5173"
```

The provider must issue access tokens for the `dcc-api` audience. Include a `roles` claim in access tokens and assign `DCC_ADMIN` only to operators who may acknowledge alerts or change alert rules. All authenticated users may read dashboard data. Agent, Kubernetes collector, and supply-chain ingestion remain credential-authenticated independently of dashboard OIDC.

In another terminal:

```bash
cd frontend
npm install
npm run build
npm run dev
```

Open the local Vite URL printed in the terminal (normally `http://localhost:5173`). The Vite development configuration proxies `/api` requests to the backend on `http://localhost:8080`.

### 5. Build the host agent

From the repository root:

```bash
cd agent
go test ./...
go build -o dcc-agent ./cmd/dcc-agent
```

Configure the agent with the DCC server URL and its enrolled identity/credential. Example for a local development setup:

```bash
export DCC_AGENT_ID="YOUR_ENROLLED_AGENT_ID"
export DCC_SERVER_URL="http://localhost:8080"
read -s -p "Agent credential: " DCC_AGENT_CREDENTIAL
echo
export DCC_AGENT_CREDENTIAL

./dcc-agent
```

Use a server URL reachable from the machine running the agent. `localhost` is suitable only when the agent and backend run on the same host/network namespace. For remote agents, use the DCC server's reachable HTTPS address and ensure its CA certificate is trusted. Obtain the agent ID and credential through the project's enrollment flow; do not invent or reuse credentials from another host.

## Configure external integrations

Integrations are optional. Set only the services you have deployed and want DCC to read. Configure these variables in the backend process environment, not in the frontend:

| Variable | Purpose |
|---|---|
| `DCC_GITLAB_URL` | Base URL of the GitLab instance |
| `DCC_GITLAB_TOKEN` | GitLab token with `read_api` scope and access only to the intended projects |
| `DCC_ARGOCD_URL` | Argo CD API base URL |
| `DCC_ARGOCD_TOKEN` | Argo CD token restricted to read-only application access |
| `DCC_ZOT_URL` | Zot registry base URL, including scheme and port |
| `DCC_ZOT_USERNAME` | Optional Zot read-only username |
| `DCC_ZOT_PASSWORD` | Optional Zot read-only password |

Example (enter tokens interactively so they are not embedded in the command text):

```bash
export DCC_GITLAB_URL="https://gitlab.example.internal"
read -s -p "GitLab read_api token: " DCC_GITLAB_TOKEN
echo
export DCC_GITLAB_TOKEN

export DCC_ARGOCD_URL="https://argocd.example.internal"
read -s -p "Argo CD read-only token: " DCC_ARGOCD_TOKEN
echo
export DCC_ARGOCD_TOKEN

export DCC_ZOT_URL="https://zot.example.internal:5000"
```

For an authenticated Zot registry, also export `DCC_ZOT_USERNAME` and `DCC_ZOT_PASSWORD` using a read/pull-only account. Keep TLS verification enabled. If an internal service uses a private CA, install the issuing CA in the JVM trust store used by the backend; do not disable certificate validation.

Restart the backend after changing integration environment variables. The overview endpoint reports whether an integration is configured; a configured flag does not guarantee the upstream service is reachable.

## Kubernetes collector

Deploy one collector per target cluster. The collector reports cluster inventory and resource metrics to the DCC API using a per-cluster credential and a Kubernetes ServiceAccount with read-only permissions.

The deployment manifests are under `k8s-collector/deploy/`. Before deploying:

1. Ensure the DCC API is reachable from inside the cluster. Do not configure the collector to call `localhost` unless the backend truly runs in the same pod/network namespace.
2. Set the DCC server URL in the collector Deployment manifest to the reachable API URL.
3. Create or retain the cluster-specific collector authentication Secret required by the deployment.
4. Apply the RBAC and Deployment manifests from the repository root.
5. Confirm the Metrics API is available if node/pod CPU and memory metrics are required.

Typical checks (replace the context names):

```bash
kubectl --context <CLUSTER_CONTEXT> get apiservice v1beta1.metrics.k8s.io
kubectl --context <CLUSTER_CONTEXT> top nodes
kubectl --context <CLUSTER_CONTEXT> top pods -A
kubectl --context <CLUSTER_CONTEXT> -n dcc-system get pods
kubectl --context <CLUSTER_CONTEXT> -n dcc-system logs deployment/dcc-k8s-collector --tail=100
```

Use the exact collector image tag and environment values defined by the manifests in your checkout. Do not grant the collector permission to read Kubernetes Secrets or mutate workloads unless a separately reviewed feature explicitly requires it.

## API overview

The backend currently exposes these principal endpoints (additional agent enrollment and telemetry endpoints are defined in the backend source):

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/system/health` | Backend health |
| `GET` | `/api/v1/agents` | Registered host agents |
| `GET` | `/api/v1/agents/{agentId}/metrics` | CPU/memory history |
| `GET` | `/api/v1/agents/{agentId}/disk-metrics` | Filesystem metric history |
| `GET` | `/api/v1/agents/{agentId}/network-metrics` | Per-interface network history |
| `GET` | `/api/v1/alerts` | Host alert events |
| `GET` | `/api/v1/alerts/rules` | Host alert rules |
| `GET` | `/api/v1/kubernetes/clusters` | Registered Kubernetes clusters |
| `GET` | `/api/v1/kubernetes/clusters/{clusterId}` | Cluster inventory/detail |
| `GET` | `/api/v1/kubernetes/clusters/{clusterId}/resource-metrics?hours=1` | Kubernetes resource history |
| `GET` | `/api/v1/kubernetes/alerts?clusterId={id}&status=ACTIVE` | Kubernetes alert events |
| `GET` | `/api/v1/integrations/overview` | Integration configuration status |
| `GET` | `/api/v1/integrations/gitlab/projects` | GitLab projects visible to the configured token |
| `GET` | `/api/v1/integrations/gitlab/projects/{projectId}/pipelines` | Recent project pipelines |
| `GET` | `/api/v1/integrations/gitlab/projects/{projectId}/pipelines/{pipelineId}/jobs` | Jobs for a pipeline |
| `GET` | `/api/v1/integrations/argocd/applications` | Argo CD application status |
| `GET` | `/api/v1/integrations/zot/repositories` | Zot repositories |
| `GET` | `/api/v1/integrations/zot/tags?repository=team/image` | Zot tags and available digests |

History endpoints support the ranges implemented by the corresponding API; for host and Kubernetes history this is typically `1`, `6`, `24`, or `168` hours. Check the controller/service implementation if you change the API contract.

## Development workflow

Run the backend and frontend in separate terminals during local development. A typical validation cycle is:

```bash
# Backend
cd backend
mvn clean test

# Frontend
cd ../frontend
npm run build

# Host agent
cd ../agent
go test ./...
go build ./cmd/dcc-agent
```

For Kubernetes collector changes, also build and test from `k8s-collector/` using its Go module. Validate manifests against a non-production test cluster before applying them to a shared cluster.

Before committing:

- Check `git status` and review the complete diff.
- Never commit `.env` files, tokens, passwords, kubeconfigs, private keys, or generated credentials.
- Keep API DTOs and frontend interfaces in sync when changing response fields.
- Add or update Flyway migrations for schema changes; do not edit migrations that have already been applied in shared environments.
- Prefer read-only, least-privilege service credentials for integrations and collectors.

## Security and current limitations

DCC is still a PoC and must be deployed accordingly.

- **Authentication/RBAC:** Dashboard APIs require an OIDC access token issued by `DCC_OIDC_ISSUER_URI` with the configured `DCC_OIDC_AUDIENCE`. Reads require an authenticated user; dashboard mutations require the `DCC_ADMIN` role in the token's `roles` claim. Health checks are public. Agent, Kubernetes collector, and supply-chain ingestion endpoints use their own enrollment or service credentials. Configure HTTPS and restrict network access to the dashboard and API.
- **Audit:** Alert acknowledgement and administrative changes are not yet backed by a complete identity-grade audit trail.
- **GitLab/Argo CD/Zot:** Current integrations are read-only. Pipeline history persistence, webhooks, security-gate attestations, image promotion workflows, and deployment actions are not included yet.
- **Network observability:** Interface counters and rates are available. Configured RTT/packet-loss/DNS probes, WireGuard tunnel monitoring, and SNMP-based network-device monitoring are not yet included in this DCC module.
- **Logs and traces:** Centralized OpenTelemetry logs/traces and metric-to-trace correlation are planned, not represented as completed capabilities here.
- **Database monitoring:** DCC uses MySQL for its own persistence; dedicated MySQL/Elasticsearch health dashboards are future work.
- **Backup and recovery:** Automated backup-freshness and restore-drill reporting are future work. Back up the DCC database and configuration independently.
- **TLS:** Keep certificate verification enabled. Trust your internal CA on the relevant backend/agent/collector hosts rather than bypassing verification.
- **Secrets:** Use a secret manager or protected service environment files in deployments. Never store integration tokens or agent credentials in Git, frontend code, screenshots, or logs.

## Roadmap

The next workstreams are expected to include:

1. Supply-chain security visibility: Trivy vulnerability results, Syft SBOMs, and Cosign image-signature verification.
2. OpenTelemetry ingestion for application logs and distributed traces, with correlation to metrics and alerts.
3. MySQL and Elasticsearch health/capacity monitoring.
4. OIDC/RBAC, MFA-aware administrative access, and a durable audit trail.
5. Network reachability probes, WireGuard status, and SNMP-based network-device monitoring.
6. Backup freshness, restore testing, and measured RPO/RTO reporting.

## Troubleshooting

### Backend reports `claims to not accept jdbcUrl, ${DCC_DB_URL}`

The database URL placeholder has not been resolved. Export all three database variables in the same terminal that starts Maven:

```bash
export DCC_DB_URL="jdbc:mysql://127.0.0.1:3306/dcc"
export DCC_DB_USERNAME="dcc_app"
read -s -p "DCC MySQL password: " DCC_DB_PASSWORD
echo
export DCC_DB_PASSWORD
mvn spring-boot:run
```

### Frontend cannot reach the API

Confirm that Spring Boot is listening on port `8080`, then check the Vite `/api` proxy configuration. Also inspect the browser Network panel for the failing endpoint and response status.

### GitLab, Argo CD, or Zot returns an integration error

Confirm the backend environment variables are present in the backend process, the URL/scheme/port are correct, DNS and firewall rules permit backend-to-service traffic, and the token has the required read-only permission. For internal TLS, add the issuing CA to the backend JVM trust store.

### Kubernetes resource metrics are missing

Check the `v1beta1.metrics.k8s.io` APIService, `kubectl top nodes`, and `kubectl top pods -A`. Then verify that the collector ServiceAccount can `get`/`list` nodes and pods in the `metrics.k8s.io` API group and inspect collector logs.

### Network rates appear as zero

The first sample establishes counter baselines. Wait for at least two samples and verify the agent is reporting increasing interface counters and non-zero `rxBytesPerSecond` / `txBytesPerSecond` values. Check the raw API response before assuming the chart is at fault.

## License

No license has been specified in this repository documentation yet. Add a `LICENSE` file before publishing the project for reuse. Without an explicit open-source license, standard copyright restrictions apply.

---

**Maintainer note:** Update this README whenever API paths, environment variables, deployment manifests, supported versions, or security controls change. Treat the source code and current deployment manifests as authoritative if this document becomes outdated.
