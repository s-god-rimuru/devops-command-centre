package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	serviceAccountDir = "/var/run/secrets/kubernetes.io/serviceaccount"
	maxResponseBytes  = 32 << 20
)

type Config struct {
	DCCServerURL string
	ClusterID    string
	ClusterToken string
	PollInterval time.Duration
	KubeAPIURL   string
}

type Client struct {
	cfg           Config
	kubeHTTP      *http.Client
	dccHTTP       *http.Client
	kubeTokenPath string
}

type Snapshot struct {
	KubernetesVersion        string               `json:"kubernetesVersion"`
	NamespaceCount           int                  `json:"namespaceCount"`
	Nodes                    []NodeSnapshot       `json:"nodes"`
	Workloads                []Workload           `json:"workloads"`
	Pods                     []PodSnapshot        `json:"pods"`
	ResourceMetricsAvailable bool                 `json:"resourceMetricsAvailable"`
	ResourceMetricsError     string               `json:"resourceMetricsError,omitempty"`
	NodeMetrics              []NodeResourceMetric `json:"nodeMetrics"`
	PodMetrics               []PodResourceMetric  `json:"podMetrics"`
}

type NodeResourceMetric struct {
	Name                     string  `json:"name"`
	CPUUsageMillicores       int64   `json:"cpuUsageMillicores"`
	MemoryUsageBytes         int64   `json:"memoryUsageBytes"`
	CPUUtilizationPercent    float64 `json:"cpuUtilizationPercent"`
	MemoryUtilizationPercent float64 `json:"memoryUtilizationPercent"`
}

type PodResourceMetric struct {
	Namespace          string `json:"namespace"`
	Name               string `json:"name"`
	NodeName           string `json:"nodeName"`
	CPUUsageMillicores int64  `json:"cpuUsageMillicores"`
	MemoryUsageBytes   int64  `json:"memoryUsageBytes"`
}

type NodeMetricsObject struct {
	Metadata ObjectMeta        `json:"metadata"`
	Usage    map[string]string `json:"usage"`
}

type PodMetricsObject struct {
	Metadata   ObjectMeta `json:"metadata"`
	Containers []struct {
		Usage map[string]string `json:"usage"`
	} `json:"containers"`
}

type NodeSnapshot struct {
	Name                     string `json:"name"`
	Ready                    bool   `json:"ready"`
	Roles                    string `json:"roles"`
	KubeletVersion           string `json:"kubeletVersion"`
	OSImage                  string `json:"osImage"`
	KernelVersion            string `json:"kernelVersion"`
	Architecture             string `json:"architecture"`
	ContainerRuntimeVersion  string `json:"containerRuntimeVersion"`
	CapacityCPUMillicores    int64  `json:"capacityCpuMillicores"`
	CapacityMemoryBytes      int64  `json:"capacityMemoryBytes"`
	AllocatableCPUMillicores int64  `json:"allocatableCpuMillicores"`
	AllocatableMemoryBytes   int64  `json:"allocatableMemoryBytes"`
	Conditions               string `json:"conditions"`
}

type Workload struct {
	Namespace         string `json:"namespace"`
	Name              string `json:"name"`
	Kind              string `json:"kind"`
	DesiredReplicas   int    `json:"desiredReplicas"`
	ReadyReplicas     int    `json:"readyReplicas"`
	AvailableReplicas int    `json:"availableReplicas"`
	Images            string `json:"images"`
}

type PodSnapshot struct {
	Namespace       string `json:"namespace"`
	Name            string `json:"name"`
	NodeName        string `json:"nodeName"`
	Phase           string `json:"phase"`
	ReadyContainers int    `json:"readyContainers"`
	TotalContainers int    `json:"totalContainers"`
	RestartCount    int    `json:"restartCount"`
	Reason          string `json:"reason"`
	CreatedAt       string `json:"createdAt"`
}

type ObjectMeta struct {
	Name              string            `json:"name"`
	Namespace         string            `json:"namespace"`
	UID               string            `json:"uid"`
	Labels            map[string]string `json:"labels"`
	CreationTimestamp string            `json:"creationTimestamp"`
}

