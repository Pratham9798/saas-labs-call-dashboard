import { Pool } from "pg";

// PostgreSQL connection pool for production (Neon).
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Prevent errors on idle connections from crashing the application.
pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

// Create the required tables and indexes.
export async function initializePostgres(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id BIGSERIAL PRIMARY KEY,
      run_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      type TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      call_id TEXT,
      agent_id TEXT,
      data_json TEXT NOT NULL DEFAULT '{}',
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (run_id, event_id)
    );

    CREATE INDEX IF NOT EXISTS idx_events_run
    ON events(run_id);

    CREATE INDEX IF NOT EXISTS idx_events_call
    ON events(run_id, call_id);

    CREATE INDEX IF NOT EXISTS idx_events_agent
    ON events(run_id, agent_id);

    CREATE INDEX IF NOT EXISTS idx_events_occurred
    ON events(run_id, occurred_at);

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
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (run_id, call_id)
    );

    CREATE INDEX IF NOT EXISTS idx_calls_run_status
    ON calls(run_id, status);

    CREATE INDEX IF NOT EXISTS idx_calls_run_agent
    ON calls(run_id, agent_id);

    CREATE INDEX IF NOT EXISTS idx_calls_run_queued
    ON calls(run_id, queued_at);

    CREATE TABLE IF NOT EXISTS agents (
      run_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unknown',
      last_event_at TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (run_id, agent_id)
    );

    CREATE INDEX IF NOT EXISTS idx_agents_run_status
    ON agents(run_id, status);
  `);

  console.log("PostgreSQL database initialized successfully.");
}

// Close all PostgreSQL connections gracefully.
export async function closePostgres(): Promise<void> {
  await pool.end();
}
