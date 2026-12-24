import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import axios from 'axios'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import { useAuth } from './auth-context'
import {
  Activity,
  Cpu,
  HardDrive,
  Server,
  RefreshCw,
  Search,
  Wifi,
  WifiOff,
  Clock,
  Monitor,
  Network,
  Boxes,
  MemoryStick,
  Bell,
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Package,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  FileCode2,
  LayoutDashboard,
  Gauge,
  Sun,
  Moon,
} from 'lucide-react'
import './App.css'

interface Agent {
  agentId: string
  hostname: string
  platform: string
  osVersion: string
  agentVersion: string
  architecture: string
  ipAddress: string
  cpuCores: number | null
  memoryBytes: number | null
  status: 'ONLINE' | 'OFFLINE'
  lastHeartbeatAt: string | null
  inventoryUpdatedAt: string | null
  registeredAt: string | null
}

interface AgentMetric {
  id: number
  agentId: string
  cpuUsagePercent: number
  memoryUsedBytes: number
  memoryTotalBytes: number
  memoryUsagePercent: number
  collectedAt: string
}

interface AgentDiskMetric {
  id: number
  agentId: string
  mountPoint: string
  filesystem: string
  totalBytes: number
  usedBytes: number
  availableBytes: number
  usagePercent: number
  collectedAt: string
}

interface AgentNetworkMetric {
  id: number
  agentId: string
  interfaceName: string
  interfaceIndex: number
  macAddress: string | null
  ipAddresses: string | null
  operState: 'up' | 'down' | 'unknown'
  rxBytes: number
  txBytes: number
  rxPackets: number
  txPackets: number
  rxErrors: number
  txErrors: number
  rxDropped: number
  txDropped: number
  rxBytesPerSecond: number
  txBytesPerSecond: number
  rxPacketsPerSecond: number
  txPacketsPerSecond: number
  collectedAt: string
}


interface AlertEvent {
  id: number
  ruleKey: string
  agentId: string
  hostname: string
  resource: string
  severity: 'WARNING' | 'CRITICAL'
  status: 'FIRING' | 'ACKNOWLEDGED' | 'RESOLVED'
  summary: string
  observedValue: number | null
  thresholdValue: number | null
  firstSeenAt: string
  lastSeenAt: string
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  resolvedAt: string | null
}

interface AlertRule {
  id: number
  ruleKey: string
  displayName: string
  metricKey: string
  warningThreshold: number
  criticalThreshold: number
  enabled: boolean
}

interface KubernetesClusterSummary {
  clusterId: string
  clusterName: string
  site: string
  status: 'ONLINE' | 'OFFLINE' | 'UNKNOWN'
  kubernetesVersion: string | null
  nodeCount: number
  readyNodeCount: number
  namespaceCount: number
  podCount: number
  runningPodCount: number
  pendingPodCount: number
  failedPodCount: number
  unhealthyWorkloadCount: number
  totalRestarts: number
  lastReportAt: string | null
}

interface KubernetesNode {
  name: string
  ready: boolean
  roles: string
  kubeletVersion: string
  osImage: string
  kernelVersion: string
  architecture: string
  containerRuntimeVersion: string
  capacityCpuMillicores: number
  capacityMemoryBytes: number
  allocatableCpuMillicores: number
  allocatableMemoryBytes: number
  conditions: string
}

interface KubernetesWorkload {
  namespace: string
  name: string
  kind: string
  desiredReplicas: number
  readyReplicas: number
  availableReplicas: number
  images: string
}

interface KubernetesPod {
  namespace: string
  name: string
  nodeName: string
  phase: string
  readyContainers: number
  totalContainers: number
  restartCount: number
  reason: string
  createdAt: string
}

interface KubernetesNodeMetric {
  name: string
  cpuUsageMillicores: number
  memoryUsageBytes: number
  cpuUtilizationPercent: number
  memoryUtilizationPercent: number
}

interface KubernetesPodMetric {
  namespace: string
  name: string
  cpuUsageMillicores: number
  memoryUsageBytes: number
}

interface KubernetesResourceMetric {
  id: number
  resourceType: string
  namespace: string | null
  resourceName: string
  nodeName: string | null
  cpuUsageMillicores: number
  memoryUsageBytes: number
  cpuUtilizationPercent: number | null
  memoryUtilizationPercent: number | null
  collectedAt: string
}

interface KubernetesAlertEvent {
  id: number
  clusterId: string
  clusterName: string
  site: string
  ruleKey: string
  resource: string
  severity: 'WARNING' | 'CRITICAL'
  status: 'FIRING' | 'ACKNOWLEDGED' | 'RESOLVED'
  summary: string
  observedValue: number | null
  thresholdValue: number | null
  firstSeenAt: string
  lastSeenAt: string
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  resolvedAt: string | null
}

interface KubernetesAlertRule {
  id: number
  ruleKey: string
  displayName: string
  metricKey: string
  warningThreshold: number
  criticalThreshold: number
  enabled: boolean
}

interface KubernetesClusterDetail {
  summary: KubernetesClusterSummary
  nodes: KubernetesNode[]
  workloads: KubernetesWorkload[]
  pods: KubernetesPod[]
  resourceMetricsAvailable: boolean
  resourceMetricsError: string | null
  nodeMetrics: KubernetesNodeMetric[]
  podMetrics: KubernetesPodMetric[]
  collectedAt: string | null
}

interface IntegrationOverview {
  gitlabConfigured: boolean
  argocdConfigured: boolean
  zotConfigured: boolean
}

interface GitLabProject {
  id: number
  name: string
  pathWithNamespace: string | null
  webUrl: string | null
  defaultBranch: string | null
  lastActivityAt: string | null
}

interface GitLabPipeline {
  id: number
  status: string
  ref: string | null
  sha: string | null
  webUrl: string | null
  createdAt: string | null
  updatedAt: string | null
  duration: number | null
}

interface GitLabJob {
  id: number
  name: string
  stage: string | null
  status: string
  allowFailure: boolean
  startedAt: string | null
  finishedAt: string | null
  duration: number | null
  webUrl: string | null
}

interface ArgoApplication {
  name: string
  project: string | null
  repositoryUrl: string | null
  path: string | null
  targetRevision: string | null
  destinationServer: string | null
  namespace: string | null
  syncStatus: string | null
  healthStatus: string | null
  revision: string | null
  operationPhase: string | null
  finishedAt: string | null
}

interface ZotRepository { name: string }
interface ZotTag { name: string; digest: string | null; mediaType: string | null }

interface SupplyChainOverview {
  totalScans: number
  passedScans: number
  warningScans: number
  failedScans: number
  criticalVulnerabilities: number
  unverifiedSignatures: number
  latestScannedAt: string | null
}

interface SupplyChainReport {
  id: number
  projectPath: string
  projectUrl: string | null
  pipelineId: number
  pipelineUrl: string | null
  commitSha: string | null
  imageReference: string
  imageDigest: string
  scanStatus: 'PASS' | 'WARN' | 'FAIL'
  criticalCount: number
  highCount: number
  mediumCount: number
  lowCount: number
  unknownCount: number
  sbomFormat: string
  sbomDigest: string
  sbomComponentCount: number
  sbomArtifactName: string
  trivyArtifactName: string
  signatureVerified: boolean
  signatureVerificationMethod: string | null
  signerIdentity: string | null
  signatureIssuer: string | null
  scannedAt: string
  receivedAt: string | null
}

interface SupplyChainFinding {
  id: number
  vulnerabilityId: string
  packageName: string
  installedVersion: string | null
  fixedVersion: string | null
  severity: string
  title: string | null
  primaryUrl: string | null
}

interface SupplyChainReportDetail {
  report: SupplyChainReport
  findings: SupplyChainFinding[]
}

type Filter = 'ALL' | 'ONLINE' | 'OFFLINE'
type HistoryHours = 1 | 6 | 24 | 168

function formatMemory(bytes: number | null) {
  if (!bytes) return '—'
  return `${(bytes / (1024 ** 3)).toFixed(2)} GB`
}

function formatMemoryMB(bytes: number) {
  return `${(bytes / (1024 ** 2)).toFixed(0)} MB`
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 4) return `${(bytes / (1024 ** 4)).toFixed(2)} TB`
  if (bytes >= 1024 ** 3) return `${(bytes / (1024 ** 3)).toFixed(2)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / (1024 ** 2)).toFixed(0)} MB`
  return `${bytes.toFixed(0)} B`
}

function diskStatus(usagePercent: number) {
  if (usagePercent >= 90) return 'critical'
  if (usagePercent >= 80) return 'warning'
  return 'normal'
}

function formatNetworkRate(bytesPerSecond: number) {
  const bitsPerSecond = Math.max(0, bytesPerSecond) * 8
  if (bitsPerSecond >= 1_000_000_000) return `${(bitsPerSecond / 1_000_000_000).toFixed(2)} Gbps`
  if (bitsPerSecond >= 1_000_000) return `${(bitsPerSecond / 1_000_000).toFixed(2)} Mbps`
  if (bitsPerSecond >= 1_000) return `${(bitsPerSecond / 1_000).toFixed(2)} Kbps`
  return `${bitsPerSecond.toFixed(0)} bps`
}

function formatPacketRate(packetsPerSecond: number) {
  return `${Math.max(0, packetsPerSecond).toFixed(1)} pps`
}

function parseBackendDate(value: string): Date {
  if (!value) return new Date(NaN)

  // Backend LocalDateTime values are UTC but may not include a timezone suffix.
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  return new Date(hasTimezone ? value : `${value}Z`)
}

function formatDate(value: string | null) {
  if (!value) return 'Never'
  return parseBackendDate(value).toLocaleString()
}

type HeartbeatHealth = 'HEALTHY' | 'DELAYED' | 'OFFLINE' | 'UNKNOWN'

function getHeartbeatHealth(agent: Agent): HeartbeatHealth {
  if (agent.status === 'OFFLINE') return 'OFFLINE'
  if (!agent.lastHeartbeatAt) return 'UNKNOWN'

  const heartbeatTime = parseBackendDate(agent.lastHeartbeatAt).getTime()
  if (Number.isNaN(heartbeatTime)) return 'UNKNOWN'

  const ageSeconds = Math.max(0, (Date.now() - heartbeatTime) / 1000)

  if (ageSeconds > 90) return 'OFFLINE'
  if (ageSeconds > 45) return 'DELAYED'
  return 'HEALTHY'
}