type ListMeta struct {
	Items []json.RawMessage `json:"items"`
}

type NodeObject struct {
	Metadata ObjectMeta `json:"metadata"`
	Status   struct {
		NodeInfo struct {
			KubeletVersion          string `json:"kubeletVersion"`
			OSImage                 string `json:"osImage"`
			KernelVersion           string `json:"kernelVersion"`
			Architecture            string `json:"architecture"`
			ContainerRuntimeVersion string `json:"containerRuntimeVersion"`
		} `json:"nodeInfo"`
		Capacity    map[string]string `json:"capacity"`
		Allocatable map[string]string `json:"allocatable"`
		Conditions  []struct {
			Type    string `json:"type"`
			Status  string `json:"status"`
			Reason  string `json:"reason"`
			Message string `json:"message"`
		} `json:"conditions"`
	} `json:"status"`
}

type PodObject struct {
	Metadata ObjectMeta `json:"metadata"`
	Spec     struct {
		NodeName   string `json:"nodeName"`
		Containers []struct {
			Image string `json:"image"`
		} `json:"containers"`
	} `json:"spec"`
	Status struct {
		Phase             string `json:"phase"`
		Reason            string `json:"reason"`
		ContainerStatuses []struct {
			Ready        bool `json:"ready"`
			RestartCount int  `json:"restartCount"`
			State        struct {
				Waiting struct {
					Reason string `json:"reason"`
				} `json:"waiting"`
			} `json:"state"`
		} `json:"containerStatuses"`
	} `json:"status"`
}

type NamespaceObject struct {
	Metadata ObjectMeta `json:"metadata"`
}

type ReplicaWorkload struct {
	Metadata ObjectMeta `json:"metadata"`
	Spec     struct {
		Replicas *int `json:"replicas"`
		Template struct {
			Spec struct {
				Containers []struct {
					Image string `json:"image"`
				} `json:"containers"`
			} `json:"spec"`
		} `json:"template"`
	} `json:"spec"`
	Status struct {
		ReadyReplicas     int `json:"readyReplicas"`
		AvailableReplicas int `json:"availableReplicas"`
	} `json:"status"`
}

type DaemonSetObject struct {
	Metadata ObjectMeta `json:"metadata"`
	Spec     struct {
		Template struct {
			Spec struct {
				Containers []struct {
					Image string `json:"image"`
				} `json:"containers"`
			} `json:"spec"`
		} `json:"template"`
	} `json:"spec"`
	Status struct {
		DesiredNumberScheduled int `json:"desiredNumberScheduled"`
		NumberReady            int `json:"numberReady"`
		NumberAvailable        int `json:"numberAvailable"`
	} `json:"status"`
}

func main() {
	cfg, err := loadConfig()
	if err != nil {
		log.Fatal(err)
	}
	client, err := newClient(cfg)
	if err != nil {
		log.Fatal(err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ready"))
	})
	healthServer := &http.Server{Addr: ":8081", Handler: mux, ReadHeaderTimeout: 3 * time.Second}
	go func() {
		if err := healthServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Printf("health server: %v", err)
		}
	}()
	defer func() { _ = healthServer.Shutdown(context.Background()) }()

	log.Printf("DCC Kubernetes collector started for cluster %s; polling every %s", cfg.ClusterID, cfg.PollInterval)
	collectAndSend(client)
	ticker := time.NewTicker(cfg.PollInterval)
	defer ticker.Stop()
	for range ticker.C {
		collectAndSend(client)
	}
}

