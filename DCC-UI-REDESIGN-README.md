# DCC Frontend UI Redesign

This is a frontend-only update for the existing DevOps Command Center (DCC). It reorganizes the current single-page dashboard into a multi-section workspace while preserving the existing API calls, monitoring panels, charts, integrations, and supply-chain security components.

## What changed

- Replaced the static sidebar with grouped, clickable navigation.
- Split the dashboard into seven sections:
  - **Overview** — high-level agent status, heartbeat health, and quick access.
  - **Agents** — host inventory and selected-agent details.
  - **Infrastructure** — CPU, memory, disk, and network metrics/history.
  - **Alert Center** — host alerts and rule configuration.
  - **Kubernetes** — clusters, nodes, workloads, pods, resource metrics, and alerts.
  - **Delivery** — GitLab pipelines, Zot registry metadata, and Argo CD applications.
  - **Supply Chain Security** — Trivy summaries, Syft SBOM evidence, and Cosign verification.
- Added persistent light/dark mode. The preference is stored in browser local storage as `dcc-theme`.
- Added responsive mobile navigation, page-specific headings, a shared refresh action, and in-page quick links.
- Added hash-based navigation, so workspace pages can be bookmarked (for example `#/kubernetes`).
- Updated the HTML title and description metadata.
- No backend API, database schema, or npm dependency changes are included.

## Apply the update

Extract the update archive from the root of your existing repository:

```bash
cd ~/devops-command-center
tar -xzf ~/Downloads/dcc-frontend-ui-redesign-update.tar.gz
```

The archive contains only these replacements:

```text
frontend/index.html
frontend/src/App.tsx
frontend/src/App.css
frontend/src/index.css
```

It does not replace the backend, agent, Kubernetes collector, package manifest, lock file, or environment configuration.

## Build and run

Terminal 1 — backend (continue using your existing database environment variables):

```bash
cd ~/devops-command-center/backend
mvn clean test
mvn spring-boot:run
```

Terminal 2 — frontend:

```bash
cd ~/devops-command-center/frontend
npm run build
npm run dev
```

Open the Vite URL printed by the development server. The frontend continues to use the existing `/api` proxy and backend endpoints.

## Navigation and theme behavior

Navigation is kept in the URL hash. The page keys are:

```text
#/overview
#/agents
#/infrastructure
#/alerts
#/kubernetes
#/delivery
#/security
```

The selected color theme persists on the same browser profile. Clear the `dcc-theme` local-storage key to return to the default dark theme.

## Validation performed for this update

- TypeScript/TSX transpilation syntax check: passed.
- CSS brace-balance check: passed.
- All seven workspace page containers verified in the updated source.
- Full `npm run build` was not completed in the packaging environment because the npm cache did not contain all project dependencies (`zrender` was unavailable in offline mode). Run the build in the existing development environment before merging.

## Scope note

This update changes presentation and navigation only. It does not add authentication, authorization, API routes, telemetry, or backend behavior. Existing dashboard access controls and deployment/network restrictions remain unchanged.
