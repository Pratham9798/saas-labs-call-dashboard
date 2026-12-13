
import { Router } from "express";
import { pool } from "../database/postgres.js";

const router = Router();

interface CallRow {
  call_id: string;
  status: string;
  agent_id: string | null;
  from_number: string | null;
  queue: string | null;
  queued_at: string | null;
  ringing_at: string | null;
  answered_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
}

interface AgentRow {
  agent_id?: string;
  status: string;
  last_event_at?: string | null;
}

router.get("/stats", async (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  try {
    // Fetch all calls belonging to this simulator run.
    const callsResult = await pool.query(
      `SELECT call_id, status, queued_at, answered_at,
              ended_at, end_reason
       FROM calls
       WHERE run_id = $1`,
      [runId]
    );

    const calls = callsResult.rows as Array<{
      call_id: string;
      status: string;
      queued_at: string | null;
      answered_at: string | null;
      ended_at: string | null;
      end_reason: string | null;
    }>;

    // Fetch the latest status of each known agent.
    const agentsResult = await pool.query(
      `SELECT status
       FROM agents
       WHERE run_id = $1`,
      [runId]
    );

    const agents = agentsResult.rows as AgentRow[];

    // The latest event timestamp acts as simulated current time.
    const latestEvent = await pool.query(
      `SELECT MAX(occurred_at) AS latest_at
       FROM events
       WHERE run_id = $1`,
      [runId]
    );

    const latestAt = latestEvent.rows[0]?.latest_at as string | null;

    const total_calls = calls.length;

    const answeredCalls = calls.filter(
      (call) => call.answered_at !== null
    );

    const abandonedCalls = calls.filter(
      (call) =>
        call.answered_at === null &&
        call.ended_at !== null &&
        call.end_reason === "abandoned"
    );

    const inProgressCalls = calls.filter(
      (call) =>
        call.answered_at !== null &&
        call.ended_at === null
    );

    const waitingCalls = calls.filter(
      (call) =>
        call.answered_at === null &&
        call.ended_at === null
    );

    // Calculate wait time only when both timestamps are available.
    const answeredWaits = answeredCalls
      .filter(
        (call) =>
          call.queued_at !== null &&
          call.answered_at !== null
      )
      .map(
        (call) =>
          (new Date(call.answered_at!).getTime() -
            new Date(call.queued_at!).getTime()) /
          1000
      )
      .filter((wait) => wait >= 0);

    const avg_wait_seconds =
      answeredWaits.length > 0
        ? Number(
            (
              answeredWaits.reduce((sum, wait) => sum + wait, 0) /
              answeredWaits.length
            ).toFixed(1)
          )
        : 0;

    // SLA denominator includes all answered and abandoned calls.
    // An answered call without a queue timestamp cannot meet the SLA.
    const offeredCalls = answeredCalls.length + abandonedCalls.length;

    const withinSla = answeredWaits.filter(
      (wait) => wait <= 20
    ).length;

    const sla_percent =
      offeredCalls > 0
        ? Number(((withinSla / offeredCalls) * 100).toFixed(1))
        : 0;

    const agentCounts = {
      available: 0,
      on_call: 0,
      break: 0,
      offline: 0,
    };

    for (const agent of agents) {
      if (Object.hasOwn(agentCounts, agent.status)) {
        agentCounts[agent.status as keyof typeof agentCounts]++;
      }
    }

    res.json({
      run_id: runId,
      total_calls,
      answered: answeredCalls.length,
      abandoned: abandonedCalls.length,
      in_progress: inProgressCalls.length,
      waiting: waitingCalls.length,
      avg_wait_seconds,
      sla_percent,
      agents: agentCounts,
    });
  } catch (error) {
    console.error("Failed to fetch dashboard stats:", error);
    res.status(500).json({ error: "Failed to fetch dashboard stats" });
  }
});

// Get individual call records for the Calls page.
router.get("/calls", async (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  try {
    // Find the latest event time for this simulator run.
    const latestEvent = await pool.query(
      `SELECT MAX(occurred_at) AS latest_at
       FROM events
       WHERE run_id = $1`,
      [runId]
    );

    const latestAt = latestEvent.rows[0]?.latest_at as string | null;

    const simulatedNow = latestAt
      ? new Date(latestAt).getTime()
      : Date.now();

    // Fetch all calls for this run.
    const callsResult = await pool.query(
      `SELECT
        call_id,
        status,
        agent_id,
        from_number,
        queue,
        queued_at,
        ringing_at,
        answered_at,
        ended_at,
        end_reason
       FROM calls
       WHERE run_id = $1
       ORDER BY queued_at DESC`,
      [runId]
    );

    const calls = callsResult.rows as CallRow[];

    const result = calls.map((call) => {
      const startTime = call.queued_at
        ? new Date(call.queued_at).getTime()
        : null;

      const endTime = call.ended_at
        ? new Date(call.ended_at).getTime()
        : simulatedNow;

      const waitSeconds =
        startTime !== null && call.answered_at
          ? Math.max(
              0,
              Math.round(
                (new Date(call.answered_at).getTime() - startTime) / 1000
              )
            )
          : startTime !== null && !call.ended_at
            ? Math.max(0, Math.floor((simulatedNow - startTime) / 1000))
            : null;

      const durationSeconds =
        call.answered_at && endTime !== null
          ? Math.max(
              0,
              Math.floor(
                (endTime - new Date(call.answered_at).getTime()) / 1000
              )
            )
          : null;

      return {
        ...call,
        wait_seconds: waitSeconds,
        duration_seconds: durationSeconds,
      };
    });

    res.json({
      run_id: runId,
      total: result.length,
      calls: result,
    });
  } catch (error) {
    console.error("Failed to fetch calls:", error);
    res.status(500).json({ error: "Failed to fetch calls" });
  }
});

router.get("/agents", async (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  try {
    const result = await pool.query(
      `SELECT agent_id, status, last_event_at
       FROM agents
       WHERE run_id = $1
       ORDER BY agent_id ASC`,
      [runId]
    );

    const agents = result.rows;

    res.json({
      run_id: runId,
      total: agents.length,
      agents,
    });
  } catch (error) {
    console.error("Failed to fetch agents:", error);
    res.status(500).json({ error: "Failed to fetch agents" });
  }
});

export default router;
