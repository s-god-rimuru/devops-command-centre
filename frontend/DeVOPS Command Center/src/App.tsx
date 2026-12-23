import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import axios from 'axios'
import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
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

function formatDate(value: string | null) {
  if (!value) return 'Never'
  return new Date(value).toLocaleString()
}

type HeartbeatHealth = 'HEALTHY' | 'DELAYED' | 'OFFLINE' | 'UNKNOWN'

function getHeartbeatHealth(agent: Agent): HeartbeatHealth {
  if (agent.status === 'OFFLINE') return 'OFFLINE'
  if (!agent.lastHeartbeatAt) return 'UNKNOWN'

  const heartbeatTime = new Date(agent.lastHeartbeatAt).getTime()
  if (Number.isNaN(heartbeatTime)) return 'UNKNOWN'

  const ageSeconds = Math.max(0, (Date.now() - heartbeatTime) / 1000)

  if (ageSeconds > 90) return 'OFFLINE'
  if (ageSeconds > 45) return 'DELAYED'
  return 'HEALTHY'
}

function formatHeartbeatAge(value: string | null) {
  if (!value) return 'No heartbeat received'

  const timestamp = new Date(value).getTime()
  if (Number.isNaN(timestamp)) return 'Invalid heartbeat time'

  const ageSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))

  if (ageSeconds < 60) return `${ageSeconds}s ago`
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m ago`
  if (ageSeconds < 86400) return `${Math.floor(ageSeconds / 3600)}h ago`
  return `${Math.floor(ageSeconds / 86400)}d ago`
}

function App() {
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
      if (!current || new Date(metric.collectedAt) > new Date(current.collectedAt)) {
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
      new Date(metric.collectedAt).toLocaleTimeString()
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
        color: '#8190aa',
        fontSize: 10,
      },
      axisLine: {
        lineStyle: { color: '#293750' },
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: {
        color: '#8190aa',
        formatter: '{value}%',
        fontSize: 10,
      },
      splitLine: {
        lineStyle: { color: '#202c41' },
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
  }), [metrics, chartTimes])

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
        color: '#8190aa',
        fontSize: 10,
      },
      axisLine: {
        lineStyle: { color: '#293750' },
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: {
        color: '#8190aa',
        formatter: '{value}%',
        fontSize: 10,
      },
      splitLine: {
        lineStyle: { color: '#202c41' },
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
  }), [metrics, chartTimes])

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
        new Date(metric.collectedAt).toLocaleTimeString()
      ),
      axisLabel: { color: '#8190aa', fontSize: 10 },
      axisLine: { lineStyle: { color: '#293750' } },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: '#8190aa', formatter: '{value}%', fontSize: 10 },
      splitLine: { lineStyle: { color: '#202c41' } },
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
  }), [selectedDiskHistory, selectedMount])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Boxes size={23} />
          </div>

          <div>
            <strong>DCC</strong>
            <span>DEVOPS COMMAND CENTER</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <div className="nav-item active">
          <Activity size={18} />
          <span>Overview</span>
        </div>

        <div className="nav-item">
          <Server size={18} />
          <span>Agents</span>
          <span className="nav-count">{agents.length}</span>
        </div>

        <div className="sidebar-bottom">
          <div className="connection-indicator">
            <span className="connection-dot" />

            <div>
              <strong>API Connection</strong>
              <small>
                {error ? 'Connection issue' : 'Monitoring active'}
              </small>
            </div>
          </div>

          <small className="version">
            DCC · Agent Monitor v0.1
          </small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> Overview
          </div>

          <div className="topbar-right">
            <span className="live-label">
              <span /> LIVE MONITORING
            </span>
            <div className="avatar">D</div>
          </div>
        </header>

        <section className="page-content">
          {/* Page heading */}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                INFRASTRUCTURE MONITORING
              </div>

              <h1>Overview</h1>

              <p>
                Monitor your connected infrastructure and agent health.
              </p>
            </div>

            <button
              className="refresh-button"
              onClick={() => {
                void fetchAgents(true)

                if (selectedAgentId) {
                  void fetchMetrics(selectedAgentId, selectedHours)
                  void fetchDiskMetrics(selectedAgentId, selectedHours)
                }
              }}
              disabled={refreshing}
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'spinning' : ''}
              />
              Refresh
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
                    !latest || new Date(item.collectedAt) > new Date(latest) ? item.collectedAt : latest, ''
                  ) || null)}</span>
                </div>
              </>
            )}
          </section>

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