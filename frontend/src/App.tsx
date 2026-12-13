
import { useEffect, useState } from "react";
import "./App.css";
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

interface DashboardStats {
  run_id: string;
  total_calls: number;
  answered: number;
  abandoned: number;
  in_progress: number;
  waiting: number;
  avg_wait_seconds: number;
  sla_percent: number;
  agents: {
    available: number;
    on_call: number;
    break: number;
    offline: number;
  };
}

interface CallRecord {
  call_id: string;
  status: string;
  agent_id: string | null;
  from_number: string | null;
  queue: string | null;
  queued_at: string | null;
  answered_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
  wait_seconds: number | null;
  duration_seconds: number | null;
}

interface AgentRecord {
  agent_id: string;
  status: string;
  last_event_at: string;
}

type Page = "Overview" | "Calls" | "Agents";

function App() {
  const [runId, setRunId] = useState("baseline-1-mxj7tb2z");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("Overview");

  async function fetchStats() {
    if (!runId.trim()) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/stats?run_id=${encodeURIComponent(runId)}`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch dashboard statistics.");
      }

      const data: DashboardStats = await response.json();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function fetchCalls() {
    if (!runId.trim()) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/calls?run_id=${encodeURIComponent(runId)}`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch call records.");
      }

      const data: { calls: CallRecord[] } = await response.json();
      setCalls(data.calls);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function fetchAgents() {
  if (!runId.trim()) return;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/agents?run_id=${encodeURIComponent(runId)}`
    );

    if (!response.ok) {
      throw new Error("Unable to fetch agent records.");
    }

    const data: { agents: AgentRecord[] } = await response.json();
    setAgents(data.agents);
  } catch (err) {
    setError(err instanceof Error ? err.message : "Something went wrong.");
  }
}

  async function refreshDashboard() {
    if (!runId.trim()) {
      setError("Please enter a run ID.");
      return;
    }

    setLoading(true);
    setError("");

    await Promise.all([fetchStats(), fetchCalls(), fetchAgents()]);

    setLoading(false);
  }

  useEffect(() => {
    refreshDashboard();

    const interval = setInterval(refreshDashboard, 3000);

    return () => clearInterval(interval);
  }, [runId]);

  const metrics = [
    { label: "Total Calls", value: stats?.total_calls ?? 0, color: "blue", icon: "☎" },
    { label: "Answered", value: stats?.answered ?? 0, color: "green", icon: "✓" },
    { label: "Abandoned", value: stats?.abandoned ?? 0, color: "red", icon: "↘" },
    { label: "Waiting", value: stats?.waiting ?? 0, color: "orange", icon: "◷" },
    { label: "In Progress", value: stats?.in_progress ?? 0, color: "purple", icon: "◉" },
  ];

  const navigation: { label: Page; icon: string }[] = [
    { label: "Overview", icon: "▦" },
    { label: "Calls", icon: "☎" },
    { label: "Agents", icon: "♙" },
  ];

  function formatDuration(seconds: number | null) {
    if (seconds === null) return "—";

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${minutes}m ${remainingSeconds}s`;
  }


  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <h2>CallCenter</h2>
            <span>LIVE OPERATIONS</span>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="sidebar-label">WORKSPACE</p>

          {navigation.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`nav-item ${page === item.label ? "active" : ""}`}
              onClick={() => setPage(item.label)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="status-dot" />
          Backend connected
          <span className="version">v1.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">WORKSPACE / {page.toUpperCase()}</p>
            <h1>
              {page === "Overview"
                ? "Live Call Dashboard"
                : page === "Calls"
                ? "Call Management"
                : "Agent Management"}
            </h1>
            <p className="subtitle">
              {page === "Overview"
                ? "Monitor your call center performance in real time."
                : page === "Calls"
                ? "View call activity and call statuses."
                : "Monitor agent availability and status."}
            </p>
          </div>

          <div className="live-indicator">
            <span className="pulse-dot" />
            LIVE
          </div>
        </header>

        <section className="run-selector">
          <div>
            <label htmlFor="runId">Simulator Run ID</label>
            <input
              id="runId"
              value={runId}
              onChange={(event) => setRunId(event.target.value)}
              placeholder="Enter simulator run ID"
            />
          </div>

          <button onClick={refreshDashboard} disabled={loading}>
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </section>

        {error && <div className="error-message">{error}</div>}

        {page === "Overview" && (
          <>
            <section className="section-heading">
              <div>
                <h2>Call Overview</h2>
                <p>Key performance indicators</p>
              </div>
              <span className="updated-label">Auto-refresh every 3 seconds</span>
            </section>

            <section className="metrics-grid">
              {metrics.map((metric) => (
                <div className="metric-card" key={metric.label}>
                  <div className="metric-top">
                    <span>{metric.label}</span>
                    <div className={`metric-icon ${metric.color}`}>
                      {metric.icon}
                    </div>
                  </div>
                  <h3>{metric.value}</h3>
                  <p>Current run statistics</p>
                </div>
              ))}
            </section>

            <section className="section-heading">
              <div>
                <h2>Performance Metrics</h2>
                <p>Customer experience and service levels</p>
              </div>
            </section>

            <section className="performance-grid">
              <div className="performance-card">
                <div className="performance-icon">◷</div>
                <div>
                  <p>Average Wait Time</p>
                  <h3>{stats?.avg_wait_seconds ?? 0} <span>seconds</span></h3>
                </div>
              </div>

              <div className="performance-card">
                <div className="performance-icon">◎</div>
                <div>
                  <p>SLA Achievement</p>
                  <h3>{stats?.sla_percent ?? 0}<span>%</span></h3>
                </div>
              </div>
            </section>

            <section className="section-heading">
              <div>
                <h2>Agent Availability</h2>
                <p>Current agent status distribution</p>
              </div>
            </section>

            <section className="agents-grid">
              {[
                { label: "Available", value: stats?.agents.available ?? 0, color: "green" },
                { label: "On Call", value: stats?.agents.on_call ?? 0, color: "blue" },
                { label: "On Break", value: stats?.agents.break ?? 0, color: "orange" },
                { label: "Offline", value: stats?.agents.offline ?? 0, color: "red" },
              ].map((agent) => (
                <div className="agent-card" key={agent.label}>
                  <div className={`agent-status ${agent.color}`} />
                  <div>
                    <p>{agent.label}</p>
                    <h3>{agent.value}</h3>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {page === "Calls" && (
          <>
            <section className="section-heading">
              <div>
                <h2>All Calls ({calls.length})</h2>
                <p>Call records for the selected simulator run</p>
              </div>
              <span className="updated-label">Auto-refresh every 3 seconds</span>
            </section>

            <div className="calls-table-wrapper">
              <table className="calls-table">
                <thead>
                  <tr>
                    <th>Call ID</th>
                    <th>Caller</th>
                    <th>Status</th>
                    <th>Agent</th>
                    <th>Queue</th>
                    <th>Wait Time</th>
                    <th>Duration</th>
                  </tr>
                </thead>

                <tbody>
                  {calls.map((call) => (
                    <tr key={call.call_id}>
                      <td className="call-id">{call.call_id.slice(-4)}</td>
                      <td>{call.from_number ?? "—"}</td>
                      <td>
                        <span className={`call-status ${call.status}`}>
                          {call.status.replace("_", " ")}
                        </span>
                      </td>
                      <td>{call.agent_id ? call.agent_id.slice(-2) : "—"}</td>
                      <td>{call.queue ?? "—"}</td>
                      <td>{formatDuration(call.wait_seconds)}</td>
                      <td>{formatDuration(call.duration_seconds)}</td>
                    </tr>
                  ))}

                  {calls.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty-state">
                        No calls found for this run.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {page === "Agents" && (
  <>
    <section className="section-heading">
      <div>
        <h2>All Agents ({agents.length})</h2>
        <p>Current agent availability and status</p>
      </div>
      <span className="updated-label">Auto-refresh every 3 seconds</span>
    </section>

    <section className="agent-details-grid">
      {agents.map((agent) => (
        <div className="agent-detail-card" key={agent.agent_id}>
          <div className="agent-detail-top">
            <div className="agent-avatar">
              {agent.agent_id.slice(-1).toUpperCase()}
            </div>

            <span className={`agent-status-badge ${agent.status}`}>
              {agent.status.replace("_", " ")}
            </span>
          </div>

          <h3>Agent {agent.agent_id.slice(-2).toUpperCase()}</h3>
          <p className="agent-id">{agent.agent_id}</p>

          <div className="agent-last-active">
            <span>Last status update</span>
            <strong>
              {new Date(agent.last_event_at).toLocaleTimeString()}
            </strong>
          </div>
        </div>
      ))}

      {agents.length === 0 && (
        <div className="empty-state">
          No agents found for this run.
        </div>
      )}
    </section>
  </>
)}

        <footer className="dashboard-footer">
          <span>CallCenter Operations Dashboard</span>
          <span>Powered by React + TypeScript + Express</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