func loadConfig() (Config, error) {
	cfg := Config{
		DCCServerURL: strings.TrimRight(strings.TrimSpace(os.Getenv("DCC_SERVER_URL")), "/"),
		ClusterID:    strings.TrimSpace(os.Getenv("DCC_CLUSTER_ID")),
		ClusterToken: strings.TrimSpace(os.Getenv("DCC_CLUSTER_TOKEN")),
		PollInterval: 30 * time.Second,
	}
	if cfg.DCCServerURL == "" || cfg.ClusterID == "" || cfg.ClusterToken == "" {
		return cfg, errors.New("DCC_SERVER_URL, DCC_CLUSTER_ID and DCC_CLUSTER_TOKEN are required")
	}
	if raw := strings.TrimSpace(os.Getenv("DCC_POLL_INTERVAL")); raw != "" {
		d, err := time.ParseDuration(raw)
		if err != nil || d < 10*time.Second {
			return cfg, fmt.Errorf("DCC_POLL_INTERVAL must be at least 10s: %q", raw)
		}
		cfg.PollInterval = d
	}
	host, port := os.Getenv("KUBERNETES_SERVICE_HOST"), os.Getenv("KUBERNETES_SERVICE_PORT_HTTPS")
	if port == "" {
		port = os.Getenv("KUBERNETES_SERVICE_PORT")
	}
	if port == "" {
		port = "443"
	}
	if host == "" {
		return cfg, errors.New("KUBERNETES_SERVICE_HOST is missing; run the collector inside a Kubernetes cluster")
	}
	cfg.KubeAPIURL = "https://" + net.JoinHostPort(host, port)
	return cfg, nil
}

func newClient(cfg Config) (*Client, error) {
	tokenPath := serviceAccountDir + "/token"
	if _, err := os.ReadFile(tokenPath); err != nil {
		return nil, fmt.Errorf("read projected Kubernetes service-account token: %w", err)
	}
	caBytes, err := os.ReadFile(serviceAccountDir + "/ca.crt")
	if err != nil {
		return nil, fmt.Errorf("read Kubernetes service-account CA: %w", err)
	}
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(caBytes) {
		return nil, errors.New("Kubernetes CA bundle contains no certificates")
	}
	kubeTransport := &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool, MinVersion: tls.VersionTLS12}, Proxy: http.ProxyFromEnvironment}
	kubeHTTP := &http.Client{Transport: kubeTransport, Timeout: 25 * time.Second}

	dccTLS := &tls.Config{MinVersion: tls.VersionTLS12}
	if caPath := strings.TrimSpace(os.Getenv("DCC_CA_FILE")); caPath != "" {
		b, err := os.ReadFile(caPath)
		if err != nil {
			return nil, fmt.Errorf("read DCC_CA_FILE: %w", err)
		}
		roots, err := x509.SystemCertPool()
		if err != nil || roots == nil {
			roots = x509.NewCertPool()
		}
		if !roots.AppendCertsFromPEM(b) {
			return nil, errors.New("DCC_CA_FILE contains no certificates")
		}
		dccTLS.RootCAs = roots
	}
	dccHTTP := &http.Client{Transport: &http.Transport{TLSClientConfig: dccTLS, Proxy: http.ProxyFromEnvironment}, Timeout: 30 * time.Second}
	return &Client{cfg: cfg, kubeHTTP: kubeHTTP, dccHTTP: dccHTTP, kubeTokenPath: tokenPath}, nil
}

func collectAndSend(c *Client) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	snapshot, err := c.collect(ctx)
	if err != nil {
		log.Printf("collect snapshot failed: %v", err)
		return
	}
	if err := c.send(ctx, snapshot); err != nil {
		log.Printf("send snapshot failed: %v", err)
		return
	}
	readyNodes := 0
	for _, n := range snapshot.Nodes {
		if n.Ready {
			readyNodes++
		}
	}
	log.Printf("snapshot sent: nodes=%d/%d namespaces=%d pods=%d running=%d pending=%d failed=%d workloads=%d resourceMetrics=%t nodeMetrics=%d podMetrics=%d",
		readyNodes, len(snapshot.Nodes), snapshot.NamespaceCount, len(snapshot.Pods), countPhase(snapshot.Pods, "Running"), countPhase(snapshot.Pods, "Pending"), countPhase(snapshot.Pods, "Failed"), len(snapshot.Workloads), snapshot.ResourceMetricsAvailable, len(snapshot.NodeMetrics), len(snapshot.PodMetrics))
	if snapshot.ResourceMetricsError != "" {
		log.Printf("Kubernetes resource metrics unavailable: %s", snapshot.ResourceMetricsError)
	}
}

