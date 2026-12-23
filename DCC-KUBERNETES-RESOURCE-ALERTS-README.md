# DCC Kubernetes Resource Metrics and Alerting — Incremental Update

This update extends the existing DCC Kubernetes Monitoring module (Flyway V7) with:

- Node and pod resource usage from the Kubernetes `metrics.k8s.io/v1beta1` API.
- CPU and memory utilization per node, calculated against node allocatable capacity.
- Pod CPU and memory usage aggregated across the pod's containers.
- Seven-day resource-metric history for node CPU/memory charts; pod usage samples are retained for 24 hours.
- Kubernetes-specific alert rules and event lifecycle: `FIRING`, `ACKNOWLEDGED`, `RESOLVED`.
- Collector-offline detection when no report arrives for more than 90 seconds.
- Dedicated Kubernetes Alert Center section and configurable rule thresholds in the DCC UI.

The collector stays read-only. The only additional Kubernetes API permission is `get`/`list` for `nodes` and `pods` in API group `metrics.k8s.io`. It does not read Secrets or modify workloads.

## 1. Back up the working project

From the repository root:

```bash
cd ~/devops-command-center
git status --short
# Commit or back up your working changes before extracting the update.
```

Extract `dcc-kubernetes-resource-alerts-update.tar.gz` from the repository root:

```bash
tar -xzf dcc-kubernetes-resource-alerts-update.tar.gz
```

The archive contains only changed/new files and preserves your current agent, network, disk, host Alert Center and Kubernetes inventory implementation.

## 2. Backend and Flyway V8

Use the same database environment variables as your current backend. The cluster enrollment token is only needed for new cluster registrations; existing registered Pune/MIG collectors continue using their existing cluster credentials.

```bash
cd ~/devops-command-center/backend

export DCC_DB_URL="jdbc:mysql://127.0.0.1:3306/dcc"
export DCC_DB_USERNAME="dcc_app"
read -s -p "Enter DCC MySQL password: " DCC_DB_PASSWORD
echo
export DCC_DB_PASSWORD

mvn clean test
mvn spring-boot:run
```

Flyway automatically applies V8:

- `k8s_resource_metrics`
- `k8s_alert_rules`
- `k8s_alert_events`
- resource-metric detail fields on `k8s_cluster_snapshots`

Verify in MySQL:

```sql
USE dcc;

SELECT version, description, success
FROM flyway_schema_history
ORDER BY installed_rank DESC
LIMIT 5;

SHOW TABLES LIKE 'k8s_%';

SELECT rule_key, warning_threshold, critical_threshold, enabled
FROM k8s_alert_rules
ORDER BY id;
```

## 3. Check the Kubernetes Metrics API on BOTH clusters

Metrics collection requires the aggregated Metrics API, normally provided by Metrics Server. Check the Pune and MIG contexts separately:

```bash
kubectl --context <PUNE_CONTEXT> get apiservice v1beta1.metrics.k8s.io
kubectl --context <PUNE_CONTEXT> top nodes
kubectl --context <PUNE_CONTEXT> top pods -A

kubectl --context <MIG_CONTEXT> get apiservice v1beta1.metrics.k8s.io
kubectl --context <MIG_CONTEXT> top nodes
kubectl --context <MIG_CONTEXT> top pods -A
```

The APIService should report `Available=True`, and `kubectl top` should return node/pod usage. If not, resolve Metrics Server availability first. DCC deliberately continues sending inventory snapshots when Metrics API is unavailable; resource charts show an explanatory warning rather than fabricated zero usage.

## 4. Apply read-only RBAC to both clusters

The collector ClusterRole now has one additional rule for `metrics.k8s.io`:

```yaml
apiGroups: ["metrics.k8s.io"]
resources: ["nodes", "pods"]
verbs: ["get", "list"]
```

Apply the updated RBAC manifest to each cluster:

```bash
kubectl --context <PUNE_CONTEXT> apply -f k8s-collector/deploy/01-rbac.yaml
kubectl --context <MIG_CONTEXT> apply -f k8s-collector/deploy/01-rbac.yaml
```

Verify authorization:

```bash
kubectl --context <PUNE_CONTEXT> auth can-i list nodes.metrics.k8s.io \
  --as=system:serviceaccount:dcc-system:dcc-k8s-collector
kubectl --context <PUNE_CONTEXT> auth can-i list pods.metrics.k8s.io \
  --as=system:serviceaccount:dcc-system:dcc-k8s-collector
```

Both should return `yes`. Repeat with the MIG context.

## 5. Build and publish collector version 0.2.0

Build from the repository root:

```bash
docker build \
  -t zot-poc.mig.in:5000/dcc/dcc-k8s-collector:0.2.0 \
  ./k8s-collector

docker push zot-poc.mig.in:5000/dcc/dcc-k8s-collector:0.2.0
```

The updated Deployment manifest uses the `0.2.0` image tag. Ensure each K3s cluster trusts the Zot registry CA and can pull the image.

