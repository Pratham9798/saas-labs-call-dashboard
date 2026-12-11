# System Design — Live Call Center Dashboard

## 1. Overview

The Live Call Center Dashboard is designed to receive call-center events through a webhook, process them reliably, maintain the latest state of calls and agents, and expose this information through REST APIs.

The system has three main components:

- Simulator: Generates call-center events and sends them to the backend.
- Backend: Validates, authenticates, processes, and stores incoming events.
- Frontend: Displays call statistics, call records, and agent availability.

## 2. Architecture

                 Call Simulator
                       |
                       | HTTP POST
                       | X-Signature
                       v
              Express Webhook API
                       |
                       v
              Signature Verification
                       |
                       v
                Event Validation
                       |
                       v
                Event Processor
                       |
                       v
                 SQLite Database
                  /     |      \
                 /      |       \
              Calls   Agents   Events
                 \      |       /
                  \     |      /
                   REST APIs
                       |
                       v
               React Dashboard
                       |
              -------------------
              |        |        |
           Overview  Calls   Agents
```

## 3. Backend Design

The backend is built using Node.js, Express, and TypeScript.

Its responsibilities include:

- Receiving webhook events.
- Verifying webhook signatures.
- Validating event payloads.
- Preventing duplicate event processing.
- Handling events that arrive out of order.
- Updating call and agent state.
- Providing statistics and records through REST APIs.

### 3.1 Webhook Authentication

The webhook uses HMAC-SHA256 to verify that incoming requests were generated using the shared secret.

The signature is calculated using the raw request body.

Expected header format:

`X-Signature: sha256=<hex_digest>`

Invalid signatures are rejected with HTTP 401.

The raw request body is retained during JSON parsing so that signature verification uses the original payload.

### 3.2 Event Validation

Incoming events are validated before processing.

The backend checks the event structure and required fields, including event ID, run ID, event type, and occurrence timestamp.

Malformed payloads and invalid timestamps are rejected.

Unknown event types are ignored rather than being processed as recognized events.

### 3.3 Idempotency

Each event has a unique event ID within its simulator run.

The database enforces uniqueness using the combination of `run_id` and `event_id`.

This prevents the same event from being applied multiple times when a webhook delivery is retried.

### 3.4 Out-of-Order Event Processing

The system uses occurred_at as the source of truth rather than the time at which the backend received an event. After

accepting a new event, the stored events for the affected run are replayed in occurrence-time order to rebuild the call and

agent projections. This ensures that delayed and out-of-order deliveries do not simply overwrite newer state.

## 4. Database Design

SQLite is used as the persistent storage layer through `better-sqlite3`.

The database contains three main tables.

### 4.1 Events

Stores incoming webhook events.

Important fields:

- `run_id`
- `event_id`
- `occurred_at`
- Event payload and type

A unique constraint on `(run_id, event_id)` prevents duplicate events within a run.

### 4.2 Calls

Stores the current projected state of each call.

Important fields include:

- `run_id`
- `call_id`
- `status`
- `agent_id`
- `from_number`
- `queue`
- `queued_at`
- `ringing_at`
- `answered_at`
- `ended_at`
- `end_reason`
- `last_event_at`

Calls are identified within their simulator run.

### 4.3 Agents

Stores the latest known status of each agent.

Important fields include:

- `run_id`
- `agent_id`
- `status`
- `last_event_at`

Agent status is determined from the latest `agent.status_changed` event.

An agent without a status-change event is not included in the agent status distribution.

## 5. API Design

The backend exposes the following endpoints:

| Method | Endpoint | Responsibility |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/webhooks/calls` | Receive webhook events |
| GET | `/api/stats?run_id=<id>` | Retrieve aggregated statistics |
| GET | `/api/calls?run_id=<id>` | Retrieve call records |
| GET | `/api/agents?run_id=<id>` | Retrieve agent records |

The `run_id` parameter keeps data from different simulator runs isolated.

## 6. Statistics Calculation

The statistics API calculates metrics from the stored call and agent state.

### Total Calls

The number of distinct calls in the selected run.

### Answered Calls

Calls that have an `answered_at` timestamp, including calls that have subsequently ended.

### Abandoned Calls

Calls that ended with reason `abandoned` without being answered.

### In Progress

Calls that have been answered but have not ended.

### Waiting

Calls that have been queued but have neither been answered nor ended.

### Average Wait Time

Calculated as the average difference between `answered_at` and `queued_at` for answered calls with valid queue timestamps.

The result is rounded to one decimal place.

### SLA Achievement

The SLA threshold is 20 seconds.

The percentage is calculated as:

`(Answered calls within 20 seconds / (Answered calls + Abandoned calls)) × 100`

Calls without a queue timestamp do not count as meeting the SLA.

The result is rounded to one decimal place.

## 7. Simulated Time

The simulator uses event occurrence timestamps to represent time.

For a simulator run, the latest `occurred_at` timestamp is used as the simulated current time.

This avoids depending on the actual server clock when calculating waiting durations for open calls.

## 8. Frontend Design

The frontend is built using React and TypeScript.

It contains three main dashboard views.

### Overview

Displays:

- Total calls
- Answered calls
- Abandoned calls
- Waiting calls
- Calls in progress
- Average wait time
- SLA achievement
- Agent status distribution

### Calls

Displays individual call records, including caller number, status, assigned agent, queue, wait time, and duration.

### Agents

Displays individual agents, their latest status, and the timestamp of their latest status update.

The frontend refreshes dashboard data every three seconds.

## 9. Error Handling and Reliability

The implementation handles several important webhook scenarios:

- Invalid webhook signatures
- Invalid event payloads
- Duplicate event delivery
- Out-of-order event delivery
- Late events
- Missing agent status announcements
- Empty simulator runs

Event insertion and projection updates are performed transactionally. This ensures that a processing failure does not leave

the event history and projected state partially updated.

## 10. Testing

The provided simulator includes clean and messy scenario packs.

The clean scenarios cover normal call activity, open calls, skipped ringing events, agent statuses, and empty runs.

The messy scenarios cover duplicate events, out-of-order events, late events after call completion, SLA boundary conditions, and unannounced agents.

Both simulator packs have been executed successfully, with all 10 checks passing.

## 11. Technology Decisions

SQLite: Provides persistent storage without requiring a separate database server, making the project straightforward to run locally.

Express: Provides a lightweight HTTP API and webhook endpoint.

TypeScript: Helps catch type errors and makes event structures and API responses easier to maintain.

React: Provides a component-based approach for building the dashboard.

HMAC-SHA256: Provides webhook request authentication using a shared secret.

Event storage and projections: Preserve incoming events while maintaining queryable call and agent state.

## 12. Actual Test Result

Test pack	Scenarios	Result
Clean	     5	        Passed
Messy	     5	        Passed
Total	     10	        All passed