func (c *Client) collect(ctx context.Context) (Snapshot, error) {
	var version struct {
		GitVersion string `json:"gitVersion"`
	}
	if err := c.kubeGet(ctx, "/version", &version); err != nil {
		return Snapshot{}, fmt.Errorf("read Kubernetes version: %w", err)
	}

	var namespaces struct {
		Items []NamespaceObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/api/v1/namespaces", &namespaces); err != nil {
		return Snapshot{}, fmt.Errorf("list namespaces: %w", err)
	}

	var nodeList struct {
		Items []NodeObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/api/v1/nodes", &nodeList); err != nil {
		return Snapshot{}, fmt.Errorf("list nodes: %w", err)
	}
	nodes := make([]NodeSnapshot, 0, len(nodeList.Items))
	for _, n := range nodeList.Items {
		roles := make([]string, 0, 3)
		for key := range n.Metadata.Labels {
			const prefix = "node-role.kubernetes.io/"
			if strings.HasPrefix(key, prefix) {
				role := strings.TrimPrefix(key, prefix)
				if role == "" {
					role = "worker"
				}
				roles = append(roles, role)
			}
		}
		if len(roles) == 0 {
			roles = append(roles, "worker")
		}
		sort.Strings(roles)
		conditions := make([]string, 0, len(n.Status.Conditions))
		ready := false
		for _, condition := range n.Status.Conditions {
			conditions = append(conditions, condition.Type+"="+condition.Status)
			if condition.Type == "Ready" && condition.Status == "True" {
				ready = true
			}
		}
		nodes = append(nodes, NodeSnapshot{Name: n.Metadata.Name, Ready: ready, Roles: strings.Join(roles, ","), KubeletVersion: n.Status.NodeInfo.KubeletVersion, OSImage: n.Status.NodeInfo.OSImage, KernelVersion: n.Status.NodeInfo.KernelVersion, Architecture: n.Status.NodeInfo.Architecture, ContainerRuntimeVersion: n.Status.NodeInfo.ContainerRuntimeVersion, CapacityCPUMillicores: parseCPU(n.Status.Capacity["cpu"]), CapacityMemoryBytes: parseQuantityBytes(n.Status.Capacity["memory"]), AllocatableCPUMillicores: parseCPU(n.Status.Allocatable["cpu"]), AllocatableMemoryBytes: parseQuantityBytes(n.Status.Allocatable["memory"]), Conditions: strings.Join(conditions, "; ")})
	}

	workloads := make([]Workload, 0)
	for _, item := range []struct{ path, kind string }{{"/apis/apps/v1/deployments", "Deployment"}, {"/apis/apps/v1/statefulsets", "StatefulSet"}} {
		var list struct {
			Items []ReplicaWorkload `json:"items"`
		}
		if err := c.kubeGet(ctx, item.path, &list); err != nil {
			return Snapshot{}, fmt.Errorf("list %s: %w", item.kind, err)
		}
		for _, w := range list.Items {
			desired := 1
			if w.Spec.Replicas != nil {
				desired = *w.Spec.Replicas
			}
			workloads = append(workloads, Workload{Namespace: w.Metadata.Namespace, Name: w.Metadata.Name, Kind: item.kind, DesiredReplicas: desired, ReadyReplicas: w.Status.ReadyReplicas, AvailableReplicas: w.Status.AvailableReplicas, Images: templateImages(w.Spec.Template.Spec.Containers)})
		}
	}
	var daemonSets struct {
		Items []DaemonSetObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/apis/apps/v1/daemonsets", &daemonSets); err != nil {
		return Snapshot{}, fmt.Errorf("list DaemonSets: %w", err)
	}
	for _, w := range daemonSets.Items {
		workloads = append(workloads, Workload{Namespace: w.Metadata.Namespace, Name: w.Metadata.Name, Kind: "DaemonSet", DesiredReplicas: w.Status.DesiredNumberScheduled, ReadyReplicas: w.Status.NumberReady, AvailableReplicas: w.Status.NumberAvailable, Images: templateImages(w.Spec.Template.Spec.Containers)})
	}

	var podList struct {
		Items []PodObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/api/v1/pods", &podList); err != nil {
		return Snapshot{}, fmt.Errorf("list pods: %w", err)
	}
	pods := make([]PodSnapshot, 0, len(podList.Items))
	for _, p := range podList.Items {
		ready, restarts := 0, 0
		reason := p.Status.Reason
		for _, cs := range p.Status.ContainerStatuses {
			if cs.Ready {
				ready++
			}
			restarts += cs.RestartCount
			if reason == "" && cs.State.Waiting.Reason != "" {
				reason = cs.State.Waiting.Reason
			}
		}
		pods = append(pods, PodSnapshot{Namespace: p.Metadata.Namespace, Name: p.Metadata.Name, NodeName: p.Spec.NodeName, Phase: p.Status.Phase, ReadyContainers: ready, TotalContainers: len(p.Spec.Containers), RestartCount: restarts, Reason: reason, CreatedAt: p.Metadata.CreationTimestamp})
	}
	nodeResourceMetrics, podResourceMetrics, metricsAvailable, metricsErr := c.collectResourceMetrics(ctx, nodes)
	return Snapshot{
		KubernetesVersion:        version.GitVersion,
		NamespaceCount:           len(namespaces.Items),
		Nodes:                    nodes,
		Workloads:                workloads,
		Pods:                     pods,
		ResourceMetricsAvailable: metricsAvailable,
		ResourceMetricsError:     metricsErr,
		NodeMetrics:              nodeResourceMetrics,
		PodMetrics:               podResourceMetrics,
	}, nil
}