Before applying `02-deployment.yaml`, replace the placeholder `DCC_SERVER_URL` with an HTTPS URL reachable from inside BOTH clusters. Do not use `localhost`. Ensure the collector trusts the DCC API's issuing CA; do not disable TLS verification.

Apply the Deployment to each cluster, keeping the existing per-cluster `dcc-k8s-collector-auth` Secret in each cluster:

```bash
kubectl --context <PUNE_CONTEXT> apply -f k8s-collector/deploy/02-deployment.yaml
kubectl --context <PUNE_CONTEXT> -n dcc-system rollout status deployment/dcc-k8s-collector

kubectl --context <MIG_CONTEXT> apply -f k8s-collector/deploy/02-deployment.yaml
kubectl --context <MIG_CONTEXT> -n dcc-system rollout status deployment/dcc-k8s-collector
```

Inspect logs:

```bash
kubectl --context <PUNE_CONTEXT> -n dcc-system logs deployment/dcc-k8s-collector --tail=100
kubectl --context <MIG_CONTEXT> -n dcc-system logs deployment/dcc-k8s-collector --tail=100
```

A healthy collector log includes `resourceMetrics=true`, plus non-zero `nodeMetrics` and `podMetrics` counts. If it says Metrics API unavailable, check the APIService, `kubectl top`, and the `auth can-i` checks above.

## 6. Frontend

```bash
cd ~/devops-command-center/frontend
npm run build
npm run dev
```

The Kubernetes Monitoring section now shows:

- Node CPU and memory usage as a percentage of allocatable resources.
- Per-pod CPU and memory usage.
- Node CPU and memory history charts using the same history range selector as host metrics.
- Kubernetes-specific firing/acknowledged/resolved alerts.
- Editable warning/critical thresholds and rule enablement.

The history API accepts `hours=1`, `6`, `24`, or `168`.

## 7. Verify database ingestion

```sql
USE dcc;

SELECT resource_type, COUNT(*) AS samples,
       MAX(collected_at) AS latest_sample
FROM k8s_resource_metrics
GROUP BY resource_type;

SELECT cluster_id, resource_name,
       cpu_usage_millicores,
       memory_usage_bytes,
       cpu_utilization_percent,
       memory_utilization_percent,
       collected_at
FROM k8s_resource_metrics
WHERE resource_type='NODE'
ORDER BY collected_at DESC
LIMIT 20;

SELECT rule_key, resource, severity, status, summary, last_seen_at
FROM k8s_alert_events
ORDER BY last_seen_at DESC
LIMIT 30;
```

## 8. New DCC APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/kubernetes/clusters/{clusterId}/resource-metrics?hours=1` | Node resource history |
| GET | `/api/v1/kubernetes/alerts?clusterId={id}&status=ACTIVE` | Cluster alert events |
| GET | `/api/v1/kubernetes/alert-rules` | Kubernetes alert rules |
| PUT | `/api/v1/kubernetes/alert-rules/{id}` | Update warning/critical thresholds and enabled flag |
| POST | `/api/v1/kubernetes/alerts/{id}/acknowledge` | Acknowledge a firing alert |

## 9. Default Kubernetes alert rules

| Rule | Warning | Critical | Meaning |
|---|---:|---:|---|
| `k8s_nodes_not_ready` | 1 | 2 | Number of nodes not Ready |
| `k8s_pods_pending` | 1 | 5 | Number of Pending pods |
| `k8s_pods_failed` | 1 | 3 | Number of Failed pods |
| `k8s_image_pull_failures` | 1 | 3 | Pods with `ImagePullBackOff` or `ErrImagePull` |
| `k8s_workloads_unavailable` | 1 | 3 | Number of workloads below desired ready replicas |
| `k8s_pods_restarting` | 1 | 3 | Number of pods with at least five container restarts |
| `k8s_node_cpu_high` | 80% | 90% | Per-node CPU usage / allocatable CPU |
| `k8s_node_memory_high` | 85% | 95% | Per-node memory usage / allocatable memory |
| `k8s_resource_metrics_unavailable` | 1 | 1 | Disabled by default; enable after Metrics Server is available |
| `k8s_cluster_offline` | 1 | 1 | No collector report for more than 90 seconds; critical |

For count rules, the observed value is the number of affected resources. Threshold comparison is inclusive (`observed >= threshold`). Alerts are deduplicated by cluster, rule and resource. Conditions that recover are marked `RESOLVED`; acknowledgement is retained while the condition continues.

## 10. Security note

The collector remains read-only and does not receive Secret read permissions. The Kubernetes alert list, rule update and acknowledgement APIs follow the current PoC's private-network access model and are not yet protected by OIDC/RBAC. Keep the DCC API on the trusted network until the identity and authorization module is implemented.

## Validation boundary

Go collector tests and build, Kubernetes RBAC YAML parsing, and frontend TSX syntax transpilation were verified while preparing this update. Run `mvn clean test`, `npm run build`, and the live Metrics API/collector checks in your environment; a successful source-level check is not a substitute for a live Pune and MIG rollout.
