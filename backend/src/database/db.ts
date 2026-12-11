
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

// Database configuration
const databasePath = path.resolve(
  process.env.DB_PATH || "./data/calls.sqlite"
);

// Ensure database directory exists
fs.mkdirSync(path.dirname(databasePath), {
  recursive: true,
});

// Initialize SQLite database
export const db = new Database(databasePath);

// SQLite reliability and performance settings
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

// Store every accepted webhook event.
// (run_id, event_id) prevents duplicate events.
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    run_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    type TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    call_id TEXT,
    agent_id TEXT,
    data_json TEXT NOT NULL DEFAULT '{}',
    received_at TEXT NOT NULL DEFAULT (
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    ),
    PRIMARY KEY (run_id, event_id)
  );

  CREATE INDEX IF NOT EXISTS idx_events_run
  ON events(run_id);

  CREATE INDEX IF NOT EXISTS idx_events_call
  ON events(run_id, call_id);

  CREATE INDEX IF NOT EXISTS idx_events_agent
  ON events(run_id, agent_id);

  CREATE INDEX IF NOT EXISTS idx_events_occurred
  ON events(run_id, occurred_at);

  -- Current projected state of each call.
  CREATE TABLE IF NOT EXISTS calls (
    run_id TEXT NOT NULL,
    call_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unknown',
    agent_id TEXT,
    from_number TEXT,
    queue TEXT,
    queued_at TEXT,
    ringing_at TEXT,
    answered_at TEXT,
    ended_at TEXT,
    end_reason TEXT,
    last_event_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    ),
    PRIMARY KEY (run_id, call_id)
  );

  CREATE INDEX IF NOT EXISTS idx_calls_run_status
  ON calls(run_id, status);

  CREATE INDEX IF NOT EXISTS idx_calls_run_agent
  ON calls(run_id, agent_id);

  CREATE INDEX IF NOT EXISTS idx_calls_run_queued
  ON calls(run_id, queued_at);

  -- Latest known status of every agent.
  CREATE TABLE IF NOT EXISTS agents (
    run_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unknown',
    last_event_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    ),
    PRIMARY KEY (run_id, agent_id)
  );

  CREATE INDEX IF NOT EXISTS idx_agents_run_status
  ON agents(run_id, status);
`);

// Prepared statements for commonly used operations.
export const insertEventStatement = db.prepare(`
  INSERT OR IGNORE INTO events (
    run_id,
    event_id,
    type,
    occurred_at,
    call_id,
    agent_id,
    data_json
  )
  VALUES (
    @run_id,
    @event_id,
    @type,
    @occurred_at,
    @call_id,
    @agent_id,
    @data_json
  )
`);

export const getCallStatement = db.prepare(`
  SELECT *
  FROM calls
  WHERE run_id = ? AND call_id = ?
`);

export const getAgentStatement = db.prepare(`
  SELECT *
  FROM agents
  WHERE run_id = ? AND agent_id = ?
`);

// Close database gracefully.
export function closeDatabase(): void {
  db.close();
}
