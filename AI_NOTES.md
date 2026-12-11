# AI Usage Notes

## 1. AI Tools Used

AI assistance was used during development to help understand requirements, explore implementation approaches, debug issues, and improve code readability.

## 2. Areas Where AI Assistance Was Used

### Project Understanding
- Breaking down the take-home assignment into backend, frontend, database, and testing tasks.
- Understanding webhook processing and event-driven system requirements.
- Planning the dashboard structure and API responsibilities.

### Backend Development
- Assistance with TypeScript interfaces and event validation.
- Reviewing HMAC-SHA256 signature verification.
- Exploring duplicate event handling and out-of-order event processing.
- Debugging API responses and database queries.

### Frontend Development
- Assistance with React component structure and state management.
- Connecting dashboard views to backend APIs.
- Improving the presentation of call records and agent status cards.
- Debugging CSS layout issues.

### Documentation
- Assistance in structuring project documentation, including README and system design notes.

## 3. Verification and Testing

AI-generated suggestions were reviewed and tested against the actual implementation.

Verification included:

- Running backend TypeScript type checks.
- Building and running the frontend.
- Testing the health endpoint.
- Testing the statistics, calls, and agents APIs.
- Running the provided simulator against the webhook endpoint.

Both simulator packs passed all their checks:

| Simulator Pack | Checks Passed |
|---|---:|
| Clean | 5/5 |
| Messy | 5/5 |
| Total | 10/10 |

Messy scenarios included duplicate events, out-of-order delivery, late events, SLA boundary conditions, and unannounced agents.

## 4. Developer Review

AI assistance was used as a development aid, not as a replacement for understanding or verification.

Implementation decisions and generated suggestions were reviewed during development. The final code and behavior were tested locally using the provided simulator and dashboard.

I reviewed the event-processing flow, database projections, API behavior, and dashboard integration to understand how the components work together and how the system handles edge cases.

## 5. Limitations

The project was developed and tested locally. Any production deployment, scaling, monitoring, and security hardening beyond the assignment requirements would require additional work.