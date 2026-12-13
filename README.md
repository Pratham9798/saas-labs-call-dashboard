# Live Call Center Dashboard

A real-time call center operations dashboard built with React, TypeScript, Node.js, Express, SQLite, and PostgreSQL.

The application receives call-center events through a secure webhook, processes and reconstructs call and agent states, stores event history, and displays operational metrics through a dashboard that refreshes automatically.

## Features

- **Live Overview:** Monitor total calls, answered calls, abandoned calls, waiting calls, and calls in progress.
- **Performance Metrics:** Track average wait time and SLA achievement.
- **Call Management:** View individual call records, caller numbers, statuses, assigned agents, wait times, and durations.
- **Agent Management:** Monitor agent availability and current status.
- **Secure Webhooks:** Verify incoming webhook requests using HMAC-SHA256 signatures.
- **Duplicate Event Handling:** Prevent duplicate events from being processed more than once.
- **Out-of-Order Event Handling:** Reconstruct state using event occurrence timestamps.
- **Persistent Storage:** Support both SQLite for local development and PostgreSQL for production.
- **Automatic Refresh:** Dashboard data refreshes every three seconds.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, TypeScript |
| Frontend tooling | Vite |
| Backend | Node.js, Express 5 |
| Local database | SQLite, better-sqlite3 |
| Production database | PostgreSQL |
| PostgreSQL client | node-postgres (`pg`) |
| Validation | Zod |
| Webhook security | HMAC-SHA256 |
| Styling | CSS |
| Backend hosting | Render |
| PostgreSQL hosting | Neon |

## Project Structure

saas-labs-call-dashboard/
├── backend/
│   ├── src/
│   │   ├── database/
│   │   │   ├── db.ts
│   │   │   └── postgres.ts
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── index.ts
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   └── package.json
├── simulator/
│   └── sim.mjs
├── transcripts/
├── README.md
├── DESIGN.md
└── AI_NOTES.md

## Prerequisites

- Node.js 22 or later
- npm
- Git
- A PostgreSQL database (only when using PostgreSQL mode)

## Installation

Clone the repository:

git clone https://github.com/Pratham9798/saas-labs-call-dashboard.git
cd saas-labs-call-dashboard

Install backend dependencies:

cd backend
npm install

Install frontend dependencies:

cd ../frontend
npm install

## Environment Configuration

Create a local environment file using the example:

cd backend
cp .env.example .env

Configure the following variables:

| Variable | Description |
|---|---|
| `DATABASE_DRIVER` | Database selection: `sqlite` or `postgres` |
| `DB_PATH` | SQLite database file path |
| `DATABASE_URL` | PostgreSQL connection string |
| `WEBHOOK_SECRET` | Shared secret used for webhook signature verification |
| `PORT` | Backend server port |

### SQLite (Local Development)

DATABASE_DRIVER=sqlite
DB_PATH=./data/calls.sqlite
WEBHOOK_SECRET=replace-with-your-local-secret
PORT=3000

SQLite is the default database mode.

### PostgreSQL (Production)

DATABASE_DRIVER=postgres
DATABASE_URL=your-postgresql-connection-string
WEBHOOK_SECRET=your-production-webhook-secret
PORT=3000

Use the PostgreSQL connection string supplied by your database provider. Keep credentials private.

**Never commit `.env` files, database credentials, or real webhook secrets.**

## Running the Application Locally

The backend and frontend run in separate terminals.

### 1. Start the Backend

cd backend
npm run dev

Backend URL:

`http://localhost:3000`

Health check:

`http://localhost:3000/health`

### 2. Start the Frontend

Open another terminal:

cd frontend
npm run dev

Dashboard URL:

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

The expected signature header is:

X-Signature: sha256=<hex_digest>


The signature is calculated using the raw request body and the configured shared secret.

Requests with invalid signatures are rejected. Duplicate events are identified using their event IDs and run IDs.

## Running the Simulator

Run simulator commands from the project root.

### Clean Scenarios

node simulator/sim.mjs \
  --url http://localhost:3000/webhooks/calls \
  --secret "your-local-webhook-secret" \
  --pack clean \
  --stats-url http://localhost:3000/api/stats

### Messy Scenarios

node simulator/sim.mjs \
  --url http://localhost:3000/webhooks/calls \
  --secret "your-local-webhook-secret" \
  --pack messy \
  --stats-url http://localhost:3000/api/stats


The simulator covers:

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

### Verified Test Results

The following results were obtained during local development:

| Database | Clean scenarios | Messy scenarios | Total |
|---|---:|---:|---:|
| SQLite | 5/5 | 5/5 | 10/10 |
| Neon PostgreSQL | 5/5 | 5/5 | 10/10 |
| **Overall** | **10/10** | **10/10** | **20/20** |

All tested scenarios passed with zero incorrect metrics and zero delivery problems.

## Type Checking and Production Builds

### Backend

cd backend
npm run typecheck
npm run build


Start the compiled backend:

npm start


### Frontend

cd frontend
npm run build


The production frontend output is generated in `frontend/dist`.

Note: The `npm test` script is currently a placeholder. The simulator packs above were used for functional verification.

## Deployment

The backend is configured for deployment on Render, with Neon PostgreSQL used for persistent production storage.

Backend URL:

`https://saas-labs-call-dashboard.onrender.com`

Webhook URL:

`https://saas-labs-call-dashboard.onrender.com/webhooks/calls`

The deployed backend requires these environment variables:

- `DATABASE_DRIVER=postgres`
- `DATABASE_URL`
- `WEBHOOK_SECRET`

The frontend deployment must use the backend URL as its `VITE_API_BASE_URL`.

## Dashboard Metrics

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

See [DESIGN.md](./DESIGN.md) for architecture, event processing, database design, trade-offs, and future improvements.

See [AI_NOTES.md](./AI_NOTES.md) for information about AI-assisted development.

## Development Time

Development and debugging took more than two hours, including implementation, database integration, testing, and deployment preparation.

## License

This project was developed as part of a software engineering take-home assignment.