function formatHeartbeatAge(value: string | null) {
  if (!value) return 'No heartbeat received'

  const timestamp = parseBackendDate(value).getTime()
  if (Number.isNaN(timestamp)) return 'Invalid heartbeat time'

  const ageSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))

  if (ageSeconds < 60) return `${ageSeconds}s ago`
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m ago`
  if (ageSeconds < 86400) return `${Math.floor(ageSeconds / 3600)}h ago`
  return `${Math.floor(ageSeconds / 86400)}d ago`
}

type WorkspacePage = 'overview' | 'agents' | 'infrastructure' | 'alerts' | 'kubernetes' | 'delivery' | 'security'
type WorkspaceTheme = 'dark' | 'light'

const pageMetadata: Record<WorkspacePage, { title: string; eyebrow: string; description: string }> = {
  overview: { title: 'Command overview', eyebrow: 'CONTROL ROOM', description: 'A live operational picture of your infrastructure, clusters, delivery pipeline and security posture.' },
  agents: { title: 'Infrastructure agents', eyebrow: 'FLEET MANAGEMENT', description: 'Inspect registered hosts, agent health, inventory and connection history.' },
  infrastructure: { title: 'Infrastructure health', eyebrow: 'HOST OBSERVABILITY', description: 'Explore CPU, memory, filesystem and network telemetry across your managed hosts.' },
  alerts: { title: 'Alert center', eyebrow: 'INCIDENT RESPONSE', description: 'Review active incidents, acknowledge events and tune alert thresholds.' },
  kubernetes: { title: 'Kubernetes operations', eyebrow: 'CONTAINER ORCHESTRATION', description: 'Inspect cluster health, nodes, workloads, pods, resource usage and cluster alerts.' },
  delivery: { title: 'Delivery operations', eyebrow: 'CI/CD & GITOPS', description: 'Follow GitLab pipelines, OCI artifacts in Zot and Argo CD application health.' },
  security: { title: 'Supply chain security', eyebrow: 'SOFTWARE INTEGRITY', description: 'Review Trivy findings, Syft SBOM evidence and Cosign signature verification.' },
}

function App() {
  const { signOut } = useAuth()
  const validPages: WorkspacePage[] = ['overview', 'agents', 'infrastructure', 'alerts', 'kubernetes', 'delivery', 'security']
  const [activePage, setActivePage] = useState<WorkspacePage>(() => {
    const initial = window.location.hash.replace('#', '') as WorkspacePage
    return validPages.includes(initial) ? initial : 'overview'
  })
  const [theme, setTheme] = useState<WorkspaceTheme>(() => {
    try { return localStorage.getItem('dcc-theme') === 'light' ? 'light' : 'dark' }
    catch { return 'dark' }
  })

  const navigateToPage = (page: WorkspacePage) => {
    setActivePage(page)
    if (window.location.hash !== `#${page}`) window.location.hash = page
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('dcc-theme', theme) } catch { /* Storage may be disabled. */ }
  }, [theme])

  useEffect(() => {
    const syncPageFromHash = () => {
      const next = window.location.hash.replace('#', '') as WorkspacePage
      if (validPages.includes(next)) setActivePage(next)
    }
    window.addEventListener('hashchange', syncPageFromHash)
    return () => window.removeEventListener('hashchange', syncPageFromHash)
  }, [])

  useEffect(() => {
    document.title = `${pageMetadata[activePage].title} | DCC`
  }, [activePage])

  const navGroups = [
    { label: 'COMMAND', items: [{ id: 'overview' as const, label: 'Overview', icon: LayoutDashboard }] },
    { label: 'INFRASTRUCTURE', items: [
      { id: 'agents' as const, label: 'Agents', icon: Server },
      { id: 'infrastructure' as const, label: 'Host telemetry', icon: Gauge },
      { id: 'kubernetes' as const, label: 'Kubernetes', icon: Boxes },
    ] },
    { label: 'OPERATIONS', items: [{ id: 'alerts' as const, label: 'Alert center', icon: Bell }] },
    { label: 'DELIVERY & SECURITY', items: [
      { id: 'delivery' as const, label: 'Delivery', icon: GitBranch },
      { id: 'security' as const, label: 'Supply chain', icon: ShieldCheck },
    ] },
  ]

  const activeMetadata = pageMetadata[activePage]
  const chartColors = useMemo(() => theme === 'dark'
    ? { axis: '#789b98', axisLine: '#23484b', grid: '#17383b', legend: '#a2bfba' }
    : { axis: '#527573', axisLine: '#c2d9d3', grid: '#e0ece8', legend: '#365f5b' }, [theme])

  const [agents, setAgents] = useState<Agent[]>([])
  const [filter, setFilter] = useState<Filter>('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const [selectedAgentId, setSelectedAgentId] = useState('')
  const [selectedHours, setSelectedHours] = useState<HistoryHours>(1)

  const [metrics, setMetrics] = useState<AgentMetric[]>([])
  const [metricsLoading, setMetricsLoading] = useState(false)
  const [metricsError, setMetricsError] = useState('')

  const [diskMetrics, setDiskMetrics] = useState<AgentDiskMetric[]>([])
  const [diskMetricsLoading, setDiskMetricsLoading] = useState(false)
  const [diskMetricsError, setDiskMetricsError] = useState('')
  const [selectedMount, setSelectedMount] = useState('/')

  const [networkMetrics, setNetworkMetrics] = useState<AgentNetworkMetric[]>([])
  const [networkMetricsLoading, setNetworkMetricsLoading] = useState(false)
  const [networkMetricsError, setNetworkMetricsError] = useState('')
  const [selectedInterface, setSelectedInterface] = useState('')
  const [alerts, setAlerts] = useState<AlertEvent[]>([])
  const [alertRules, setAlertRules] = useState<AlertRule[]>([])
  const [alertsError, setAlertsError] = useState('')
  const [alertStatusFilter, setAlertStatusFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE')
  const [kubernetesClusters, setKubernetesClusters] = useState<KubernetesClusterSummary[]>([])
  const [selectedKubernetesClusterId, setSelectedKubernetesClusterId] = useState('')
  const [kubernetesClusterDetail, setKubernetesClusterDetail] = useState<KubernetesClusterDetail | null>(null)
  const [kubernetesLoading, setKubernetesLoading] = useState(false)
  const [kubernetesError, setKubernetesError] = useState('')
  const [kubernetesResourceHistory, setKubernetesResourceHistory] = useState<KubernetesResourceMetric[]>([])
  const [kubernetesAlerts, setKubernetesAlerts] = useState<KubernetesAlertEvent[]>([])
  const [kubernetesAlertRules, setKubernetesAlertRules] = useState<KubernetesAlertRule[]>([])
  const [kubernetesAlertFilter, setKubernetesAlertFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE')
  const [kubernetesAlertError, setKubernetesAlertError] = useState('')
  const [integrationOverview, setIntegrationOverview] = useState<IntegrationOverview | null>(null)
  const [integrationOverviewError, setIntegrationOverviewError] = useState('')
  const [gitlabProjects, setGitlabProjects] = useState<GitLabProject[]>([])
  const [selectedGitlabProjectId, setSelectedGitlabProjectId] = useState('')
  const [gitlabPipelines, setGitlabPipelines] = useState<GitLabPipeline[]>([])
  const [selectedGitlabPipelineId, setSelectedGitlabPipelineId] = useState('')
  const [gitlabJobs, setGitlabJobs] = useState<GitLabJob[]>([])
  const [gitlabError, setGitlabError] = useState('')
  const [argocdApplications, setArgocdApplications] = useState<ArgoApplication[]>([])
  const [argocdError, setArgocdError] = useState('')
  const [zotRepositories, setZotRepositories] = useState<ZotRepository[]>([])
  const [selectedZotRepository, setSelectedZotRepository] = useState('')
  const [zotTags, setZotTags] = useState<ZotTag[]>([])
  const [zotError, setZotError] = useState('')
  const [supplyChainOverview, setSupplyChainOverview] = useState<SupplyChainOverview | null>(null)
  const [supplyChainReports, setSupplyChainReports] = useState<SupplyChainReport[]>([])
  const [selectedSupplyChainReportId, setSelectedSupplyChainReportId] = useState('')
  const [supplyChainReportDetail, setSupplyChainReportDetail] = useState<SupplyChainReportDetail | null>(null)
  const [supplyChainError, setSupplyChainError] = useState('')
  const [supplyChainLoading, setSupplyChainLoading] = useState(false)

  // Fetch registered agents.
  const fetchAgents = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)

    try {
      const response = await axios.get<Agent[]>('/api/v1/agents')

      setAgents(response.data)
      setLastUpdated(new Date())
      setError('')
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
          err.message ||
          'Unable to reach the DCC API'
        )
      } else {
        setError('Unable to load agents')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  // Fetch metrics for a selected agent and history range.
  const fetchMetrics = useCallback(async (
    agentId: string,
    hours: HistoryHours
  ) => {
    if (!agentId) {
      setMetrics([])
      return
    }

    setMetricsLoading(true)

    try {
      const response = await axios.get<AgentMetric[]>(
        `/api/v1/agents/${agentId}/metrics`,
        {
          params: { hours },
        }
      )

      setMetrics(response.data)
      setMetricsError('')
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setMetricsError(
          err.response?.data?.message ||
          err.message ||
          'Unable to load metrics'
        )
      } else {
        setMetricsError('Unable to load agent metrics')
      }
    } finally {
      setMetricsLoading(false)
    }
  }, [])

  // Fetch disk metrics for the selected agent and history range.
  const fetchDiskMetrics = useCallback(async (
    agentId: string,
    hours: HistoryHours
  ) => {
    if (!agentId) {
      setDiskMetrics([])
      return
    }

    setDiskMetricsLoading(true)

    try {
      const response = await axios.get<AgentDiskMetric[]>(
        `/api/v1/agents/${agentId}/disk-metrics`,
        { params: { hours } }
      )
      setDiskMetrics(response.data)
      setDiskMetricsError('')
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setDiskMetricsError(
          err.response?.data?.message ||
          err.message ||
          'Unable to load disk metrics'
        )
      } else {
        setDiskMetricsError('Unable to load disk metrics')
      }
    } finally {
      setDiskMetricsLoading(false)
    }
  }, [])

  // Fetch per-interface network counters and calculated throughput history.
  const fetchNetworkMetrics = useCallback(async (
    agentId: string,
    hours: HistoryHours
  ) => {
    if (!agentId) {
      setNetworkMetrics([])
      return
    }

    setNetworkMetricsLoading(true)
    try {
      const response = await axios.get<AgentNetworkMetric[]>(
        `/api/v1/agents/${agentId}/network-metrics`,
        { params: { hours } }
      )
      setNetworkMetrics(response.data)
      setNetworkMetricsError('')
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setNetworkMetricsError(
          err.response?.data?.message || err.message || 'Unable to load network metrics'
        )
      } else {
        setNetworkMetricsError('Unable to load network metrics')
      }
    } finally {
      setNetworkMetricsLoading(false)
    }
  }, [])

  const fetchKubernetesClusters = useCallback(async () => {
    try {
      const response = await axios.get<KubernetesClusterSummary[]>('/api/v1/kubernetes/clusters')
      setKubernetesClusters(response.data)
      setKubernetesError('')
      setSelectedKubernetesClusterId(current =>
        response.data.some(cluster => cluster.clusterId === current)
          ? current
          : response.data[0]?.clusterId ?? ''
      )
    } catch (err) {
      setKubernetesError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Kubernetes clusters')
    }
  }, [])

  const fetchKubernetesClusterDetail = useCallback(async (clusterId: string) => {
    if (!clusterId) {
      setKubernetesClusterDetail(null)
      return
    }
    setKubernetesLoading(true)
    try {
      const response = await axios.get<KubernetesClusterDetail>(`/api/v1/kubernetes/clusters/${clusterId}`)
      setKubernetesClusterDetail(response.data)
      setKubernetesError('')
    } catch (err) {
      setKubernetesError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Kubernetes cluster details')
    } finally {
      setKubernetesLoading(false)
    }
  }, [])

  const fetchKubernetesResourceHistory = useCallback(async (clusterId: string, hours: HistoryHours) => {
    if (!clusterId) {
      setKubernetesResourceHistory([])
      return
    }
    try {
      const response = await axios.get<KubernetesResourceMetric[]>(
        `/api/v1/kubernetes/clusters/${clusterId}/resource-metrics`,
        { params: { hours } }
      )
      setKubernetesResourceHistory(response.data)
    } catch (err) {
      setKubernetesError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Kubernetes resource metrics history')
    }
  }, [])

  const fetchKubernetesAlerts = useCallback(async (clusterId: string, status: 'ACTIVE' | 'ALL') => {
    if (!clusterId) {
      setKubernetesAlerts([])
      return
    }
    try {
      const [eventsResponse, rulesResponse] = await Promise.all([
        axios.get<KubernetesAlertEvent[]>('/api/v1/kubernetes/alerts', { params: { clusterId, status } }),
        axios.get<KubernetesAlertRule[]>('/api/v1/kubernetes/alert-rules')
      ])
      setKubernetesAlerts(eventsResponse.data)
      setKubernetesAlertRules(rulesResponse.data)
      setKubernetesAlertError('')
    } catch (err) {
      setKubernetesAlertError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Kubernetes alerts')
    }
  }, [])

  const acknowledgeKubernetesAlert = useCallback(async (alertId: number) => {
    try {
      await axios.post(`/api/v1/kubernetes/alerts/${alertId}/acknowledge`)
      await fetchKubernetesAlerts(selectedKubernetesClusterId, kubernetesAlertFilter)
    } catch (err) {
      setKubernetesAlertError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to acknowledge Kubernetes alert')
    }
  }, [fetchKubernetesAlerts, selectedKubernetesClusterId, kubernetesAlertFilter])

  const updateKubernetesAlertRule = useCallback(async (rule: KubernetesAlertRule, update: Partial<KubernetesAlertRule>) => {
    const next = { ...rule, ...update }
    try {
      await axios.put(`/api/v1/kubernetes/alert-rules/${rule.id}`, {
        warningThreshold: next.warningThreshold,
        criticalThreshold: next.criticalThreshold,
        enabled: next.enabled
      })
      await fetchKubernetesAlerts(selectedKubernetesClusterId, kubernetesAlertFilter)
    } catch (err) {
      setKubernetesAlertError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to update Kubernetes alert rule')
    }
  }, [fetchKubernetesAlerts, selectedKubernetesClusterId, kubernetesAlertFilter])


  const fetchIntegrationOverview = useCallback(async () => {
    try {
      const response = await axios.get<IntegrationOverview>('/api/v1/integrations/overview')
      setIntegrationOverview(response.data)
      setIntegrationOverviewError('')
    } catch (err) {
      setIntegrationOverviewError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load integration configuration')
    }
  }, [])

  const fetchGitLabProjects = useCallback(async () => {
    try {
      const response = await axios.get<GitLabProject[]>('/api/v1/integrations/gitlab/projects')
      setGitlabProjects(response.data)
      setSelectedGitlabProjectId(current =>
        response.data.some(project => String(project.id) === current)
          ? current
          : response.data[0] ? String(response.data[0].id) : ''
      )
      setGitlabError('')
    } catch (err) {
      setGitlabError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load GitLab projects')
    }
  }, [])

  const fetchGitLabPipelines = useCallback(async (projectId: string) => {
    if (!projectId) {
      setGitlabPipelines([])
      setSelectedGitlabPipelineId('')
      setGitlabJobs([])
      return
    }
    try {
      const response = await axios.get<GitLabPipeline[]>(`/api/v1/integrations/gitlab/projects/${projectId}/pipelines`)
      setGitlabPipelines(response.data)
      setSelectedGitlabPipelineId(current =>
        response.data.some(pipeline => String(pipeline.id) === current)
          ? current
          : response.data[0] ? String(response.data[0].id) : ''
      )
      setGitlabError('')
    } catch (err) {
      setGitlabError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load GitLab pipelines')
    }
  }, [])

  const fetchGitLabJobs = useCallback(async (projectId: string, pipelineId: string) => {
    if (!projectId || !pipelineId) {
      setGitlabJobs([])
      return
    }
    try {
      const response = await axios.get<GitLabJob[]>(
        `/api/v1/integrations/gitlab/projects/${projectId}/pipelines/${pipelineId}/jobs`
      )
      setGitlabJobs(response.data)
      setGitlabError('')
    } catch (err) {
      setGitlabError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load GitLab pipeline jobs')
    }
  }, [])

  const fetchArgoApplications = useCallback(async () => {
    try {
      const response = await axios.get<ArgoApplication[]>('/api/v1/integrations/argocd/applications')
      setArgocdApplications(response.data)
      setArgocdError('')
    } catch (err) {
      setArgocdError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Argo CD applications')
    }
  }, [])

  const fetchZotRepositories = useCallback(async () => {
    try {
      const response = await axios.get<ZotRepository[]>('/api/v1/integrations/zot/repositories')
      setZotRepositories(response.data)
      setSelectedZotRepository(current =>
        response.data.some(repository => repository.name === current)
          ? current
          : response.data[0]?.name ?? ''
      )
      setZotError('')
    } catch (err) {
      setZotError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Zot repositories')
    }
  }, [])

  const fetchZotTags = useCallback(async (repository: string) => {
    if (!repository) {
      setZotTags([])
      return
    }
    try {
      const response = await axios.get<ZotTag[]>('/api/v1/integrations/zot/tags', { params: { repository } })
      setZotTags(response.data)
      setZotError('')
    } catch (err) {
      setZotError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load Zot tags')
    }
  }, [])


  const fetchSupplyChainReports = useCallback(async () => {
    setSupplyChainLoading(true)
    try {
      const [overviewResponse, reportsResponse] = await Promise.all([
        axios.get<SupplyChainOverview>('/api/v1/supply-chain/overview'),
        axios.get<SupplyChainReport[]>('/api/v1/supply-chain/reports', { params: { limit: 50 } }),
      ])
      setSupplyChainOverview(overviewResponse.data)
      setSupplyChainReports(reportsResponse.data)
      setSelectedSupplyChainReportId(current =>
        reportsResponse.data.some(report => String(report.id) === current)
          ? current
          : reportsResponse.data[0] ? String(reportsResponse.data[0].id) : ''
      )
      setSupplyChainError('')
    } catch (err) {
      setSupplyChainError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load supply-chain security reports')
    } finally {
      setSupplyChainLoading(false)
    }
  }, [])

  const fetchSupplyChainReportDetail = useCallback(async (reportId: string) => {
    if (!reportId) {
      setSupplyChainReportDetail(null)
      return
    }
    try {
      const response = await axios.get<SupplyChainReportDetail>(`/api/v1/supply-chain/reports/${reportId}`)
      setSupplyChainReportDetail(response.data)
    } catch (err) {
      setSupplyChainError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load vulnerability findings')
    }
  }, [])

  useEffect(() => {
    void fetchKubernetesClusters()
    const interval = window.setInterval(() => void fetchKubernetesClusters(), 15000)
    return () => window.clearInterval(interval)
  }, [fetchKubernetesClusters])

  useEffect(() => {
    if (!selectedKubernetesClusterId) {
      setKubernetesClusterDetail(null)
      return
    }
    void fetchKubernetesClusterDetail(selectedKubernetesClusterId)
    const interval = window.setInterval(
      () => void fetchKubernetesClusterDetail(selectedKubernetesClusterId),
      30000
    )
    return () => window.clearInterval(interval)
  }, [selectedKubernetesClusterId, fetchKubernetesClusterDetail])

  useEffect(() => {
    if (!selectedKubernetesClusterId) {
      setKubernetesResourceHistory([])
      setKubernetesAlerts([])
      setKubernetesAlertRules([])
      return
    }
    const refresh = () => {
      void fetchKubernetesResourceHistory(selectedKubernetesClusterId, selectedHours)
      void fetchKubernetesAlerts(selectedKubernetesClusterId, kubernetesAlertFilter)
    }
    refresh()
    const interval = window.setInterval(refresh, 30000)
    return () => window.clearInterval(interval)
  }, [selectedKubernetesClusterId, selectedHours, kubernetesAlertFilter,
      fetchKubernetesResourceHistory, fetchKubernetesAlerts])

  useEffect(() => {
    const refresh = () => {
      void fetchIntegrationOverview()
      void fetchGitLabProjects()
      void fetchArgoApplications()
      void fetchZotRepositories()
    }
    refresh()
    const interval = window.setInterval(refresh, 30000)
    return () => window.clearInterval(interval)
  }, [fetchIntegrationOverview, fetchGitLabProjects, fetchArgoApplications, fetchZotRepositories])

  useEffect(() => {
    void fetchGitLabPipelines(selectedGitlabProjectId)
    if (!selectedGitlabProjectId) return
    const interval = window.setInterval(() => void fetchGitLabPipelines(selectedGitlabProjectId), 30000)
    return () => window.clearInterval(interval)
  }, [selectedGitlabProjectId, fetchGitLabPipelines])

  useEffect(() => {
    void fetchGitLabJobs(selectedGitlabProjectId, selectedGitlabPipelineId)
    if (!selectedGitlabProjectId || !selectedGitlabPipelineId) return
    const interval = window.setInterval(
      () => void fetchGitLabJobs(selectedGitlabProjectId, selectedGitlabPipelineId), 30000
    )
    return () => window.clearInterval(interval)
  }, [selectedGitlabProjectId, selectedGitlabPipelineId, fetchGitLabJobs])

  useEffect(() => {
    void fetchZotTags(selectedZotRepository)
    if (!selectedZotRepository) return
    const interval = window.setInterval(() => void fetchZotTags(selectedZotRepository), 60000)
    return () => window.clearInterval(interval)
  }, [selectedZotRepository, fetchZotTags])


  useEffect(() => {
    void fetchSupplyChainReports()
    const interval = window.setInterval(() => void fetchSupplyChainReports(), 30000)
    return () => window.clearInterval(interval)
  }, [fetchSupplyChainReports])

  useEffect(() => {
    void fetchSupplyChainReportDetail(selectedSupplyChainReportId)
  }, [selectedSupplyChainReportId, fetchSupplyChainReportDetail])

  const fetchAlerts = useCallback(async () => {
    try {
      const [eventsResponse, rulesResponse] = await Promise.all([
        axios.get<AlertEvent[]>('/api/v1/alerts', {
          params: alertStatusFilter === 'ACTIVE' ? { status: 'ACTIVE' } : {}
        }),
        axios.get<AlertRule[]>('/api/v1/alerts/rules')
      ])
      setAlerts(eventsResponse.data)
      setAlertRules(rulesResponse.data)
      setAlertsError('')
    } catch (err) {
      setAlertsError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to load alerts')
    }
  }, [alertStatusFilter])

  const acknowledgeAlert = useCallback(async (id: number) => {
    try {
      await axios.post(`/api/v1/alerts/${id}/acknowledge`)
      await fetchAlerts()
    } catch (err) {
      setAlertsError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to acknowledge alert')
    }
  }, [fetchAlerts])

  const updateAlertRule = useCallback(async (rule: AlertRule, patch: Partial<AlertRule>) => {
    const updated = { ...rule, ...patch }
    try {
      await axios.put(`/api/v1/alerts/rules/${rule.id}`, {
        warningThreshold: updated.warningThreshold,
        criticalThreshold: updated.criticalThreshold,
        enabled: updated.enabled
      })
      await fetchAlerts()
    } catch (err) {
      setAlertsError(axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Unable to update alert rule')
    }
  }, [fetchAlerts])

  useEffect(() => {
    void fetchAlerts()
    const interval = window.setInterval(() => void fetchAlerts(), 15000)
    return () => window.clearInterval(interval)
  }, [fetchAlerts])

  // Initial agent fetch and automatic refresh.
  useEffect(() => {
    void fetchAgents()

    const interval = window.setInterval(
      () => void fetchAgents(),
      10000
    )

    return () => window.clearInterval(interval)
  }, [fetchAgents])

  // Automatically select an available agent.
  useEffect(() => {
    if (agents.length === 0) {
      setSelectedAgentId('')
      return
    }

    const selectedExists = agents.some(
      agent => agent.agentId === selectedAgentId
    )

    if (!selectedExists) {
      const preferred =
        agents.find(agent => agent.status === 'ONLINE') || agents[0]

      setSelectedAgentId(preferred.agentId)
    }
  }, [agents, selectedAgentId])

  // Refresh metrics when the agent or history range changes.
  useEffect(() => {
    if (!selectedAgentId) {
      setMetrics([])
      return
    }

    void fetchMetrics(selectedAgentId, selectedHours)

    const interval = window.setInterval(
      () => void fetchMetrics(selectedAgentId, selectedHours),
      10000
    )

    return () => window.clearInterval(interval)
  }, [selectedAgentId, selectedHours, fetchMetrics])

  // Refresh disk history when the selected agent or range changes.
  useEffect(() => {
    if (!selectedAgentId) {
      setDiskMetrics([])
      return
    }

    void fetchDiskMetrics(selectedAgentId, selectedHours)

    const interval = window.setInterval(
      () => void fetchDiskMetrics(selectedAgentId, selectedHours),
      60000
    )

    return () => window.clearInterval(interval)
  }, [selectedAgentId, selectedHours, fetchDiskMetrics])

  // Network samples are collected by the agent every heartbeat interval.
  useEffect(() => {
    if (!selectedAgentId) {
      setNetworkMetrics([])
      return
    }

    void fetchNetworkMetrics(selectedAgentId, selectedHours)
    const interval = window.setInterval(
      () => void fetchNetworkMetrics(selectedAgentId, selectedHours),
      30000
    )
    return () => window.clearInterval(interval)
  }, [selectedAgentId, selectedHours, fetchNetworkMetrics])

  const online = agents.filter(
    agent => agent.status === 'ONLINE'
  ).length

  const offline = agents.length - online
  const healthyAgents = agents.filter(
    agent => getHeartbeatHealth(agent) === 'HEALTHY'
  ).length
  const delayedAgents = agents.filter(
    agent => getHeartbeatHealth(agent) === 'DELAYED'
  ).length
  const heartbeatOfflineAgents = agents.filter(
    agent => getHeartbeatHealth(agent) === 'OFFLINE'
  ).length

  const selectedAgent = agents.find(
    agent => agent.agentId === selectedAgentId
  )

  const latestMetric = metrics.length > 0
    ? metrics[metrics.length - 1]
    : null

  // Keep the newest sample for each mount point for the capacity cards.
  const latestDiskByMount = useMemo(() => {
    const latest = new Map<string, AgentDiskMetric>()
    for (const metric of diskMetrics) {
      const current = latest.get(metric.mountPoint)
      if (!current || parseBackendDate(metric.collectedAt) > parseBackendDate(current.collectedAt)) {
        latest.set(metric.mountPoint, metric)
      }
    }
    return Array.from(latest.values()).sort((a, b) =>
      a.mountPoint.localeCompare(b.mountPoint)
    )
  }, [diskMetrics])

  const diskMounts = useMemo(
    () => Array.from(new Set(diskMetrics.map(metric => metric.mountPoint))).sort(),
    [diskMetrics]
  )

  useEffect(() => {
    if (diskMounts.length > 0 && !diskMounts.includes(selectedMount)) {
      setSelectedMount(diskMounts[0])
    }
  }, [diskMounts, selectedMount])

  const selectedDiskHistory = useMemo(
    () => diskMetrics.filter(metric => metric.mountPoint === selectedMount),
    [diskMetrics, selectedMount]
  )


  // Keep the newest row per interface for the live cards and summary totals.
  const latestNetworkByInterface = useMemo(() => {
    const latest = new Map<string, AgentNetworkMetric>()
    for (const metric of networkMetrics) {
      const current = latest.get(metric.interfaceName)
      if (!current || parseBackendDate(metric.collectedAt) > parseBackendDate(current.collectedAt)) {
        latest.set(metric.interfaceName, metric)
      }
    }
    return Array.from(latest.values()).sort((a, b) =>
      a.interfaceName.localeCompare(b.interfaceName)
    )
  }, [networkMetrics])

  const networkInterfaces = useMemo(
    () => latestNetworkByInterface.map(metric => metric.interfaceName),
    [latestNetworkByInterface]
  )

  useEffect(() => {
    if (networkInterfaces.length > 0 && !networkInterfaces.includes(selectedInterface)) {
      setSelectedInterface(networkInterfaces[0])
    }
  }, [networkInterfaces, selectedInterface])

  const selectedNetworkHistory = useMemo(
    () => networkMetrics.filter(metric => metric.interfaceName === selectedInterface),
    [networkMetrics, selectedInterface]
  )

  const totalRxBytesPerSecond = latestNetworkByInterface.reduce(
    (sum, item) => sum + item.rxBytesPerSecond, 0
  )
  const totalTxBytesPerSecond = latestNetworkByInterface.reduce(
    (sum, item) => sum + item.txBytesPerSecond, 0
  )
  const interfacesDown = latestNetworkByInterface.filter(
    item => item.operState !== 'up'
  ).length
  const totalNetworkErrors = latestNetworkByInterface.reduce(
    (sum, item) => sum + item.rxErrors + item.txErrors, 0
  )
  const totalNetworkDrops = latestNetworkByInterface.reduce(
    (sum, item) => sum + item.rxDropped + item.txDropped, 0
  )

  // Agent table filtering.
  const filteredAgents = agents.filter(agent => {
    const matchesStatus =
      filter === 'ALL' || agent.status === filter

    const term = search.toLowerCase()

    const matchesSearch =
      agent.hostname.toLowerCase().includes(term) ||
      agent.ipAddress?.toLowerCase().includes(term) ||
      agent.platform.toLowerCase().includes(term)

    return matchesStatus && matchesSearch
  })

  // Chart timestamps.
  const chartTimes = useMemo(
    () => metrics.map(metric =>
      parseBackendDate(metric.collectedAt).toLocaleTimeString()
    ),
    [metrics]
  )

  // CPU chart.
  const cpuOption = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      valueFormatter: value =>
        `${Number(value).toFixed(2)}%`,
    },
    grid: {
      left: 48,
      right: 22,
      top: 25,
      bottom: 35,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: chartTimes,
      axisLabel: {
        color: chartColors.axis,
        fontSize: 10,
      },
      axisLine: {
        lineStyle: { color: chartColors.axisLine },
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: {
        color: chartColors.axis,
        formatter: '{value}%',
        fontSize: 10,
      },
      splitLine: {
        lineStyle: { color: chartColors.grid },
      },
    },
    series: [{
      name: 'CPU Usage',
      type: 'line',
      smooth: true,
      showSymbol: false,
      data: metrics.map(metric => metric.cpuUsagePercent),
      lineStyle: {
        width: 3,
        color: '#70a5ff',
      },
      areaStyle: {
        color: 'rgba(112,165,255,0.12)',
      },
    }],
  }), [metrics, chartTimes, chartColors])

  // Memory chart.
  const memoryOption = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      valueFormatter: value =>
        `${Number(value).toFixed(2)}%`,
    },
    grid: {
      left: 48,
      right: 22,
      top: 25,
      bottom: 35,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: chartTimes,
      axisLabel: {
        color: chartColors.axis,
        fontSize: 10,
      },
      axisLine: {
        lineStyle: { color: chartColors.axisLine },
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: {
        color: chartColors.axis,
        formatter: '{value}%',
        fontSize: 10,
      },
      splitLine: {
        lineStyle: { color: chartColors.grid },
      },
    },
    series: [{
      name: 'Memory Usage',
      type: 'line',
      smooth: true,
      showSymbol: false,
      data: metrics.map(metric => metric.memoryUsagePercent),
      lineStyle: {
        width: 3,
        color: '#b18aff',
      },
      areaStyle: {
        color: 'rgba(177,138,255,0.12)',
      },
    }],
  }), [metrics, chartTimes, chartColors])

  const kubernetesCpuOption = useMemo<EChartsOption>(() => {
    const nodes = Array.from(new Set(kubernetesResourceHistory.map(metric => metric.resourceName)))
    return {
      tooltip: { trigger: 'axis', valueFormatter: value => `${Number(value).toFixed(1)}%` },
      legend: { textStyle: { color: chartColors.legend, fontSize: 9 } },
      grid: { left: 48, right: 22, top: 38, bottom: 35 },
      xAxis: { type: 'time', axisLabel: { color: chartColors.axis, fontSize: 10 }, axisLine: { lineStyle: { color: chartColors.axisLine } } },
      yAxis: { type: 'value', min: 0, max: 100, axisLabel: { color: chartColors.axis, formatter: '{value}%', fontSize: 10 }, splitLine: { lineStyle: { color: chartColors.grid } } },
      series: nodes.map(name => ({
        name,
        type: 'line' as const,
        smooth: true,
        showSymbol: false,
        data: kubernetesResourceHistory.filter(metric => metric.resourceName === name).map(metric => [
          parseBackendDate(metric.collectedAt).getTime(), metric.cpuUtilizationPercent ?? 0
        ])
      }))
    }
  }, [kubernetesResourceHistory])

  const kubernetesMemoryOption = useMemo<EChartsOption>(() => {
    const nodes = Array.from(new Set(kubernetesResourceHistory.map(metric => metric.resourceName)))
    return {
      tooltip: { trigger: 'axis', valueFormatter: value => `${Number(value).toFixed(1)}%` },
      legend: { textStyle: { color: chartColors.legend, fontSize: 9 } },
      grid: { left: 48, right: 22, top: 38, bottom: 35 },
      xAxis: { type: 'time', axisLabel: { color: chartColors.axis, fontSize: 10 }, axisLine: { lineStyle: { color: chartColors.axisLine } } },
      yAxis: { type: 'value', min: 0, max: 100, axisLabel: { color: chartColors.axis, formatter: '{value}%', fontSize: 10 }, splitLine: { lineStyle: { color: chartColors.grid } } },
      series: nodes.map(name => ({
        name,
        type: 'line' as const,
        smooth: true,
        showSymbol: false,
        data: kubernetesResourceHistory.filter(metric => metric.resourceName === name).map(metric => [
          parseBackendDate(metric.collectedAt).getTime(), metric.memoryUtilizationPercent ?? 0
        ])
      }))
    }
  }, [kubernetesResourceHistory])

  const diskChartOption = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      valueFormatter: value => `${Number(value).toFixed(2)}%`,
    },
    grid: { left: 48, right: 22, top: 25, bottom: 35 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: selectedDiskHistory.map(metric =>
        parseBackendDate(metric.collectedAt).toLocaleTimeString()
      ),
      axisLabel: { color: chartColors.axis, fontSize: 10 },
      axisLine: { lineStyle: { color: chartColors.axisLine } },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: chartColors.axis, formatter: '{value}%', fontSize: 10 },
      splitLine: { lineStyle: { color: chartColors.grid } },
    },
    series: [{
      name: `${selectedMount} usage`,
      type: 'line',
      smooth: true,
      showSymbol: false,
      data: selectedDiskHistory.map(metric => metric.usagePercent),
      lineStyle: { width: 3, color: '#54c6a5' },
      areaStyle: { color: 'rgba(84,198,165,0.12)' },
      markLine: {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: '#d6a34c' },
        data: [{ yAxis: 80, name: 'Warning 80%' }, { yAxis: 90, name: 'Critical 90%' }],
      },
    }],
  }), [selectedDiskHistory, selectedMount, chartColors])

  const networkChartOption = useMemo<EChartsOption>(() => ({
    tooltip: {
      trigger: 'axis',
      valueFormatter: value => `${Number(value).toFixed(3)} Mbps`,
    },
    legend: {
      top: 0,
      textStyle: { color: chartColors.legend, fontSize: 10 },
    },
    grid: { left: 55, right: 22, top: 38, bottom: 35 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: selectedNetworkHistory.map(metric =>
        parseBackendDate(metric.collectedAt).toLocaleTimeString()
      ),
      axisLabel: { color: chartColors.axis, fontSize: 10 },
      axisLine: { lineStyle: { color: chartColors.axisLine } },
    },
    yAxis: {
      type: 'value',
      min: 0,
      name: 'Mbps',
      nameTextStyle: { color: chartColors.axis },
      axisLabel: { color: chartColors.axis, fontSize: 10 },
      splitLine: { lineStyle: { color: chartColors.grid } },
    },
    series: [
      {
        name: 'Receive',
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: selectedNetworkHistory.map(metric => metric.rxBytesPerSecond * 8 / 1_000_000),
        lineStyle: { width: 2, color: '#55c6a5' },
        areaStyle: { color: 'rgba(85,198,165,0.08)' },
      },
      {
        name: 'Transmit',
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: selectedNetworkHistory.map(metric => metric.txBytesPerSecond * 8 / 1_000_000),
        lineStyle: { width: 2, color: '#70a5ff' },
        areaStyle: { color: 'rgba(112,165,255,0.08)' },
      },
    ],
  }), [selectedNetworkHistory, chartColors])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => navigateToPage('overview')} aria-label="Go to DCC overview">
          <div className="brand-icon"><ShieldCheck size={22} /></div>
          <div><strong>DCC<span className="brand-mark">/</span></strong><span>DEVOPS COMMAND CENTER</span></div>
        </button>

        <div className="sidebar-environment"><span className="environment-pulse" /> CONTROL PLANE <span className="environment-state">ONLINE</span></div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map(group => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map(item => {
                const Icon = item.icon
                const badgeCount = item.id === 'agents' ? agents.length : item.id === 'alerts' ? alerts.filter(alert => alert.status === 'FIRING').length : 0
                return (
                  <button key={item.id} type="button" className={`nav-item ${activePage === item.id ? 'active' : ''}`} onClick={() => navigateToPage(item.id)} aria-current={activePage === item.id ? 'page' : undefined}>
                    <Icon size={17} />
                    <span>{item.label}</span>
                    {badgeCount > 0 && <span className="nav-count">{badgeCount}</span>}
                    {activePage === item.id && <span className="nav-active-indicator" />}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="connection-indicator">
            <span className={`connection-dot ${error ? 'connection-dot-error' : ''}`} />
            <div><strong>{error ? 'API connection issue' : 'API connected'}</strong><small>{error ? 'Check backend health' : 'Monitoring services active'}</small></div>
          </div>
          <div className="sidebar-build"><span className="build-led" /> DCC OPERATIONS CONSOLE <span>v0.2</span></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span className="breadcrumb-root">DCC</span><span className="breadcrumb-separator">/</span>{activeMetadata.title}</div>
          <div className="topbar-right">
            <span className="live-label"><span /> LIVE TELEMETRY</span>
            <button className="theme-toggle" type="button" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
            <button className="sign-out-button" type="button" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </header>

        <section className="page-content">
          {/* Page heading */}
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-mark">//</span> {activeMetadata.eyebrow}</div>
              <h1>{activeMetadata.title}</h1>
              <p>{activeMetadata.description}</p>
            </div>

            <button className="refresh-button" onClick={() => {
              if (activePage === 'overview' || activePage === 'agents') void fetchAgents(true)
              if (activePage === 'infrastructure' && selectedAgentId) {
                void fetchMetrics(selectedAgentId, selectedHours)
                void fetchDiskMetrics(selectedAgentId, selectedHours)
                void fetchNetworkMetrics(selectedAgentId, selectedHours)
              }
              if (activePage === 'alerts') void fetchAlerts()
              if (activePage === 'kubernetes') {
                void fetchKubernetesClusters()
                if (selectedKubernetesClusterId) void fetchKubernetesClusterDetail(selectedKubernetesClusterId)
              }
              if (activePage === 'delivery') {
                void fetchIntegrationOverview(); void fetchGitLabProjects(); void fetchArgoApplications(); void fetchZotRepositories()
              }
              if (activePage === 'security') void fetchSupplyChainReports()
            }} disabled={refreshing || supplyChainLoading}>
              <RefreshCw size={15} className={refreshing || supplyChainLoading ? 'spinning' : ''} /> Refresh data
            </button>
          </div>

          {/* API error */}
          {error && (
            <div className="error-banner">
              <WifiOff size={17} />
              <span>API connection error: {error}</span>

              <button onClick={() => void fetchAgents(true)}>
                Retry
              </button>
            </div>
          )}

          {activePage === 'overview' && (
            <>
          {/* Statistics */}
          <div className="stats-grid">
            <StatCard
              label="TOTAL AGENTS"
              value={agents.length}
              detail="Registered agents"
              icon={<Server size={19} />}
              tone="blue"
            />

            <StatCard
              label="ONLINE"
              value={online}
              detail="Healthy connections"
              icon={<Wifi size={19} />}
              tone="green"
            />

            <StatCard
              label="OFFLINE"
              value={offline}
              detail="Awaiting heartbeat"
              icon={<WifiOff size={19} />}
              tone="red"
            />

            <StatCard
              label="CPU CORES"
              value={agents.reduce(
                (sum, agent) => sum + (agent.cpuCores || 0),
                0
              )}
              detail="Across registered agents"
              icon={<Cpu size={19} />}
              tone="purple"
            />
          </div>

          <div className="heartbeat-summary">
            <div>
              <span className="health-dot healthy" />
              <strong>{healthyAgents}</strong>
              <span>Healthy heartbeats</span>
            </div>
            <div>
              <span className="health-dot delayed" />
              <strong>{delayedAgents}</strong>
              <span>Delayed heartbeats</span>
            </div>
            <div>
              <span className="health-dot offline" />
              <strong>{heartbeatOfflineAgents}</strong>
              <span>Offline agents</span>
            </div>
            <small>Healthy: under 45s · Delayed: 45–90s · Offline: over 90s or API status OFFLINE</small>
          </div>

              <div className="overview-module-grid">
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('agents')}><span className="module-icon"><Server size={18}/></span><span className="module-copy"><strong>Host fleet</strong><small>{agents.length} registered agents · {online} online</small></span><span className="module-arrow">↗</span></button>
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('infrastructure')}><span className="module-icon"><Activity size={18}/></span><span className="module-copy"><strong>Infrastructure telemetry</strong><small>CPU, memory, disk and network performance</small></span><span className="module-arrow">↗</span></button>
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('alerts')}><span className="module-icon module-icon-alert"><Bell size={18}/></span><span className="module-copy"><strong>Incident response</strong><small>{alerts.filter(alert => alert.status === 'FIRING').length} active host alerts</small></span><span className="module-arrow">↗</span></button>
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('kubernetes')}><span className="module-icon"><Boxes size={18}/></span><span className="module-copy"><strong>Kubernetes fleet</strong><small>{kubernetesClusters.length} clusters · {kubernetesClusters.reduce((sum, cluster) => sum + cluster.readyNodeCount, 0)} ready nodes</small></span><span className="module-arrow">↗</span></button>
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('delivery')}><span className="module-icon"><GitBranch size={18}/></span><span className="module-copy"><strong>Delivery pipeline</strong><small>GitLab, Zot registry and Argo CD</small></span><span className="module-arrow">↗</span></button>
                <button type="button" className="overview-module-card" onClick={() => navigateToPage('security')}><span className="module-icon module-icon-security"><ShieldCheck size={18}/></span><span className="module-copy"><strong>Supply chain security</strong><small>Trivy scans, SBOM inventory and signatures</small></span><span className="module-arrow">↗</span></button>
              </div>
            </>
          )}

          {activePage === 'agents' && (
            <>
          {/* Agent table */}
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Infrastructure Agents</h2>
                <p>
                  Registered machines reporting to your command center.
                </p>
              </div>

              <span className="agent-total">
                {agents.length} AGENTS
              </span>
            </div>

            <div className="toolbar">
              <div className="search-box">
                <Search size={17} />

                <input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search hostname, IP or platform..."
                />
              </div>

              <div className="filter-group">
                {(['ALL', 'ONLINE', 'OFFLINE'] as Filter[]).map(item => (
                  <button
                    key={item}
                    className={
                      filter === item
                        ? 'filter-button selected'
                        : 'filter-button'
                    }
                    onClick={() => setFilter(item)}
                  >
                    {item === 'ALL'
                      ? 'All'
                      : item === 'ONLINE'
                        ? 'Online'
                        : 'Offline'}

                    {item === 'ALL' && (
                      <span>{agents.length}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="empty-state">
                <RefreshCw className="spinning" size={22} />
                <p>Loading infrastructure...</p>
              </div>
            ) : filteredAgents.length === 0 ? (
              <div className="empty-state">
                <Server size={28} />
                <strong>No agents found</strong>
                <p>
                  Try changing your search or status filter.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>AGENT</th>
                      <th>STATUS</th>
                      <th>HEARTBEAT HEALTH</th>
                      <th>IP ADDRESS</th>
                      <th>RESOURCES</th>
                      <th>LAST HEARTBEAT</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredAgents.map(agent => (
                      <tr
                        key={agent.agentId}
                        className={
                          selectedAgentId === agent.agentId
                            ? 'agent-row selected'
                            : 'agent-row'
                        }
                        onClick={() => setSelectedAgentId(agent.agentId)}
                        onKeyDown={event => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedAgentId(agent.agentId)
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        aria-label={`View details for ${agent.hostname}`}
                        aria-selected={selectedAgentId === agent.agentId}
                      >
                        <td>
                          <div className="agent-name">
                            <div className="agent-icon">
                              <Monitor size={18} />
                            </div>

                            <div>
                              <strong>{agent.hostname}</strong>
                              <small>
                                {agent.osVersion || agent.platform}
                                {' · '}
                                {agent.architecture || 'Unknown arch'}
                              </small>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`status-pill ${agent.status.toLowerCase()}`}
                          >
                            <span />
                            {agent.status}
                          </span>
                        </td>

                        <td>
                          <span className={`health-pill ${getHeartbeatHealth(agent).toLowerCase()}`}>
                            <span />
                            {getHeartbeatHealth(agent)}
                          </span>
                          <small className="heartbeat-age">
                            {formatHeartbeatAge(agent.lastHeartbeatAt)}
                          </small>
                        </td>

                        <td className="mono">
                          {agent.ipAddress || '—'}
                        </td>

                        <td>
                          <div className="resource-info">
                            <span>
                              <Cpu size={14} />
                              {agent.cpuCores ?? '—'} cores
                            </span>

                            <span>
                              <HardDrive size={14} />
                              {formatMemory(agent.memoryBytes)}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="heartbeat">
                            <Clock size={14} />
                            {formatDate(agent.lastHeartbeatAt)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="panel-footer">
              <span>Auto-refresh every 10 seconds</span>

              <span>
                Last updated:{' '}
                {lastUpdated
                  ? lastUpdated.toLocaleTimeString()
                  : '—'}
              </span>
            </div>
          </section>

          {/* Selected agent inventory details */}
          {selectedAgent && (
            <section className="agent-details-panel">
              <div className="agent-details-heading">
                <div>
                  <div className="eyebrow">MACHINE INVENTORY</div>
                  <h2>{selectedAgent.hostname} · Agent Details</h2>
                  <p>
                    Live inventory reported by the selected DCC agent.
                    Select another row above to inspect a different machine.
                  </p>
                </div>

                <span className={`status-pill ${selectedAgent.status.toLowerCase()}`}>
                  <span />
                  {selectedAgent.status}
                </span>
              </div>

              <div className="agent-details-grid">
                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Monitor size={14} /> HOSTNAME</span>
                  <strong>{selectedAgent.hostname || '—'}</strong>
                  <small>Registered machine name</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Server size={14} /> OPERATING SYSTEM</span>
                  <strong>{selectedAgent.osVersion || '—'}</strong>
                  <small>{selectedAgent.platform || 'Unknown platform'}</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Network size={14} /> IP ADDRESS</span>
                  <strong className="mono">{selectedAgent.ipAddress || '—'}</strong>
                  <small>Reported agent address</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Cpu size={14} /> PROCESSOR</span>
                  <strong>{selectedAgent.cpuCores ?? '—'} cores</strong>
                  <small>{selectedAgent.architecture || 'Architecture unavailable'}</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><HardDrive size={14} /> TOTAL MEMORY</span>
                  <strong>{formatMemory(selectedAgent.memoryBytes)}</strong>
                  <small>Installed physical memory reported by the agent</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Activity size={14} /> AGENT VERSION</span>
                  <strong>{selectedAgent.agentVersion || '—'}</strong>
                  <small>DCC host agent</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Clock size={14} /> CONNECTION HEALTH</span>
                  <strong>
                    <span className={`health-pill ${getHeartbeatHealth(selectedAgent).toLowerCase()}`}>
                      <span />
                      {getHeartbeatHealth(selectedAgent)}
                    </span>
                  </strong>
                  <small>{formatHeartbeatAge(selectedAgent.lastHeartbeatAt)}</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Clock size={14} /> LAST HEARTBEAT</span>
                  <strong>{formatDate(selectedAgent.lastHeartbeatAt)}</strong>
                  <small>Most recent successful heartbeat</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><RefreshCw size={14} /> INVENTORY UPDATED</span>
                  <strong>{formatDate(selectedAgent.inventoryUpdatedAt)}</strong>
                  <small>Last inventory refresh from this agent</small>
                </div>

                <div className="agent-detail-card">
                  <span className="agent-detail-label"><Clock size={14} /> REGISTERED</span>
                  <strong>{formatDate(selectedAgent.registeredAt)}</strong>
                  <small>Initial agent registration</small>
                </div>

                <div className="agent-detail-card agent-detail-id">
                  <span className="agent-detail-label"><Boxes size={14} /> AGENT ID</span>
                  <strong className="mono">{selectedAgent.agentId}</strong>
                  <small>Unique DCC agent identifier</small>
                </div>
              </div>
            </section>
          )}

            </>
          )}

          {activePage === 'infrastructure' && (
            <>
          {/* Metrics dashboard */}
          <section className="metrics-section">
            <div className="metrics-heading">
              <div>
                <div className="eyebrow">
                  RESOURCE PERFORMANCE
                </div>

                <h2>Agent Metrics</h2>

                <p>
                  Historical CPU and memory utilization.
                </p>
              </div>

              {/* Agent and history selectors */}
              <div className="metrics-controls">
                <select
                  className="agent-select"
                  value={selectedAgentId}
                  onChange={event =>
                    setSelectedAgentId(event.target.value)
                  }
                  disabled={agents.length === 0}
                >
                  {agents.map(agent => (
                    <option
                      key={agent.agentId}
                      value={agent.agentId}
                    >
                      {agent.hostname} ({agent.status})
                    </option>
                  ))}
                </select>

                <select
                  className="agent-select"
                  value={selectedHours}
                  onChange={event =>
                    setSelectedHours(
                      Number(event.target.value) as HistoryHours
                    )
                  }
                >
                  <option value={1}>Last 1 hour</option>
                  <option value={6}>Last 6 hours</option>
                  <option value={24}>Last 24 hours</option>
                  <option value={168}>Last 7 days</option>
                </select>
              </div>
            </div>

            {/* Metrics API error */}
            {metricsError && (
              <div className="error-banner">
                <WifiOff size={17} />

                <span>
                  Metrics error: {metricsError}
                </span>

                <button
                  onClick={() =>
                    selectedAgentId &&
                    void fetchMetrics(selectedAgentId, selectedHours)
                  }
                >
                  Retry
                </button>
              </div>
            )}

            {!selectedAgent ? (
              <div className="empty-state metrics-empty">
                <Server size={28} />
                <strong>No agent selected</strong>
                <p>
                  Register an agent to view resource metrics.
                </p>
              </div>
            ) : (
              <>
                {/* Latest metric summaries */}
                <div className="metric-summary-grid">
                  <div className="metric-summary-card">
                    <div className="metric-summary-label">
                      <Cpu size={16} />
                      CPU UTILIZATION
                    </div>

                    <strong>
                      {latestMetric
                        ? `${latestMetric.cpuUsagePercent.toFixed(2)}%`
                        : '—'}
                    </strong>

                    <small>
                      {selectedAgent.cpuCores ?? '—'} logical cores
                    </small>
                  </div>

                  <div className="metric-summary-card">
                    <div className="metric-summary-label">
                      <MemoryStick size={16} />
                      MEMORY UTILIZATION
                    </div>

                    <strong>
                      {latestMetric
                        ? `${latestMetric.memoryUsagePercent.toFixed(2)}%`
                        : '—'}
                    </strong>

                    <small>
                      {latestMetric
                        ? `${formatMemoryMB(latestMetric.memoryUsedBytes)} / ${formatMemoryMB(latestMetric.memoryTotalBytes)}`
                        : formatMemory(selectedAgent.memoryBytes)}
                    </small>
                  </div>
                </div>

                {/* Loading and charts */}
                {metricsLoading && metrics.length === 0 ? (
                  <div className="empty-state metrics-empty">
                    <RefreshCw
                      className="spinning"
                      size={22}
                    />
                    <p>Loading historical metrics...</p>
                  </div>
                ) : metrics.length === 0 ? (
                  <div className="empty-state metrics-empty">
                    <Activity size={28} />
                    <strong>No metrics available</strong>
                    <p>
                      Waiting for the agent to upload its first metrics sample.
                    </p>
                  </div>
                ) : (
                  <div className="charts-grid">
                    {/* CPU chart */}
                    <section className="chart-panel">
                      <div className="chart-heading">
                        <div>
                          <h3>CPU Utilization</h3>
                          <p>Processor usage over time</p>
                        </div>

                        <span className="chart-unit">
                          PERCENT
                        </span>
                      </div>

                      <ReactECharts
                        option={cpuOption}
                        style={{
                          height: 280,
                          width: '100%',
                        }}
                        notMerge
                        lazyUpdate
                      />
                    </section>

                    {/* Memory chart */}
                    <section className="chart-panel">
                      <div className="chart-heading">
                        <div>
                          <h3>Memory Utilization</h3>
                          <p>Physical memory usage over time</p>
                        </div>

                        <span className="chart-unit">
                          PERCENT
                        </span>
                      </div>

                      <ReactECharts
                        option={memoryOption}
                        style={{
                          height: 280,
                          width: '100%',
                        }}
                        notMerge
                        lazyUpdate
                      />
                    </section>
                  </div>
                )}

                {/* Metrics footer */}
                <div className="metrics-footer">
                  <span>
                    {metrics.length} historical samples loaded
                  </span>

                  <span>
                    Latest sample:{' '}
                    {latestMetric
                      ? formatDate(latestMetric.collectedAt)
                      : '—'}
                  </span>
                </div>
              </>
            )}
          </section>

          {/* Disk capacity and history */}
          <section className="disk-section">
            <div className="metrics-heading">
              <div>
                <div className="eyebrow">STORAGE PERFORMANCE</div>
                <h2>Disk Monitoring</h2>
                <p>Filesystem capacity and historical utilization for {selectedAgent?.hostname || 'the selected agent'}.</p>
              </div>
              <div className="disk-refresh-note">
                <HardDrive size={15} />
                Refreshes every 60 seconds
              </div>
            </div>

            {diskMetricsError && (
              <div className="error-banner">
                <WifiOff size={17} />
                <span>Disk metrics error: {diskMetricsError}</span>
                <button
                  onClick={() => selectedAgentId && void fetchDiskMetrics(selectedAgentId, selectedHours)}
                >
                  Retry
                </button>
              </div>
            )}

            {!selectedAgent ? (
              <div className="empty-state metrics-empty">
                <HardDrive size={28} />
                <strong>No agent selected</strong>
                <p>Select an agent to view filesystem metrics.</p>
              </div>
            ) : diskMetricsLoading && diskMetrics.length === 0 ? (
              <div className="empty-state metrics-empty">
                <RefreshCw className="spinning" size={22} />
                <p>Loading disk metrics...</p>
              </div>
            ) : latestDiskByMount.length === 0 ? (
              <div className="empty-state metrics-empty">
                <HardDrive size={28} />
                <strong>No disk metrics available</strong>
                <p>Waiting for the agent to report its filesystems.</p>
              </div>
            ) : (
              <>
                <div className="disk-card-grid">
                  {latestDiskByMount.map(disk => {
                    const status = diskStatus(disk.usagePercent)
                    return (
                      <button
                        type="button"
                        key={disk.mountPoint}
                        className={`disk-card ${status} ${selectedMount === disk.mountPoint ? 'selected' : ''}`}
                        onClick={() => setSelectedMount(disk.mountPoint)}
                        aria-pressed={selectedMount === disk.mountPoint}
                      >
                        <div className="disk-card-top">
                          <span className="disk-mount">
                            <HardDrive size={16} />
                            {disk.mountPoint}
                          </span>
                          <span className={`disk-status ${status}`}>
                            {status === 'critical' ? 'CRITICAL' : status === 'warning' ? 'WARNING' : 'NORMAL'}
                          </span>
                        </div>
                        <strong className="disk-usage">{disk.usagePercent.toFixed(2)}%</strong>
                        <div className="disk-progress">
                          <span style={{ width: `${Math.min(100, Math.max(0, disk.usagePercent))}%` }} />
                        </div>
                        <div className="disk-capacity">
                          <span>{formatBytes(disk.usedBytes)} used</span>
                          <span>{formatBytes(disk.totalBytes)} total</span>
                        </div>
                        <div className="disk-card-bottom">
                          <span>{formatBytes(disk.availableBytes)} available</span>
                          <span>{disk.filesystem}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <section className="chart-panel disk-history-panel">
                  <div className="chart-heading">
                    <div>
                      <h3>Disk Utilization History · {selectedMount}</h3>
                      <p>Filesystem usage over the selected history range</p>
                    </div>
                    <select
                      className="agent-select disk-mount-select"
                      value={selectedMount}
                      onChange={event => setSelectedMount(event.target.value)}
                    >
                      {diskMounts.map(mount => (
                        <option key={mount} value={mount}>{mount}</option>
                      ))}
                    </select>
                  </div>

                  {selectedDiskHistory.length === 0 ? (
                    <div className="empty-state">
                      <p>No historical samples for this mount point.</p>
                    </div>
                  ) : (
                    <ReactECharts
                      option={diskChartOption}
                      style={{ height: 280, width: '100%' }}
                      notMerge
                      lazyUpdate
                    />
                  )}
                </section>

                <div className="metrics-footer">
                  <span>{diskMetrics.length} disk samples loaded · {latestDiskByMount.length} filesystems</span>
                  <span>Latest sample: {formatDate(latestDiskByMount.reduce((latest, item) =>
                    !latest || parseBackendDate(item.collectedAt) > parseBackendDate(latest) ? item.collectedAt : latest, ''
                  ) || null)}</span>
                </div>
              </>
            )}
          </section>

          {/* Network interfaces, throughput and history */}
          <section className="network-section">
            <div className="metrics-heading">
              <div>
                <div className="eyebrow">NETWORK PERFORMANCE</div>
                <h2>Network Monitoring</h2>
                <p>Interface throughput, packet rates, errors and dropped packets for {selectedAgent?.hostname || 'the selected agent'}.</p>
              </div>
              <div className="network-refresh-note">
                <Network size={15} />
                Samples every 30 seconds
              </div>
            </div>

            {networkMetricsError && (
              <div className="error-banner">
                <WifiOff size={17} />
                <span>Network metrics error: {networkMetricsError}</span>
                <button onClick={() => selectedAgentId && void fetchNetworkMetrics(selectedAgentId, selectedHours)}>
                  Retry
                </button>
              </div>
            )}

            {!selectedAgent ? (
              <div className="empty-state metrics-empty">
                <Network size={28} />
                <strong>No agent selected</strong>
                <p>Select an agent to view network interfaces.</p>
              </div>
            ) : networkMetricsLoading && networkMetrics.length === 0 ? (
              <div className="empty-state metrics-empty">
                <RefreshCw className="spinning" size={22} />
                <p>Loading network metrics...</p>
              </div>
            ) : latestNetworkByInterface.length === 0 ? (
              <div className="empty-state metrics-empty">
                <Network size={28} />
                <strong>No network metrics available</strong>
                <p>Waiting for the agent's next network sample. The first sample establishes counter baselines.</p>
              </div>
            ) : (
              <>
                <div className="network-summary-grid">
                  <div className="network-summary-card">
                    <span>RECEIVE RATE</span>
                    <strong>{formatNetworkRate(totalRxBytesPerSecond)}</strong>
                    <small>Across {latestNetworkByInterface.length} interfaces</small>
                  </div>
                  <div className="network-summary-card">
                    <span>TRANSMIT RATE</span>
                    <strong>{formatNetworkRate(totalTxBytesPerSecond)}</strong>
                    <small>Across {latestNetworkByInterface.length} interfaces</small>
                  </div>
                  <div className="network-summary-card">
                    <span>INTERFACES NOT UP</span>
                    <strong>{interfacesDown}</strong>
                    <small>Down or unknown state</small>
                  </div>
                  <div className="network-summary-card">
                    <span>CUMULATIVE ERRORS / DROPS</span>
                    <strong>{(totalNetworkErrors + totalNetworkDrops).toLocaleString()}</strong>
                    <small>Since interface counters were last reset</small>
                  </div>
                </div>

                <div className="network-interface-grid">
                  {latestNetworkByInterface.map(iface => (
                    <button
                      type="button"
                      key={iface.interfaceName}
                      className={`network-interface-card ${selectedInterface === iface.interfaceName ? 'selected' : ''} ${iface.operState !== 'up' ? 'not-up' : ''}`}
                      onClick={() => setSelectedInterface(iface.interfaceName)}
                      aria-pressed={selectedInterface === iface.interfaceName}
                    >
                      <div className="network-interface-top">
                        <span><Network size={16} /> {iface.interfaceName}</span>
                        <span className={`network-state ${iface.operState}`}>{iface.operState.toUpperCase()}</span>
                      </div>
                      <div className="network-rate-pair">
                        <div><small>↓ RECEIVE</small><strong>{formatNetworkRate(iface.rxBytesPerSecond)}</strong></div>
                        <div><small>↑ TRANSMIT</small><strong>{formatNetworkRate(iface.txBytesPerSecond)}</strong></div>
                      </div>
                      <div className="network-interface-meta">
                        <span>{iface.ipAddresses || 'No IP address reported'}</span>
                        <span>Index {iface.interfaceIndex}</span>
                      </div>
                      <div className="network-interface-meta">
                        <span>{formatPacketRate(iface.rxPacketsPerSecond)} RX · {formatPacketRate(iface.txPacketsPerSecond)} TX</span>
                        <span>{(iface.rxErrors + iface.txErrors)} errors · {(iface.rxDropped + iface.txDropped)} drops</span>
                      </div>
                    </button>
                  ))}
                </div>

                <section className="chart-panel network-history-panel">
                  <div className="chart-heading">
                    <div>
                      <h3>Network Throughput History · {selectedInterface}</h3>
                      <p>Receive and transmit rates; rates are calculated from counter deltas.</p>
                    </div>
                    <select
                      className="agent-select network-interface-select"
                      value={selectedInterface}
                      onChange={event => setSelectedInterface(event.target.value)}
                    >
                      {networkInterfaces.map(name => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </div>
                  {selectedNetworkHistory.length === 0 ? (
                    <div className="empty-state"><p>No historical samples for this interface.</p></div>
                  ) : (
                    <ReactECharts
                      option={networkChartOption}
                      style={{ height: 290, width: '100%' }}
                      notMerge
                      lazyUpdate
                    />
                  )}
                </section>

                <div className="metrics-footer">
                  <span>{networkMetrics.length} network samples loaded · {latestNetworkByInterface.length} interfaces</span>
                  <span>Latest sample: {formatDate(latestNetworkByInterface.reduce((latest, item) =>
                    !latest || parseBackendDate(item.collectedAt) > parseBackendDate(latest) ? item.collectedAt : latest, ''
                  ) || null)}</span>
                </div>
              </>
            )}
          </section>

            </>
          )}

          {activePage === 'alerts' && (
            <>
          {/* Alert Center */}
          <section className="alert-center-section">
            <div className="metrics-heading">
              <div>
                <div className="eyebrow">OPERATIONS & INCIDENTS</div>
                <h2><Bell size={19} /> Alert Center</h2>
                <p>Threshold-based alerts for host, filesystem, network and agent availability.</p>
              </div>
              <div className="alert-toolbar">
                <select className="agent-select" value={alertStatusFilter}
                  onChange={event => setAlertStatusFilter(event.target.value as 'ACTIVE' | 'ALL')}>
                  <option value="ACTIVE">Active alerts</option>
                  <option value="ALL">All alert history</option>
                </select>
                <button className="refresh-button" onClick={() => void fetchAlerts()}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>
            {alertsError && <div className="error-banner"><AlertTriangle size={16}/><span>{alertsError}</span></div>}
            <div className="alert-summary-row">
              <div><span>ACTIVE</span><strong>{alerts.filter(a => a.status === 'FIRING').length}</strong></div>
              <div><span>ACKNOWLEDGED</span><strong>{alerts.filter(a => a.status === 'ACKNOWLEDGED').length}</strong></div>
              <div><span>CRITICAL</span><strong>{alerts.filter(a => a.severity === 'CRITICAL' && a.status !== 'RESOLVED').length}</strong></div>
              <div><span>WARNING</span><strong>{alerts.filter(a => a.severity === 'WARNING' && a.status !== 'RESOLVED').length}</strong></div>
            </div>
            <div className="alert-event-list">
              {alerts.length === 0 ? (
                <div className="empty-state"><CheckCircle2 size={25}/><strong>No alerts in this view</strong><p>Conditions are currently within configured thresholds, or no samples have been evaluated yet.</p></div>
              ) : alerts.map(alert => (
                <article className={`alert-event-card ${alert.severity.toLowerCase()} ${alert.status.toLowerCase()}`} key={alert.id}>
                  <div className="alert-event-icon"><AlertTriangle size={17}/></div>
                  <div className="alert-event-content">
                    <div className="alert-event-title">
                      <strong>{alert.summary}</strong>
                      <span className={`alert-severity ${alert.severity.toLowerCase()}`}>{alert.severity}</span>
                      <span className={`alert-status ${alert.status.toLowerCase()}`}>{alert.status}</span>
                    </div>
                    <p>{alert.hostname} · {alert.resource} · First seen {formatDate(alert.firstSeenAt)}</p>
                    {alert.acknowledgedBy && <small>Acknowledged by {alert.acknowledgedBy}</small>}
                  </div>
                  {alert.status === 'FIRING' && (
                    <button className="alert-ack-button" onClick={() => void acknowledgeAlert(alert.id)}>Acknowledge</button>
                  )}
                </article>
              ))}
            </div>
            <details className="alert-rules-details">
              <summary>Alert rules and thresholds</summary>
              <div className="alert-rule-list">
                {alertRules.map(rule => (
                  <div className="alert-rule-row" key={rule.id}>
                    <div><strong>{rule.displayName}</strong><small>{rule.metricKey}</small></div>
                    <label>Warning
                      <input type="number" min="0" value={rule.warningThreshold}
                        onChange={event => setAlertRules(current => current.map(r => r.id === rule.id ? {...r, warningThreshold: Number(event.target.value)} : r))}
                        onBlur={event => void updateAlertRule(rule, {warningThreshold: Number(event.currentTarget.value)})}/>
                    </label>
                    <label>Critical
                      <input type="number" min="0" value={rule.criticalThreshold}
                        onChange={event => setAlertRules(current => current.map(r => r.id === rule.id ? {...r, criticalThreshold: Number(event.target.value)} : r))}
                        onBlur={event => void updateAlertRule(rule, {criticalThreshold: Number(event.currentTarget.value)})}/>
                    </label>
                    <label className="alert-rule-enabled"><input type="checkbox" checked={rule.enabled}
                      onChange={event => void updateAlertRule(rule, {enabled: event.target.checked})}/> Enabled</label>
                  </div>
                ))}
              </div>
              <small className="alert-rule-note">Threshold values are percentages for CPU, memory and disk. Network thresholds count cumulative interface errors and drops.</small>
            </details>
          </section>

            </>
          )}

          {activePage === 'kubernetes' && (
            <>
          {/* Kubernetes Monitoring */}
          <section className="kubernetes-section">
            <div className="metrics-heading">
              <div>
                <div className="eyebrow">CONTAINER ORCHESTRATION</div>
                <h2><Boxes size={19} /> Kubernetes Monitoring</h2>
                <p>Read-only cluster visibility for the separately managed Pune and MIG Kubernetes environments.</p>
              </div>
              <div className="kubernetes-toolbar">
                <select className="agent-select" value={selectedKubernetesClusterId}
                  onChange={event => setSelectedKubernetesClusterId(event.target.value)}
                  disabled={kubernetesClusters.length === 0}>
                  {kubernetesClusters.length === 0 && <option value="">No clusters registered</option>}
                  {kubernetesClusters.map(cluster => (
                    <option key={cluster.clusterId} value={cluster.clusterId}>
                      {cluster.clusterName} · {cluster.site}
                    </option>
                  ))}
                </select>
                <button className="refresh-button" onClick={() => {
                  void fetchKubernetesClusters()
                  if (selectedKubernetesClusterId) void fetchKubernetesClusterDetail(selectedKubernetesClusterId)
                }}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            {kubernetesError && <div className="error-banner"><AlertTriangle size={16}/><span>{kubernetesError}</span></div>}

            <div className="kubernetes-summary-grid">
              <div><span>REGISTERED CLUSTERS</span><strong>{kubernetesClusters.length}</strong></div>
              <div><span>ONLINE CLUSTERS</span><strong>{kubernetesClusters.filter(cluster => cluster.status === 'ONLINE').length}</strong></div>
              <div><span>READY NODES</span><strong>{kubernetesClusters.reduce((sum, cluster) => sum + cluster.readyNodeCount, 0)} / {kubernetesClusters.reduce((sum, cluster) => sum + cluster.nodeCount, 0)}</strong></div>
              <div><span>PENDING / FAILED PODS</span><strong>{kubernetesClusters.reduce((sum, cluster) => sum + cluster.pendingPodCount + cluster.failedPodCount, 0)}</strong></div>
            </div>

            {!selectedKubernetesClusterId ? (
              <div className="empty-state kubernetes-empty">
                <Boxes size={28}/>
                <strong>No Kubernetes clusters registered</strong>
                <p>Register a cluster and deploy the read-only DCC collector to start receiving cluster inventory.</p>
              </div>
            ) : kubernetesLoading && !kubernetesClusterDetail ? (
              <div className="empty-state kubernetes-empty"><RefreshCw className="spinning" size={22}/><p>Loading cluster inventory...</p></div>
            ) : kubernetesClusterDetail ? (
              <>
                <div className="kubernetes-cluster-heading">
                  <div>
                    <strong>{kubernetesClusterDetail.summary.clusterName}</strong>
                    <span>{kubernetesClusterDetail.summary.site} · {kubernetesClusterDetail.summary.kubernetesVersion || 'Version unavailable'}</span>
                  </div>
                  <div className={`kubernetes-cluster-status ${kubernetesClusterDetail.summary.status.toLowerCase()}`}>
                    <span /> {kubernetesClusterDetail.summary.status}
                  </div>
                </div>

                <div className="kubernetes-detail-metrics">
                  <div><span>NAMESPACES</span><strong>{kubernetesClusterDetail.summary.namespaceCount}</strong></div>
                  <div><span>RUNNING PODS</span><strong>{kubernetesClusterDetail.summary.runningPodCount} / {kubernetesClusterDetail.summary.podCount}</strong></div>
                  <div><span>UNHEALTHY WORKLOADS</span><strong>{kubernetesClusterDetail.summary.unhealthyWorkloadCount}</strong></div>
                  <div><span>CONTAINER RESTARTS</span><strong>{kubernetesClusterDetail.summary.totalRestarts}</strong></div>
                </div>

                <div className="kubernetes-table-panel">
                  <div className="kubernetes-table-heading">
                    <h3>Live Kubernetes Resource Metrics</h3>
                    <span>{kubernetesClusterDetail.resourceMetricsAvailable ? 'Metrics API connected' : 'Metrics API unavailable'}</span>
                  </div>
                  {!kubernetesClusterDetail.resourceMetricsAvailable ? (
                    <div className="kubernetes-metrics-unavailable">
                      <strong>Metrics Server data is not available</strong>
                      <p>{kubernetesClusterDetail.resourceMetricsError || 'The collector can still report inventory. Check the metrics.k8s.io API and collector RBAC.'}</p>
                      <small>On the cluster, check: kubectl get apiservice v1beta1.metrics.k8s.io</small>
                    </div>
                  ) : (
                    <>
                      <div className="kubernetes-resource-summary">
                        <div><span>NODES WITH METRICS</span><strong>{kubernetesClusterDetail.nodeMetrics.length}</strong></div>
                        <div><span>AVG NODE CPU</span><strong>{kubernetesClusterDetail.nodeMetrics.length ? (kubernetesClusterDetail.nodeMetrics.reduce((sum, item) => sum + item.cpuUtilizationPercent, 0) / kubernetesClusterDetail.nodeMetrics.length).toFixed(1) : '0.0'}%</strong></div>
                        <div><span>AVG NODE MEMORY</span><strong>{kubernetesClusterDetail.nodeMetrics.length ? (kubernetesClusterDetail.nodeMetrics.reduce((sum, item) => sum + item.memoryUtilizationPercent, 0) / kubernetesClusterDetail.nodeMetrics.length).toFixed(1) : '0.0'}%</strong></div>
                        <div><span>PODS WITH METRICS</span><strong>{kubernetesClusterDetail.podMetrics.length}</strong></div>
                      </div>
                      <div className="kubernetes-two-column">
                        <section className="chart-panel">
                          <div className="chart-heading"><div><h3>Kubernetes Node CPU</h3><p>Usage relative to allocatable CPU</p></div><span className="chart-unit">PERCENT</span></div>
                          {kubernetesResourceHistory.length === 0 ? <p className="kubernetes-muted">Waiting for resource metric history.</p> : <ReactECharts option={kubernetesCpuOption} style={{height:240,width:'100%'}} notMerge lazyUpdate />}
                        </section>
                        <section className="chart-panel">
                          <div className="chart-heading"><div><h3>Kubernetes Node Memory</h3><p>Usage relative to allocatable memory</p></div><span className="chart-unit">PERCENT</span></div>
                          {kubernetesResourceHistory.length === 0 ? <p className="kubernetes-muted">Waiting for resource metric history.</p> : <ReactECharts option={kubernetesMemoryOption} style={{height:240,width:'100%'}} notMerge lazyUpdate />}
                        </section>
                      </div>
                      <div className="table-wrap kubernetes-resource-table">
                        <table>
                          <thead><tr><th>POD</th><th>NAMESPACE</th><th>NODE</th><th>CPU</th><th>MEMORY</th></tr></thead>
                          <tbody>{kubernetesClusterDetail.podMetrics.slice(0, 50).map(metric => {
                            const pod = kubernetesClusterDetail.pods.find(item => item.namespace === metric.namespace && item.name === metric.name)
                            return <tr key={`${metric.namespace}/${metric.name}`}>
                              <td><strong>{metric.name}</strong></td><td>{metric.namespace}</td><td>{pod?.nodeName || '—'}</td>
                              <td>{(metric.cpuUsageMillicores / 1000).toFixed(3)} cores</td><td>{formatBytes(metric.memoryUsageBytes)}</td>
                            </tr>
                          })}</tbody>
                        </table>
                      </div>
                      <div className="metrics-footer"><span>Metrics from Kubernetes Metrics API · refresh every 30 seconds</span><span>History: {kubernetesResourceHistory.length} node samples</span></div>
                    </>
                  )}
                </div>

                <div className="kubernetes-table-panel">
                  <div className="kubernetes-table-heading"><h3>Cluster Nodes</h3><span>{kubernetesClusterDetail.nodes.length} nodes</span></div>
                  {kubernetesClusterDetail.nodes.length === 0 ? <p className="kubernetes-muted">No node data received yet.</p> : (
                    <div className="table-wrap"><table>
                      <thead><tr><th>NODE</th><th>STATUS</th><th>ROLES</th><th>CPU USED / CAPACITY</th><th>CPU %</th><th>MEMORY USED / CAPACITY</th><th>MEMORY %</th><th>KUBELET</th><th>CONDITIONS</th></tr></thead>
                      <tbody>{kubernetesClusterDetail.nodes.map(node => {
                        const usage = kubernetesClusterDetail.nodeMetrics.find(metric => metric.name === node.name)
                        return <tr key={node.name}>
                          <td><strong>{node.name}</strong><small className="kubernetes-subline">{node.osImage} · {node.architecture}</small></td>
                          <td><span className={`kubernetes-node-status ${node.ready ? 'ready' : 'not-ready'}`}>{node.ready ? 'READY' : 'NOT READY'}</span></td>
                          <td>{node.roles || 'worker'}</td>
                          <td>{usage ? `${(usage.cpuUsageMillicores / 1000).toFixed(2)} / ${(node.allocatableCpuMillicores / 1000).toFixed(2)} cores` : `${(node.capacityCpuMillicores / 1000).toFixed(2)} cores total`}</td>
                          <td>{usage ? `${usage.cpuUtilizationPercent.toFixed(1)}%` : '—'}</td>
                          <td>{usage ? `${formatBytes(usage.memoryUsageBytes)} / ${formatBytes(node.allocatableMemoryBytes)}` : formatBytes(node.capacityMemoryBytes)}</td>
                          <td>{usage ? `${usage.memoryUtilizationPercent.toFixed(1)}%` : '—'}</td>
                          <td>{node.kubeletVersion || '—'}</td>
                          <td className="kubernetes-condition-cell">{node.conditions || '—'}</td>
                        </tr>
                      })}</tbody>
                    </table></div>
                  )}
                </div>

                <div className="kubernetes-two-column">
                  <div className="kubernetes-table-panel">
                    <div className="kubernetes-table-heading"><h3>Workloads</h3><span>{kubernetesClusterDetail.workloads.length} total</span></div>
                    {kubernetesClusterDetail.workloads.length === 0 ? <p className="kubernetes-muted">No Deployment, StatefulSet or DaemonSet data.</p> : (
                      <div className="table-wrap"><table>
                        <thead><tr><th>WORKLOAD</th><th>NAMESPACE</th><th>READY</th><th>TYPE</th></tr></thead>
                        <tbody>{kubernetesClusterDetail.workloads.slice(0, 40).map(workload => (
                          <tr key={`${workload.namespace}/${workload.kind}/${workload.name}`}>
                            <td><strong>{workload.name}</strong></td><td>{workload.namespace}</td>
                            <td><span className={`kubernetes-node-status ${workload.readyReplicas >= workload.desiredReplicas ? 'ready' : 'not-ready'}`}>{workload.readyReplicas}/{workload.desiredReplicas}</span></td>
                            <td>{workload.kind}</td>
                          </tr>
                        ))}</tbody>
                      </table></div>
                    )}
                  </div>
                  <div className="kubernetes-table-panel">
                    <div className="kubernetes-table-heading"><h3>Pods requiring attention</h3><span>{kubernetesClusterDetail.pods.filter(pod => pod.phase !== 'Running' || pod.restartCount > 0).length} flagged</span></div>
                    {kubernetesClusterDetail.pods.filter(pod => pod.phase !== 'Running' || pod.restartCount > 0).length === 0 ? (
                      <p className="kubernetes-muted">No non-running or restarted pods in the latest snapshot.</p>
                    ) : (
                      <div className="table-wrap"><table>
                        <thead><tr><th>POD</th><th>NAMESPACE</th><th>PHASE</th><th>RESTARTS</th><th>REASON</th></tr></thead>
                        <tbody>{kubernetesClusterDetail.pods.filter(pod => pod.phase !== 'Running' || pod.restartCount > 0).slice(0, 40).map(pod => (
                          <tr key={`${pod.namespace}/${pod.name}`}>
                            <td><strong>{pod.name}</strong></td><td>{pod.namespace}</td><td>{pod.phase || 'Unknown'}</td><td>{pod.restartCount}</td><td>{pod.reason || '—'}</td>
                          </tr>
                        ))}</tbody>
                      </table></div>
                    )}
                  </div>
                </div>
                <section className="kubernetes-alert-panel">
                  <div className="kubernetes-table-heading">
                    <div><h3><Bell size={15}/> Kubernetes Alert Center</h3><small>Cluster-level and node resource alerts</small></div>
                    <select className="agent-select" value={kubernetesAlertFilter} onChange={event => setKubernetesAlertFilter(event.target.value as 'ACTIVE' | 'ALL')}>
                      <option value="ACTIVE">Active alerts</option><option value="ALL">Alert history</option>
                    </select>
                  </div>
                  {kubernetesAlertError && <div className="error-banner"><AlertTriangle size={15}/><span>{kubernetesAlertError}</span></div>}
                  <div className="alert-summary-row">
                    <div><span>ACTIVE</span><strong>{kubernetesAlerts.filter(alert => alert.status === 'FIRING').length}</strong></div>
                    <div><span>ACKNOWLEDGED</span><strong>{kubernetesAlerts.filter(alert => alert.status === 'ACKNOWLEDGED').length}</strong></div>
                    <div><span>CRITICAL</span><strong>{kubernetesAlerts.filter(alert => alert.severity === 'CRITICAL' && alert.status !== 'RESOLVED').length}</strong></div>
                    <div><span>WARNING</span><strong>{kubernetesAlerts.filter(alert => alert.severity === 'WARNING' && alert.status !== 'RESOLVED').length}</strong></div>
                  </div>
                  <div className="alert-event-list">
                    {kubernetesAlerts.length === 0 ? <div className="empty-state"><CheckCircle2 size={22}/><strong>No Kubernetes alerts in this view</strong><p>Rules are evaluated whenever a cluster snapshot arrives.</p></div> : kubernetesAlerts.map(alert => (
                      <article className={`alert-event-card ${alert.severity.toLowerCase()} ${alert.status.toLowerCase()}`} key={alert.id}>
                        <div className="alert-event-icon"><AlertTriangle size={16}/></div>
                        <div className="alert-event-content">
                          <div className="alert-event-title"><strong>{alert.summary}</strong><span className={`alert-severity ${alert.severity.toLowerCase()}`}>{alert.severity}</span><span className={`alert-status ${alert.status.toLowerCase()}`}>{alert.status}</span></div>
                          <p>{alert.clusterName} · {alert.site} · {alert.resource} · First seen {formatDate(alert.firstSeenAt)}</p>
                          {alert.acknowledgedBy && <small>Acknowledged by {alert.acknowledgedBy}</small>}
                        </div>
                        {alert.status === 'FIRING' && <button className="alert-ack-button" onClick={() => void acknowledgeKubernetesAlert(alert.id)}>Acknowledge</button>}
                      </article>
                    ))}
                  </div>
                  <details className="alert-rules-details">
                    <summary>Kubernetes alert rules ({kubernetesAlertRules.length})</summary>
                    <div className="alert-rule-list">
                      {kubernetesAlertRules.map(rule => <div className="alert-rule-row" key={rule.id}>
                        <div><strong>{rule.displayName}</strong><small>{rule.metricKey}</small></div>
                        <label>Warning<input type="number" min="0" step="0.1" value={rule.warningThreshold} onChange={event => setKubernetesAlertRules(current => current.map(item => item.id === rule.id ? {...item, warningThreshold:Number(event.target.value)} : item))} onBlur={event => void updateKubernetesAlertRule(rule, {warningThreshold:Number(event.currentTarget.value)})}/></label>
                        <label>Critical<input type="number" min="0" step="0.1" value={rule.criticalThreshold} onChange={event => setKubernetesAlertRules(current => current.map(item => item.id === rule.id ? {...item, criticalThreshold:Number(event.target.value)} : item))} onBlur={event => void updateKubernetesAlertRule(rule, {criticalThreshold:Number(event.currentTarget.value)})}/></label>
                        <label className="alert-rule-enabled"><input type="checkbox" checked={rule.enabled} onChange={event => void updateKubernetesAlertRule(rule, {enabled:event.target.checked})}/> Enabled</label>
                      </div>)}
                    </div>
                    <small className="alert-rule-note">Node CPU/memory thresholds are percentages. Other rules count nodes, pods or unavailable workloads. Resource metrics unavailable is disabled by default until Metrics Server is configured.</small>
                  </details>
                </section>
                <div className="metrics-footer"><span>Cluster snapshots refresh every 30 seconds</span><span>Last report: {formatDate(kubernetesClusterDetail.summary.lastReportAt)}</span></div>
              </>
            ) : (
              <div className="empty-state kubernetes-empty"><Boxes size={26}/><p>Waiting for the first cluster snapshot.</p></div>
            )}
          </section>

            </>
          )}

          {activePage === 'delivery' && (
            <>
          {/* GitLab, Zot and Argo CD delivery integrations */}
          <section className="delivery-integrations-section">
            <div className="delivery-integrations-heading">
              <div>
                <div className="eyebrow">SOFTWARE DELIVERY & SUPPLY CHAIN</div>
                <h2>Delivery Integrations</h2>
                <p>Read-only visibility into GitLab pipelines, Zot artifacts and Argo CD deployments.</p>
              </div>
              <span className="delivery-refresh-note">Auto-refresh · 30–60 seconds</span>
            </div>

            {integrationOverviewError && <div className="error-banner"><AlertTriangle size={15}/><span>{integrationOverviewError}</span></div>}

            <div className="delivery-connection-grid">
              <div className={`delivery-connection-card ${integrationOverview?.gitlabConfigured ? 'configured' : 'not-configured'}`}>
                <GitBranch size={18}/><div><strong>GitLab CE</strong><small>{integrationOverview?.gitlabConfigured ? 'Backend credentials configured' : 'Not configured'}</small></div>
              </div>
              <div className={`delivery-connection-card ${integrationOverview?.zotConfigured ? 'configured' : 'not-configured'}`}>
                <Package size={18}/><div><strong>Zot Registry</strong><small>{integrationOverview?.zotConfigured ? 'Registry endpoint configured' : 'Not configured'}</small></div>
              </div>
              <div className={`delivery-connection-card ${integrationOverview?.argocdConfigured ? 'configured' : 'not-configured'}`}>
                <Boxes size={18}/><div><strong>Argo CD</strong><small>{integrationOverview?.argocdConfigured ? 'Backend credentials configured' : 'Not configured'}</small></div>
              </div>
            </div>

            <div className="delivery-integrations-grid">
              <section className="delivery-panel gitlab-delivery-panel">
                <div className="delivery-panel-heading">
                  <div><h3><GitBranch size={16}/> GitLab Pipelines</h3><p>{gitlabProjects.length} accessible projects</p></div>
                  <select className="agent-select" value={selectedGitlabProjectId} onChange={event => setSelectedGitlabProjectId(event.target.value)} disabled={!gitlabProjects.length}>
                    {gitlabProjects.length === 0 ? <option value="">No projects</option> : gitlabProjects.map(project => <option key={project.id} value={project.id}>{project.pathWithNamespace || project.name}</option>)}
                  </select>
                </div>
                {gitlabError && <div className="delivery-inline-error">{gitlabError}</div>}
                <div className="delivery-table-wrap">
                  <table><thead><tr><th>PIPELINE</th><th>STATUS</th><th>REF</th><th>DURATION</th><th>CREATED</th></tr></thead>
                    <tbody>{gitlabPipelines.map(pipeline => (
                      <tr key={pipeline.id} className={selectedGitlabPipelineId === String(pipeline.id) ? 'delivery-selected-row' : ''} onClick={() => setSelectedGitlabPipelineId(String(pipeline.id))}>
                        <td><strong>#{pipeline.id}</strong>{pipeline.webUrl && <a className="delivery-external-link" href={pipeline.webUrl} target="_blank" rel="noreferrer" title="Open pipeline"><ExternalLink size={12}/></a>}</td>
                        <td><span className={`delivery-status ${pipeline.status.toLowerCase().replace(/_/g, '-')}`}>{pipeline.status}</span></td>
                        <td>{pipeline.ref || '—'}</td><td>{pipeline.duration == null ? '—' : `${Math.round(pipeline.duration)}s`}</td><td>{pipeline.createdAt ? formatDate(pipeline.createdAt) : '—'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  {gitlabPipelines.length === 0 && !gitlabError && <p className="delivery-empty">No pipeline data for this project.</p>}
                </div>
                <div className="delivery-jobs-heading"><strong>Pipeline jobs</strong><span>{gitlabJobs.length} jobs</span></div>
                <div className="delivery-job-list">
                  {gitlabJobs.map(job => <div className="delivery-job-row" key={job.id}>
                    <div><strong>{job.name}</strong><small>{job.stage || 'Unstaged'} · {job.duration == null ? 'Duration unavailable' : `${Math.round(job.duration)}s`}</small></div>
                    <span className={`delivery-status ${job.status.toLowerCase().replace(/_/g, '-')}`}>{job.status}</span>
                    {job.webUrl && <a className="delivery-external-link" href={job.webUrl} target="_blank" rel="noreferrer" title="Open job"><ExternalLink size={12}/></a>}
                  </div>)}
                  {gitlabJobs.length === 0 && <p className="delivery-empty">Select a pipeline to inspect its jobs.</p>}
                </div>
              </section>

              <section className="delivery-panel argocd-delivery-panel">
                <div className="delivery-panel-heading"><div><h3><Boxes size={16}/> Argo CD Applications</h3><p>{argocdApplications.length} applications reported</p></div></div>
                {argocdError && <div className="delivery-inline-error">{argocdError}</div>}
                <div className="delivery-table-wrap"><table>
                  <thead><tr><th>APPLICATION</th><th>SYNC</th><th>HEALTH</th><th>TARGET</th></tr></thead>
                  <tbody>{argocdApplications.map(app => <tr key={app.name}>
                    <td><strong>{app.name}</strong><small className="delivery-subline">{app.project || 'default'} · {app.namespace || 'namespace unknown'}</small></td>
                    <td><span className={`delivery-status ${(app.syncStatus || 'unknown').toLowerCase()}`}>{app.syncStatus || 'Unknown'}</span></td>
                    <td><span className={`delivery-status ${(app.healthStatus || 'unknown').toLowerCase()}`}>{app.healthStatus || 'Unknown'}</span></td>
                    <td title={app.revision || ''}>{app.targetRevision || '—'}</td>
                  </tr>)}</tbody>
                </table>
                {argocdApplications.length === 0 && !argocdError && <p className="delivery-empty">No Argo CD applications returned.</p>}</div>
              </section>

              <section className="delivery-panel zot-delivery-panel">
                <div className="delivery-panel-heading">
                  <div><h3><Package size={16}/> Zot Registry</h3><p>{zotRepositories.length} repositories in catalog</p></div>
                  <select className="agent-select" value={selectedZotRepository} onChange={event => setSelectedZotRepository(event.target.value)} disabled={!zotRepositories.length}>
                    {zotRepositories.length === 0 ? <option value="">No repositories</option> : zotRepositories.map(repository => <option key={repository.name} value={repository.name}>{repository.name}</option>)}
                  </select>
                </div>
                {zotError && <div className="delivery-inline-error">{zotError}</div>}
                <div className="zot-tag-list">
                  {zotTags.map(tag => <div className="zot-tag-row" key={tag.name}>
                    <div><strong>{tag.name}</strong><small>{tag.digest || 'Digest unavailable from registry HEAD'}</small></div>
                    <span className="delivery-tag-label">OCI TAG</span>
                  </div>)}
                  {zotTags.length === 0 && !zotError && <p className="delivery-empty">Select a repository to inspect available tags and image digests.</p>}
                </div>
                <small className="delivery-footnote">Registry image metadata is read-only. Production releases should be promoted and deployed using immutable digests.</small>
              </section>
            </div>
          </section>

            </>
          )}

          {activePage === 'security' && (
            <>
          {/* Supply-chain security evidence */}
          <section className="supply-chain-section">
            <div className="supply-chain-heading">
              <div>
                <div className="eyebrow">SOFTWARE SUPPLY-CHAIN SECURITY</div>
                <h2><ShieldCheck size={19}/> Supply Chain Security</h2>
                <p>Trivy vulnerability summaries, Syft SBOM fingerprints and Cosign signature verification reported by CI pipelines.</p>
              </div>
              <button className="refresh-button" onClick={() => void fetchSupplyChainReports()} disabled={supplyChainLoading}>
                <RefreshCw size={14} className={supplyChainLoading ? 'spinning' : ''}/> Refresh
              </button>
            </div>

            {supplyChainError && <div className="delivery-inline-error">{supplyChainError}</div>}

            <div className="supply-chain-summary-grid">
              <div><span>REPORTS RECEIVED</span><strong>{supplyChainOverview?.totalScans ?? '—'}</strong><small>Pipeline image scans</small></div>
              <div className="supply-chain-pass"><span>PASSED</span><strong>{supplyChainOverview?.passedScans ?? '—'}</strong><small>No critical CVEs; signature verified</small></div>
              <div className="supply-chain-warn"><span>WARNINGS</span><strong>{supplyChainOverview?.warningScans ?? '—'}</strong><small>High or unclassified findings</small></div>
              <div className="supply-chain-fail"><span>FAILED</span><strong>{supplyChainOverview?.failedScans ?? '—'}</strong><small>Critical finding or unverified signature</small></div>
              <div><span>CRITICAL CVEs</span><strong>{supplyChainOverview?.criticalVulnerabilities ?? '—'}</strong><small>Across received reports</small></div>
              <div><span>UNVERIFIED SIGNATURES</span><strong>{supplyChainOverview?.unverifiedSignatures ?? '—'}</strong><small>Signature evidence not verified</small></div>
            </div>

            <div className="supply-chain-grid">
              <section className="delivery-panel">
                <div className="delivery-panel-heading">
                  <div><h3><ShieldAlert size={16}/> Image Security Reports</h3><p>{supplyChainReports.length} recent reports · newest first</p></div>
                  <span className="delivery-refresh-note">Refresh · 30s</span>
                </div>
                <div className="delivery-table-wrap supply-chain-table-wrap">
                  <table>
                    <thead><tr><th>PROJECT / IMAGE</th><th>RESULT</th><th>CVEs C/H/M</th><th>SBOM</th><th>SIGNATURE</th><th>SCANNED</th></tr></thead>
                    <tbody>{supplyChainReports.map(report => (
                      <tr key={report.id} className={selectedSupplyChainReportId === String(report.id) ? 'delivery-selected-row' : ''} onClick={() => setSelectedSupplyChainReportId(String(report.id))}>
                        <td><strong>{report.projectPath}</strong><small className="delivery-subline">{report.imageReference}</small><small className="delivery-subline supply-chain-digest">{report.imageDigest}</small></td>
                        <td><span className={`delivery-status ${report.scanStatus.toLowerCase()}`}>{report.scanStatus}</span>{report.pipelineUrl && <a className="delivery-external-link" href={report.pipelineUrl} target="_blank" rel="noreferrer" title="Open pipeline" onClick={event => event.stopPropagation()}><ExternalLink size={12}/></a>}</td>
                        <td><strong>{report.criticalCount}/{report.highCount}/{report.mediumCount}</strong></td>
                        <td><span className="delivery-tag-label">{report.sbomFormat}</span><small className="delivery-subline">{report.sbomComponentCount} components</small></td>
                        <td><span className={`delivery-status ${report.signatureVerified ? 'passed' : 'missing'}`}>{report.signatureVerified ? 'Verified' : 'Unverified'}</span></td>
                        <td>{formatDate(report.scannedAt)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  {supplyChainReports.length === 0 && !supplyChainLoading && <p className="delivery-empty">No supply-chain reports received yet. Configure the protected GitLab pipeline job described in the feature README.</p>}
                  {supplyChainReports.length === 0 && supplyChainLoading && <p className="delivery-empty">Loading supply-chain reports…</p>}
                </div>
              </section>

              <section className="delivery-panel supply-chain-detail-panel">
                <div className="delivery-panel-heading">
                  <div><h3><FileCode2 size={16}/> Report Details</h3><p>{supplyChainReportDetail ? `Pipeline #${supplyChainReportDetail.report.pipelineId}` : 'Select a report to inspect evidence'}</p></div>
                </div>
                {supplyChainReportDetail ? (
                  <>
                    <div className="supply-chain-image-meta">
                      <strong>{supplyChainReportDetail.report.imageReference}</strong>
                      <code>{supplyChainReportDetail.report.imageDigest}</code>
                      <small>{supplyChainReportDetail.report.projectPath} · commit {supplyChainReportDetail.report.commitSha?.slice(0, 12) || 'unknown'}</small>
                    </div>
                    <div className="supply-chain-evidence-grid">
                      <div><span>SBOM COMPONENTS</span><strong>{supplyChainReportDetail.report.sbomComponentCount}</strong><small>{supplyChainReportDetail.report.sbomArtifactName}</small></div>
                      <div><span>SBOM SHA-256</span><strong className="supply-chain-hash">{supplyChainReportDetail.report.sbomDigest}</strong><small>{supplyChainReportDetail.report.sbomFormat}</small></div>
                      <div><span>TRIVY ARTIFACT</span><strong>{supplyChainReportDetail.report.trivyArtifactName}</strong><small>Scanner output retained in CI artifacts</small></div>
                      <div><span>COSIGN VERIFICATION</span><strong className={supplyChainReportDetail.report.signatureVerified ? 'supply-chain-good' : 'supply-chain-bad'}>{supplyChainReportDetail.report.signatureVerified ? 'Verified' : 'Not verified'}</strong><small>{supplyChainReportDetail.report.signatureVerificationMethod || 'Verification method not supplied'}</small></div>
                    </div>
                    {(supplyChainReportDetail.report.signerIdentity || supplyChainReportDetail.report.signatureIssuer) && <p className="supply-chain-signer">Signer: {supplyChainReportDetail.report.signerIdentity || 'Not provided'} · Issuer: {supplyChainReportDetail.report.signatureIssuer || 'Not provided'}</p>}
                    <div className="delivery-jobs-heading"><strong>Top vulnerability findings</strong><span>{supplyChainReportDetail.findings.length} shown</span></div>
                    <div className="supply-chain-findings">
                      {supplyChainReportDetail.findings.map(finding => (
                        <article key={finding.id} className="supply-chain-finding-row">
                          <div><strong>{finding.vulnerabilityId}</strong><small>{finding.packageName} · {finding.installedVersion || 'version unknown'}{finding.fixedVersion ? ` → fix ${finding.fixedVersion}` : ' · no fixed version listed'}</small><small>{finding.title || 'No vulnerability title provided'}</small></div>
                          <span className={`delivery-status ${finding.severity.toLowerCase()}`}>{finding.severity}</span>
                          {finding.primaryUrl && <a className="delivery-external-link" href={finding.primaryUrl} target="_blank" rel="noreferrer" title="Vulnerability reference"><ExternalLink size={12}/></a>}
                        </article>
                      ))}
                      {supplyChainReportDetail.findings.length === 0 && <p className="delivery-empty">No top findings were included in this report. Full Trivy output remains in the GitLab artifact.</p>}
                    </div>
                  </>
                ) : <p className="delivery-empty">Select a scan from the table to view its SBOM, signature evidence and top vulnerabilities.</p>}
              </section>
            </div>
            <small className="delivery-footnote">DCC stores scan metadata and a limited finding summary only. Full Trivy and Syft JSON artifacts remain in GitLab. PASS means zero critical findings and a verified Cosign signature; WARN means high or unknown findings; FAIL means a critical finding or an unverified signature.</small>
          </section>

            </>
          )}

          {activePage === 'overview' && (
            <>
          {/* Information panels */}
          <div className="bottom-grid">
            <section className="info-panel">
              <div className="info-icon">
                <Network size={19} />
              </div>

              <div>
                <h3>Agent communication</h3>
                <p>
                  Agents report inventory and heartbeat data
                  to the central API over HTTP.
                </p>
              </div>
            </section>

            <section className="info-panel">
              <div className="info-icon">
                <Activity size={19} />
              </div>

              <div>
                <h3>Health monitoring</h3>
                <p>
                  Agents are marked offline when heartbeats
                  are not received within the configured timeout.
                </p>
              </div>
            </section>
          </div>

            </>
          )}

          <footer className="footer">
            DevOps Command Center
            <span>·</span>
            Infrastructure monitoring
          </footer>
        </section>
      </main>
    </div>
  )
}

function StatCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string
  value: number
  detail: string
  icon: ReactNode
  tone: string
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon ${tone}`}>
          {icon}
        </div>
      </div>

      <strong className="stat-value">
        {value}
      </strong>

      <small>{detail}</small>
    </div>
  )
}

export default App