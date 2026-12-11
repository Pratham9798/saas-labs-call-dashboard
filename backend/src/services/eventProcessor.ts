import {
  db,
  insertEventStatement,
} from "../database/db.js";

type SupportedEventType =
  | "call.queued"
  | "call.ringing"
  | "call.answered"
  | "call.ended"
  | "agent.status_changed";

const SUPPORTED_EVENTS = new Set<string>([
  "call.queued",
  "call.ringing",
  "call.answered",
  "call.ended",
  "agent.status_changed",
]);

const AGENT_STATUSES = new Set([
  "available",
  "on_call",
  "break",
  "offline",
]);

interface IncomingEvent {
  event_id: string;
  run_id: string;
  type: string;
  occurred_at: string;
  call_id?: string;
  agent_id?: string;
  data?: Record<string, unknown>;
}

interface CallState {
  run_id: string;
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
  last_event_at: string;
}

interface AgentState {
  run_id: string;
  agent_id: string;
  status: string;
  last_event_at: string;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateEvent(
  payload: unknown
): { valid: true; event: IncomingEvent } | { valid: false; message: string } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, message: "Request body must be a JSON object" };
  }

  const event = payload as Record<string, unknown>;

  if (
    !isNonEmptyString(event.event_id) ||
    !isNonEmptyString(event.run_id) ||
    !isNonEmptyString(event.type) ||
    !isNonEmptyString(event.occurred_at)
  ) {
    return { valid: false, message: "Missing required event fields" };
  }

  if (Number.isNaN(Date.parse(event.occurred_at))) {
    return { valid: false, message: "Invalid occurred_at timestamp" };
  }

  // Unknown event types are acknowledged but ignored.
  if (!SUPPORTED_EVENTS.has(event.type)) {
    return {
      valid: true,
      event: event as unknown as IncomingEvent,
    };
  }

  const data =
    event.data && typeof event.data === "object" && !Array.isArray(event.data)
      ? (event.data as Record<string, unknown>)
      : {};

  if (event.type.startsWith("call.") && !isNonEmptyString(event.call_id)) {
    return { valid: false, message: "call_id is required" };
  }

  if (event.type === "call.queued") {
    if (!isNonEmptyString(data.from) || !isNonEmptyString(data.queue)) {
      return { valid: false, message: "data.from and data.queue are required" };
    }
  }

    if (
    event.type === "call.answered" ||
    event.type === "call.ringing"
  ) {
    if (!isNonEmptyString(event.agent_id)) {
      return { valid: false, message: "agent_id is required" };
    }
  }

  if (event.type === "call.ended") {
    if (!["completed", "abandoned"].includes(String(data.reason))) {
      return { valid: false, message: "Invalid call end reason" };
    }
  }

  if (event.type === "agent.status_changed") {
    if (
      !isNonEmptyString(event.agent_id) ||
      !isNonEmptyString(data.name) ||
      !AGENT_STATUSES.has(String(data.status))
    ) {
      return {
        valid: false,
        message: "agent_id, data.name and a valid data.status are required",
      };
    }
  }

  return {
    valid: true,
    event: {
      ...event,
      data,
    } as unknown as IncomingEvent,
  };
}

/**
 * Rebuilds the current state from the stored events.
 * Sorting by occurred_at makes late and out-of-order delivery safe.
 */
function rebuildRunState(runId: string): void {
  const events = db
    .prepare(
      `SELECT rowid, * FROM events
       WHERE run_id = ?
       ORDER BY occurred_at ASC, rowid ASC`
    )
    .all(runId) as Array<{
      rowid: number;
      event_id: string;
      type: SupportedEventType;
      occurred_at: string;
      call_id: string | null;
      agent_id: string | null;
      data_json: string;
    }>;

  const calls = new Map<string, CallState>();
  const agents = new Map<string, AgentState>();

  for (const event of events) {
    const data = JSON.parse(event.data_json) as Record<string, unknown>;
    const time = event.occurred_at;

    if (event.type === "agent.status_changed" && event.agent_id) {
      agents.set(event.agent_id, {
        run_id: runId,
        agent_id: event.agent_id,
        status: String(data.status),
        last_event_at: time,
      });
      continue;
    }

    if (!event.call_id) continue;

    let call = calls.get(event.call_id);

    if (!call) {
      call = {
        run_id: runId,
        call_id: event.call_id,
        status: "unknown",
        agent_id: null,
        from_number: null,
        queue: null,
        queued_at: null,
        ringing_at: null,
        answered_at: null,
        ended_at: null,
        end_reason: null,
        last_event_at: time,
      };
      calls.set(event.call_id, call);
    }

    call.last_event_at = time;

    switch (event.type) {
      case "call.queued":
        call.status = "queued";
        call.from_number = String(data.from);
        call.queue = String(data.queue);
        call.queued_at = time;
        break;

      case "call.ringing":
        call.ringing_at = time;

        if (call.status === "queued") {
          call.status = "ringing";
        }
        break;

      case "call.answered":
        call.status = "answered";
        call.agent_id = event.agent_id;
        call.answered_at = time;

        break;

      case "call.ended":
        call.status =
          data.reason === "abandoned" ? "abandoned" : "completed";
        call.ended_at = time;
        call.end_reason = String(data.reason);

        break;
    }
  }

  db.prepare("DELETE FROM calls WHERE run_id = ?").run(runId);
  db.prepare("DELETE FROM agents WHERE run_id = ?").run(runId);

  const insertCall = db.prepare(`
    INSERT INTO calls (
      run_id, call_id, status, agent_id, from_number, queue,
      queued_at, ringing_at, answered_at, ended_at,
      end_reason, last_event_at
    )
    VALUES (
      @run_id, @call_id, @status, @agent_id, @from_number, @queue,
      @queued_at, @ringing_at, @answered_at, @ended_at,
      @end_reason, @last_event_at
    )
  `);

  const insertAgent = db.prepare(`
    INSERT INTO agents (
      run_id, agent_id, status, last_event_at
    )
    VALUES (
      @run_id, @agent_id, @status, @last_event_at
    )
  `);

  for (const call of calls.values()) {
    insertCall.run(call);
  }

  for (const agent of agents.values()) {
    insertAgent.run(agent);
  }
}

const saveEventTransaction = db.transaction((event: IncomingEvent) => {
  const result = insertEventStatement.run({
    run_id: event.run_id,
    event_id: event.event_id,
    type: event.type,
    occurred_at: event.occurred_at,
    call_id: event.call_id ?? null,
    agent_id: event.agent_id ?? null,
    data_json: JSON.stringify(event.data ?? {}),
  });

  // Duplicate event: don't process it again.
  if (result.changes === 0) {
    return { duplicate: true };
  }

  rebuildRunState(event.run_id);

  return { duplicate: false };
});

/**
 * Main function called by the webhook route.
 */
export function processWebhookEvent(payload: unknown): {
  success: boolean;
  status: number;
  message: string;
} {
  const validation = validateEvent(payload);

  if (!validation.valid) {
    return {
      success: false,
      status: 400,
      message: validation.message,
    };
  }

  const event = validation.event;

  if (!SUPPORTED_EVENTS.has(event.type)) {
    return {
      success: true,
      status: 200,
      message: "Unknown event ignored",
    };
  }

  try {
    const result = saveEventTransaction(event);

    return {
      success: true,
      status: 200,
      message: result.duplicate ? "Duplicate event ignored" : "Event accepted",
    };
  } catch (error) {
    console.error("Failed to process webhook event:", error);

    return {
      success: false,
      status: 500,
      message: "Failed to process event",
    };
  }
}