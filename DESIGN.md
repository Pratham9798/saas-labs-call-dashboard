# System Design — Live Call Center Dashboard

## 1. Overview

The Live Call Center Dashboard receives call-center events through a signed webhook, validates and processes them, maintains call and agent state, and exposes operational metrics through REST APIs.

The application has three main components:

- **Simulator:** Generates call-center events and sends them to the backend.
- **Backend:** Verifies signatures, validates events, handles duplicates and out-of-order delivery, and updates database projections.
- **Frontend:** Displays call statistics, call records, and agent availability.

The application supports SQLite for local development and PostgreSQL for production.

## 2. Architecture

```mermaid
flowchart TD
    A[Call Simulator] -->|HTTP POST + HMAC signature| B[Express Webhook API]
    B --> C[Signature Verification]
    C --> D[Event Validation]
    D --> E[Event Processor]
    E --> F{DATABASE_DRIVER}
    F -->|sqlite| G[SQLite]
    F -->|postgres| H[PostgreSQL / Neon]
    G --> I[Events, Calls, Agents]
    H --> I
    I --> J[REST APIs]
    J --> K[React + TypeScript Dashboard]
    K --> L[Overview]
    K --> M[Calls]
    K --> N[Agents]
```

The backend selects its database using `DATABASE_DRIVER`. SQLite is the default for local development. PostgreSQL is initialized when PostgreSQL mode is selected. Database modules are loaded dynamically so the unused database implementation is not initialized.

## 3. Backend and Event Processing

The backend uses Node.js, Express, and TypeScript.

### Webhook authentication

Incoming webhook requests are verified using HMAC-SHA256 and a shared secret. The signature is calculated from the raw request body and checked against the `X-Signature` header.

Invalid signatures are rejected with HTTP 401. The original request body is retained during JSON parsing so verification uses the original payload.

### Event validation

The backend validates the event structure, identifiers, event type, timestamp, and required event-specific fields.

Supported event types include:

- `call.queued`
- `call.ringing`
- `call.answered`
- `call.ended`
- `agent.status_changed`

Malformed events are rejected. Unknown event types are acknowledged and ignored.

### Duplicate event handling

Each event is uniquely identified by `(run_id, event_id)`. A database uniqueness constraint prevents the same event from being inserted more than once.

This makes webhook processing idempotent when the simulator retries deliveries.

### Out-of-order event handling

The system uses `occurred_at` rather than webhook receipt time as the source of truth.

After accepting a new event, the backend replays stored events for the affected run in occurrence-time order and rebuilds the call and agent projections. A database ordering identifier provides a deterministic tie-breaker for events with matching timestamps.

This approach handles delayed events without allowing an older event to overwrite newer state simply because it arrived later.

## 4. Database Design

The database contains three main tables:

| Table | Purpose |
|---|---|
| `events` | Stores accepted webhook event history, including event IDs, run IDs, timestamps, and payloads. |
| `calls` | Stores the reconstructed state of calls, including status, queue, caller, assigned agent, and lifecycle timestamps. |
| `agents` | Stores the latest known status and update timestamp for each agent within a run. |

Calls and agents are scoped by `run_id`, keeping simulator runs isolated.

The event history is the source of truth. The `calls` and `agents` tables are queryable projections rebuilt from that history.

Both database implementations use transactional processing to keep event storage and projected state consistent. PostgreSQL additionally uses a transaction-scoped advisory lock per run to serialize concurrent processing for the same run.

## 5. API Design

| Method | Endpoint | Responsibility |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/webhooks/calls` | Receive signed webhook events |
| GET | `/api/stats?run_id=<id>` | Retrieve aggregated statistics |
| GET | `/api/calls?run_id=<id>` | Retrieve call records |
| GET | `/api/agents?run_id=<id>` | Retrieve agent records |

The `run_id` parameter isolates data from different simulator runs.

## 6. Metrics and Time Handling

The statistics API calculates metrics from the reconstructed call and agent state.

- **Total calls:** Number of distinct calls.
- **Answered calls:** Calls with an `answered_at` timestamp, including calls that subsequently ended.
- **Abandoned calls:** Calls ended with reason `abandoned` without being answered.
- **In progress:** Answered calls that have not ended.
- **Waiting:** Queued calls that have neither been answered nor ended.
- **Average wait time:** Average time between queue and answer for answered calls with valid timestamps.
- **SLA achievement:** Percentage of answered calls meeting the 20-second threshold, calculated against answered and abandoned calls.

The simulator's latest event occurrence timestamp is used as simulated current time. This avoids relying on the server clock when calculating durations for calls that remain open.

## 7. Frontend

The frontend uses React, TypeScript, and Vite. It provides three views:

- **Overview:** Call metrics, average wait time, SLA achievement, and agent status distribution.
- **Calls:** Individual call records, status, queue, assigned agent, wait time, and duration.
- **Agents:** Agent records and their latest status.

Dashboard data refreshes automatically every three seconds. The frontend API base URL is configurable through `VITE_API_BASE_URL`, allowing the same application to run locally and against a deployed backend.

## 8. Design Trade-offs

1. **Event replay versus incremental updates:** Rebuilding projections from event history makes out-of-order processing easier to reason about and keeps state consistent with accepted events. The trade-off is additional database work as event history grows.

2. **SQLite versus PostgreSQL:** SQLite keeps local setup simple and avoids requiring a separate database service. PostgreSQL provides a more suitable shared persistent database for production and concurrent webhook processing. Supporting both requires maintaining two database implementations.

3. **Per-run serialization versus maximum concurrency:** PostgreSQL advisory locks serialize processing for the same simulator run, reducing race conditions during projection rebuilds. The trade-off is that events for one run cannot be processed concurrently, although separate runs can be processed independently.

## 9. Reliability and Error Handling

The implementation handles invalid signatures, malformed payloads, duplicate deliveries, out-of-order events, late events, empty runs, and missing agent announcements.

The simulator's clean and messy scenario packs exercise normal and edge-case behavior.

## 10. Testing Results

Both database implementations were tested using the supplied simulator:

| Database | Clean scenarios | Messy scenarios | Total |
|---|---:|---:|---:|
| SQLite | 5/5 | 5/5 | 10/10 |
| PostgreSQL (Neon) | 5/5 | 5/5 | 10/10 |
| **Total** | **10/10** | **10/10** | **20/20** |

Backend TypeScript compilation and frontend production builds also completed successfully.

## 11. Known Limitations and Future Improvements

- Rebuilding projections after each accepted event can become expensive for runs with large event histories. Incremental projection updates with periodic reconciliation could improve performance.
- Automated unit and integration test coverage could be expanded beyond the supplied simulator scenarios.
- Production deployment should be monitored for database connectivity, webhook failures, and service restarts.
- Pagination and filtering could be added to the calls and agents APIs for larger datasets.
- Authentication and role-based access control could be added if the dashboard is exposed to multiple users.

## 12. Technology Choices

- **Node.js, Express, TypeScript:** Backend API and event processing.
- **React, TypeScript, Vite:** Dashboard interface.
- **SQLite and PostgreSQL:** Local and production persistence.
- **Neon:** Managed PostgreSQL hosting.
- **HMAC-SHA256:** Webhook authentication.
- **Event history and projections:** Reliable reconstruction of call and agent state.