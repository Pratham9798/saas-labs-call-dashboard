# Live Call Center Dashboard

A real-time call center operations dashboard built with React, TypeScript, Node.js, Express, and SQLite.

The application receives call-center events through a secure webhook, processes them, maintains the latest call and agent state, and displays operational metrics through a live dashboard.

## Features

- **Live Overview:** Monitor total calls, answered calls, abandoned calls, waiting calls, and calls in progress.
- **Performance Metrics:** Track average wait time and SLA achievement.
- **Call Management:** View individual call records, caller numbers, statuses, assigned agents, wait times, and durations.
- **Agent Management:** Monitor agent availability and current status.
- **Secure Webhooks:** Verify incoming webhook requests using HMAC-SHA256 signatures.
- **Duplicate Event Handling:** Prevent duplicate events from being processed more than once.
- **Out-of-Order Event Handling:** Process events using their occurrence timestamps.
- **Automatic Refresh:** Dashboard data refreshes every three seconds.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Frontend tooling | Vite |
| Backend | Node.js, Express 5 |
| Database | SQLite, better-sqlite3 |
| Validation | Zod |
| Authentication of webhooks | HMAC-SHA256 |
| Styling | CSS |

## Project Structure

saas-labs-call-dashboard/
├── backend/
│   ├── src/
│   │   ├── database/
│   │   ├── events/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── index.ts
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   └── ...
│   └── package.json
│
├── simulator/
│   └── sim.mjs
│
├── transcripts/
├── README.md
├── DESIGN.md
└── AI_NOTES.md


## Prerequisites

- Node.js 22 or later
- npm
- Git

## Installation

Clone the repository:

git clone <https://github.com/Pratham9798/saas-labs-call-dashboard.git>
cd saas-labs-call-dashboard


Install backend dependencies:

cd backend
npm install


Install frontend dependencies:

cd ../frontend
npm install


## Environment Configuration

Create a `.env` file inside the `backend` directory.

WEBHOOK_SECRET=your-local-webhook-secret


Use the same secret when running the simulator.

Do not commit `.env` files or real secrets to version control.

## Running the Application

The backend and frontend run in separate terminal windows.

### 1. Start the Backend

cd backend
npm run dev


The backend runs at:

`http://localhost:3000`

Health check:

`http://localhost:3000/health`

### 2. Start the Frontend

Open another terminal:

cd frontend
npm run dev


Open the dashboard:

`http://localhost:5173`

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Backend health check |
| POST | `/webhooks/calls` | Receive call-center events |
| GET | `/api/stats?run_id=<run_id>` | Retrieve call statistics |
| GET | `/api/calls?run_id=<run_id>` | Retrieve call records |
| GET | `/api/agents?run_id=<run_id>` | Retrieve agent records |

## Webhook Security

Incoming webhook requests are verified using HMAC-SHA256.

The expected signature format is:

X-Signature: sha256=<hex_digest>


The signature is calculated using the raw request body and the configured shared secret.

Requests with invalid signatures are rejected. Duplicate events are handled using their event IDs.

## Running the Simulator

Run simulator commands from the project root directory.

### Clean Scenarios

node simulator/sim.mjs --url http://localhost:3000/webhooks/calls --secret your-local-webhook-secret --pack clean

### Messy Scenarios


node simulator/sim.mjs --url http://localhost:3000/webhooks/calls --secret your-local-webhook-secret --pack messy

The simulator checks scenarios including:

- Baseline call activity
- Open calls
- Skipped ringing events
- Agent status changes
- Empty runs
- Duplicate events
- Out-of-order events
- Late events after call completion
- SLA boundary conditions
- Unannounced agents

The simulator reports the expected and actual metrics for each scenario.

## Type Checking and Production Builds

### Backend

cd backend
npm run typecheck
npm run build


### Frontend

cd frontend
npm run build


## Dashboard Metrics

The dashboard provides the following metrics:

| Metric | Description |
|---|---|
| Total Calls | Number of distinct calls |
| Answered | Calls that have been answered |
| Abandoned | Calls ended without being answered |
| Waiting | Calls queued but not answered or ended |
| In Progress | Calls answered but not yet ended |
| Average Wait Time | Average queue-to-answer duration |
| SLA Achievement | Percentage of offered calls answered within the 20-second SLA threshold |

The dashboard uses the latest event timestamp within a simulator run to calculate simulated waiting durations.

## Design Documentation

See [DESIGN.md](./DESIGN.md) for architecture, event processing, database design, and implementation decisions.

See [AI_NOTES.md](./AI_NOTES.md) for information about AI-assisted development.

## License

This project was developed as part of a software engineering take-home assignment.
