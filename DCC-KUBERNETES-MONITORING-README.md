# DCC Kubernetes Monitoring — Implementation Guide

This increment adds read-only Kubernetes cluster inventory and health snapshots to the existing DCC project. It is designed for separate Pune and MIG K3s clusters.

## 1. What is included

- Cluster enrollment with a one-time returned cluster credential. DCC stores only its SHA-256 hash.
- A small standalone Go collector deployed inside each Kubernetes cluster.
- Read-only access to `/version`, Nodes, Namespaces, Pods, Deployments, StatefulSets and DaemonSets.
- Node readiness, roles, kubelet/runtime versions, OS/kernel/architecture, CPU and memory capacity/allocatable values, and condition summaries.
- Workload desired/ready/available replicas and image references.
- Pod phase, readiness, restart count and waiting reason (including reasons such as `ImagePullBackOff` where reported by container status).
- Snapshot persistence in MySQL, 90-second cluster liveness, current cluster/node/workload/pod views and a seven-day snapshot retention cleanup.
- A dashboard section for cluster summary, node readiness, workload replicas and pods requiring attention.

## 2. Security model

The collector runs as a non-root container with a read-only root filesystem, dropped Linux capabilities, `RuntimeDefault` seccomp and a dedicated Kubernetes ServiceAccount.

Its ClusterRole is read-only and grants only:

- `get,list` on `nodes`, `namespaces`, `pods`;
- `get,list` on `deployments`, `statefulsets`, `daemonsets`;
- `get` on the non-resource URL `/version`.

It does **not** have permission to read Kubernetes Secrets, execute commands in pods, create resources, delete resources, or modify workloads. The DCC cluster credential is kept in a Kubernetes Secret and only its hash is stored in DCC's database.

DCC's cluster list/detail GET APIs are currently unauthenticated, consistent with the existing local PoC API posture. Keep the backend on a trusted private network; integrate OIDC/RBAC before exposing it to a wider network or users.

## 3. Files changed

- `backend/src/main/resources/db/migration/V7__create_kubernetes_monitoring.sql`
- `backend/src/main/java/com/dcc/kubernetes/**`
- `frontend/src/App.tsx`
- `frontend/src/App.css`
- `k8s-collector/**`

The existing V1–V6 migrations and existing host/disk/network/alert features are retained; this package only adds V7 and Kubernetes-specific code plus the current frontend update.

## 4. Configure DCC cluster enrollment

The backend requires a bootstrap token for cluster registration. Generate a private token file once on the DCC backend host:

```bash
umask 077
openssl rand -hex 32 > "$HOME/.dcc-k8s-enrollment-token"
chmod 600 "$HOME/.dcc-k8s-enrollment-token"
```

Stop the existing Spring Boot process with `Ctrl+C`. Start it again with the existing database environment variables **and** the new enrollment token in the same terminal:

```bash
cd ~/devops-command-center/backend

export DCC_DB_URL="jdbc:mysql://127.0.0.1:3306/dcc"
export DCC_DB_USERNAME="dcc_app"
read -s -p "Enter DCC MySQL password: " DCC_DB_PASSWORD
echo
export DCC_DB_PASSWORD
export DCC_K8S_ENROLLMENT_TOKEN="$(cat "$HOME/.dcc-k8s-enrollment-token")"

mvn spring-boot:run
```

Flyway should apply V7 automatically. Verify in MySQL:

```sql
USE dcc;
SELECT version, description, success
FROM flyway_schema_history
ORDER BY installed_rank DESC
LIMIT 3;

SHOW TABLES LIKE 'k8s_%';
```

Expected new tables: `k8s_clusters`, `k8s_cluster_snapshots`.

## 5. Build and publish the collector image to Zot

Build from the repository root:

```bash
cd ~/devops-command-center

docker build \
  -t zot-poc.mig.in:5000/dcc/dcc-k8s-collector:0.1.0 \
  ./k8s-collector
```

Authenticate to Zot if authentication is enabled, then push:

```bash
docker login zot-poc.mig.in:5000
docker push zot-poc.mig.in:5000/dcc/dcc-k8s-collector:0.1.0
```

The K3s/containerd nodes must trust the Zot TLS certificate and be authorized to pull this image. If Zot requires authentication, create an image-pull secret in `dcc-system` and add `imagePullSecrets` to the Deployment pod spec before applying it.

## 6. Register one cluster and create its Secret

The collector's `DCC_SERVER_URL` must be an address reachable **from pods inside the cluster**, not `localhost`. Use an internal DNS name/IP and HTTPS where possible. If DCC is only listening on `127.0.0.1` in WSL, other nodes/pods cannot reach it; bind/reverse-proxy it to an approved private interface and permit the required traffic.

In a shell that can reach the DCC API, set the DCC URL and load the bootstrap token:

```bash
export DCC_API_URL="https://REPLACE_WITH_DCC_API_HOST"
export DCC_K8S_ENROLLMENT_TOKEN="$(cat "$HOME/.dcc-k8s-enrollment-token")"
```

Register the Pune cluster (change the name/site to match the cluster):

```bash
REGISTRATION_JSON=$(curl -fsS -X POST "$DCC_API_URL/api/v1/kubernetes/clusters/register" \
  -H "Content-Type: application/json" \
  -H "X-DCC-Enrollment-Token: $DCC_K8S_ENROLLMENT_TOKEN" \
  -d '{"clusterName":"pune-k3s","site":"Pune"}')

CLUSTER_ID=$(printf '%s' "$REGISTRATION_JSON" | jq -r '.clusterId')
CLUSTER_TOKEN=$(printf '%s' "$REGISTRATION_JSON" | jq -r '.credential')
printf 'Registered cluster ID: %s\n' "$CLUSTER_ID"
```

