# AI Usage Notes

## 1. AI Tools Used

ChatGPT was used as a development assistant throughout this assignment to understand requirements, explore implementation approaches, troubleshoot errors, review code, and improve documentation.

## 2. Areas Where AI Assistance Was Used

ChatGPT assisted with:

- Understanding the assignment requirements and breaking the work into manageable tasks.
- Designing the backend architecture and database structure.
- Implementing webhook processing, signature verification, duplicate-event handling, and out-of-order event processing.
- Setting up SQLite for local development and PostgreSQL for persistent production storage.
- Connecting the React frontend to the backend APIs.
- Debugging TypeScript errors and resolving build issues.
- Preparing the README, DESIGN document, and testing instructions.

All suggested changes were reviewed and tested during development.

## 3. Examples of AI Suggestions That Were Incorrect

### Example 1: Incorrect simulator statistics URL

An initially suggested simulator command used an incorrect statistics endpoint. This caused response parsing errors because the simulator was not receiving the expected JSON response.

I investigated the issue, checked the simulator's expected endpoint, and corrected the command to use the complete `/api/stats` URL.

### Example 2: Incorrect TypeScript dynamic import approach

An earlier suggested implementation for selecting the database-specific webhook processor caused a TypeScript compilation error. The imported module types did not expose the processor function as expected.

I reviewed the compiler error and changed the implementation to use explicit dynamic import branches for SQLite and PostgreSQL. The backend build passed after the correction.

These examples reinforced the importance of checking AI-generated suggestions against actual compiler output, application behaviour, and test results.

## 4. Developer Contribution

One area I worked on was the frontend-to-backend API integration.

I updated the frontend API configuration to use an environment variable (`VITE_API_BASE_URL`) with a localhost fallback. This allows the same frontend code to communicate with the local backend during development and the deployed backend in production.

I also reviewed the integration and verified that the frontend production build completed successfully.

The implementation was developed with ChatGPT assistance, and I reviewed and tested the resulting changes.

## 5. Verification and Testing

The implementation was tested using the assignment's clean and messy simulator packs against both database configurations.

| Configuration | Clean pack | Messy pack | Total |
|---|---:|---:|---:|
| SQLite | 5/5 | 5/5 | 10/10 |
| PostgreSQL | 5/5 | 5/5 | 10/10 |
| **Overall** | **10/10** | **10/10** | **20/20** |

Backend and frontend production builds also completed successfully.

## 6. Developer Review

AI assistance was used as a development aid rather than as a replacement for testing and reviewing the implementation. Suggestions were checked against actual build output, simulator results, and application behaviour.

## 7. Limitations

The project was developed with AI assistance and tested locally against SQLite and a Neon PostgreSQL database. Production deployment, monitoring, and operational behaviour should be verified separately before submission.
