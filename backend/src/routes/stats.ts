
import { Router } from "express";
import { db } from "../database/db.js";

const router = Router();

interface CallRow {
  call_id: string;
  status: string;
  queued_at: string | null;
  answered_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
}

interface AgentRow {
  status: string;
}

router.get("/stats", (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  // Fetch all calls belonging to this simulator run.
  const calls = db
    .prepare(
      `SELECT call_id, status, queued_at, answered_at,
              ended_at, end_reason
       FROM calls
       WHERE run_id = ?`
    )
    .all(runId) as CallRow[];

  // Fetch the latest status of each known agent.
  const agents = db
    .prepare(
      `SELECT status
       FROM agents
       WHERE run_id = ?`
    )
    .all(runId) as AgentRow[];

  // The latest event timestamp acts as simulated current time.
  const latestEvent = db
    .prepare(
      `SELECT MAX(occurred_at) AS latest_at
       FROM events
       WHERE run_id = ?`
    )
    .get(runId) as { latest_at: string | null };

  const simulatedNow = latestEvent.latest_at
    ? new Date(latestEvent.latest_at).getTime()
    : null;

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
    if (agent.status in agentCounts) {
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
});

// Get individual call records for the Calls page.
router.get("/calls", (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  // Find the latest event time for this simulator run.
  const latestEvent = db
    .prepare(
      `SELECT MAX(occurred_at) AS latest_at
       FROM events
       WHERE run_id = ?`
    )
    .get(runId) as { latest_at: string | null };

  const simulatedNow = latestEvent.latest_at
    ? new Date(latestEvent.latest_at).getTime()
    : Date.now();

  // Fetch all calls for this run.
  const calls = db
    .prepare(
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
       WHERE run_id = ?
       ORDER BY queued_at DESC`
    )
    .all(runId) as Array<{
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
    }>;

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
});

router.get("/agents", (req, res) => {
  const runId = req.query.run_id;

  if (typeof runId !== "string" || !runId.trim()) {
    res.status(400).json({
      error: "run_id query parameter is required",
    });
    return;
  }

  const agents = db.prepare(
    `SELECT agent_id, status, last_event_at
     FROM agents
     WHERE run_id = ?
     ORDER BY agent_id ASC`
  ).all(runId);

  res.json({
    run_id: runId,
    total: agents.length,
    agents,
  });
});

export default router;