// collectResourceMetrics reads the aggregated metrics.k8s.io API. Metrics Server is
// optional for the inventory collector: missing metrics must not suppress a snapshot.
func (c *Client) collectResourceMetrics(ctx context.Context, nodes []NodeSnapshot) ([]NodeResourceMetric, []PodResourceMetric, bool, string) {
	var nodeList struct {
		Items []NodeMetricsObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/apis/metrics.k8s.io/v1beta1/nodes", &nodeList); err != nil {
		return []NodeResourceMetric{}, []PodResourceMetric{}, false, truncate(err.Error(), 450)
	}

	nodeByName := make(map[string]NodeSnapshot, len(nodes))
	for _, node := range nodes {
		nodeByName[node.Name] = node
	}
	nodeMetrics := make([]NodeResourceMetric, 0, len(nodeList.Items))
	for _, item := range nodeList.Items {
		cpu := parseCPU(item.Usage["cpu"])
		memory := parseQuantityBytes(item.Usage["memory"])
		capacity := nodeByName[item.Metadata.Name]
		cpuPct, memoryPct := float64(0), float64(0)
		if capacity.AllocatableCPUMillicores > 0 {
			cpuPct = float64(cpu) / float64(capacity.AllocatableCPUMillicores) * 100
		}
		if capacity.AllocatableMemoryBytes > 0 {
			memoryPct = float64(memory) / float64(capacity.AllocatableMemoryBytes) * 100
		}
		nodeMetrics = append(nodeMetrics, NodeResourceMetric{Name: item.Metadata.Name, CPUUsageMillicores: cpu, MemoryUsageBytes: memory, CPUUtilizationPercent: roundPercent(cpuPct), MemoryUtilizationPercent: roundPercent(memoryPct)})
	}

	var podList struct {
		Items []PodMetricsObject `json:"items"`
	}
	if err := c.kubeGet(ctx, "/apis/metrics.k8s.io/v1beta1/pods", &podList); err != nil {
		return nodeMetrics, []PodResourceMetric{}, false, truncate(err.Error(), 450)
	}
	podMetrics := make([]PodResourceMetric, 0, len(podList.Items))
	for _, item := range podList.Items {
		var cpu, memory int64
		for _, container := range item.Containers {
			cpu += parseCPU(container.Usage["cpu"])
			memory += parseQuantityBytes(container.Usage["memory"])
		}
		// Node assignment is not included in PodMetrics; it is joined from the pod
		// inventory in the same snapshot by the backend/UI when needed.
		podMetrics = append(podMetrics, PodResourceMetric{Namespace: item.Metadata.Namespace, Name: item.Metadata.Name, CPUUsageMillicores: cpu, MemoryUsageBytes: memory})
	}
	return nodeMetrics, podMetrics, true, ""
}