The credential is returned only at registration time. Immediately create a Kubernetes Secret in the **Pune cluster**. Use your real kubectl context name in place of `pune`:

```bash
kubectl --context pune apply -f k8s-collector/deploy/01-rbac.yaml

kubectl --context pune -n dcc-system create secret generic dcc-k8s-collector-auth \
  --from-literal=cluster-id="$CLUSTER_ID" \
  --from-literal=cluster-token="$CLUSTER_TOKEN"

unset CLUSTER_TOKEN REGISTRATION_JSON
```

Do not register the same cluster repeatedly. Preserve the generated ID/credential in the Kubernetes Secret. If the Secret is lost and the credential cannot be recovered, rotate/re-enroll through a controlled credential-reset workflow; do not store plaintext credentials in Git.

For MIG, repeat the registration using a unique name/site (for example `mig-k3s` / `MIG`) and create the Secret in the MIG cluster context.

## 7. Configure the collector Deployment

Edit `k8s-collector/deploy/02-deployment.yaml`:

1. Replace `https://REPLACE_WITH_DCC_API_HOST` with the DCC API URL reachable from the cluster.
2. Confirm the image points to the Zot image you pushed.
3. If DCC uses an internal CA, mount the CA certificate into the collector and set `DCC_CA_FILE` to that path. Do not disable TLS verification.
4. If Zot requires authentication, add the image-pull secret to `spec.template.spec.imagePullSecrets`.

Apply it:

```bash
kubectl --context pune apply -f k8s-collector/deploy/02-deployment.yaml
kubectl --context pune -n dcc-system rollout status deployment/dcc-k8s-collector
kubectl --context pune -n dcc-system logs deployment/dcc-k8s-collector -f
```

For MIG, apply the same manifests with the MIG context after creating that cluster's credential Secret and changing nothing else except the DCC API address if required.

## 8. Validate least privilege

Run against the cluster where the collector is installed (replace context if needed):

```bash
kubectl --context pune auth can-i list nodes \
  --as=system:serviceaccount:dcc-system:dcc-k8s-collector
kubectl --context pune auth can-i list pods \
  --as=system:serviceaccount:dcc-system:dcc-k8s-collector
kubectl --context pune auth can-i get secrets \
  --as=system:serviceaccount:dcc-system:dcc-k8s-collector
```

Expected: `yes`, `yes`, `no` respectively. `kubectl auth can-i --as` requires the calling user to have impersonation permission; if it is denied at the impersonation layer, inspect the ClusterRole/Binding directly instead.

## 9. Validate DCC ingestion

Collector logs should periodically report a snapshot with node, namespace, pod and workload counts. From a shell that can reach DCC:

```bash
curl -fsS "$DCC_API_URL/api/v1/kubernetes/clusters" | jq .
```

Copy the returned `clusterId` and inspect details:

```bash
curl -fsS "$DCC_API_URL/api/v1/kubernetes/clusters/REPLACE_WITH_CLUSTER_ID" | jq .
```

Database verification:

```sql
USE dcc;

SELECT cluster_name, site, status, kubernetes_version,
       node_count, ready_node_count, namespace_count,
       pod_count, running_pod_count, pending_pod_count,
       failed_pod_count, unhealthy_workload_count, total_restarts,
       last_report_at
FROM k8s_clusters
ORDER BY site, cluster_name;

SELECT cluster_id, node_count, ready_node_count, pod_count,
       pending_pod_count, failed_pod_count, unhealthy_workload_count,
       collected_at
FROM k8s_cluster_snapshots
ORDER BY collected_at DESC
LIMIT 10;
```

The dashboard's Kubernetes Monitoring section refreshes cluster summaries every 15 seconds and selected-cluster detail every 30 seconds. A cluster is considered offline if it has not reported within 90 seconds.

## 10. Current scope and remaining Kubernetes work

This first increment provides cluster inventory and health snapshots. It does not yet collect:

- live node/pod CPU and memory usage from Metrics Server;
- API-server request latency or `/readyz` component details;
- embedded-etcd health, leader changes or proposal latency;
- Kubernetes-specific alert rules in the Alert Center;
- historical charts in the UI (snapshots are retained in MySQL for seven days);
- SNMP network-device telemetry or application traces.

These are explicit follow-up items. The collector does not attempt to read etcd data or use privileged node access. For API/etcd observability, integrate supported Prometheus metrics/exporters or Coroot/OpenTelemetry in a later increment with separately scoped access.

## 11. Rollback

To stop collection in one cluster:

```bash
kubectl --context pune -n dcc-system delete deployment dcc-k8s-collector
```

To remove only the collector RBAC (after deleting the Deployment):

```bash
kubectl --context pune delete clusterrolebinding dcc-k8s-collector-readonly
kubectl --context pune delete clusterrole dcc-k8s-collector-readonly
kubectl --context pune -n dcc-system delete serviceaccount dcc-k8s-collector
kubectl --context pune -n dcc-system delete secret dcc-k8s-collector-auth
```

Do not drop the DCC V7 tables as a normal rollback; they contain registered cluster identities and snapshots. Keep the migration history intact.