func roundPercent(value float64) float64 { return math.Round(value*100) / 100 }

func (c *Client) kubeGet(ctx context.Context, path string, target any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.cfg.KubeAPIURL+path, nil)
	if err != nil {
		return err
	}
	token, err := os.ReadFile(c.kubeTokenPath)
	if err != nil {
		return fmt.Errorf("read refreshed Kubernetes service-account token: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(string(token)))
	req.Header.Set("Accept", "application/json")
	resp, err := c.kubeHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxResponseBytes))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("Kubernetes API %s returned %s: %s", path, resp.Status, truncate(string(body), 500))
	}
	if err := json.Unmarshal(body, target); err != nil {
		return fmt.Errorf("decode Kubernetes API %s: %w", path, err)
	}
	return nil
}

func (c *Client) send(ctx context.Context, snapshot Snapshot) error {
	body, err := json.Marshal(snapshot)
	if err != nil {
		return err
	}
	url := c.cfg.DCCServerURL + "/api/v1/kubernetes/clusters/" + c.cfg.ClusterID + "/snapshots"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.cfg.ClusterToken)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.dccHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	responseBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("DCC API returned %s: %s", resp.Status, truncate(string(responseBody), 500))
	}
	return nil
}

func parseCPU(raw string) int64 {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0
	}
	if strings.HasSuffix(raw, "m") {
		v, _ := strconv.ParseFloat(strings.TrimSuffix(raw, "m"), 64)
		return int64(math.Round(v))
	}
	if strings.HasSuffix(raw, "u") {
		v, _ := strconv.ParseFloat(strings.TrimSuffix(raw, "u"), 64)
		return int64(math.Round(v / 1000))
	}
	if strings.HasSuffix(raw, "n") {
		v, _ := strconv.ParseFloat(strings.TrimSuffix(raw, "n"), 64)
		return int64(math.Round(v / 1_000_000))
	}
	v, _ := strconv.ParseFloat(raw, 64)
	return int64(math.Round(v * 1000))
}

func parseQuantityBytes(raw string) int64 {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0
	}
	units := map[string]float64{"Ki": 1024, "Mi": 1024 * 1024, "Gi": 1024 * 1024 * 1024, "Ti": math.Pow(1024, 4), "Pi": math.Pow(1024, 5), "Ei": math.Pow(1024, 6), "K": 1e3, "M": 1e6, "G": 1e9, "T": 1e12, "P": 1e15, "E": 1e18}
	for suffix, multiplier := range units {
		if strings.HasSuffix(raw, suffix) {
			number, _ := strconv.ParseFloat(strings.TrimSuffix(raw, suffix), 64)
			return int64(math.Round(number * multiplier))
		}
	}
	v, _ := strconv.ParseFloat(raw, 64)
	return int64(math.Round(v))
}

func templateImages(containers []struct {
	Image string `json:"image"`
}) string {
	images := make([]string, 0, len(containers))
	for _, c := range containers {
		images = append(images, c.Image)
	}
	return strings.Join(images, ",")
}
func countPhase(pods []PodSnapshot, phase string) int {
	count := 0
	for _, p := range pods {
		if strings.EqualFold(p.Phase, phase) {
			count++
		}
	}
	return count
}
func truncate(value string, max int) string {
	if len(value) <= max {
		return value
	}
	return value[:max] + "…"
}
