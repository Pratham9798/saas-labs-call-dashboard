
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import webhookRouter from "./routes/webhook.js";
import statsRouter from "./routes/stats.js";

dotenv.config({ path: ".env" });

interface RequestWithRawBody extends express.Request {
  rawBody?: Buffer;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());

// Preserve raw body for webhook signature verification.
app.use(
  express.json({
    verify: (req, _res, buffer) => {
      (req as RequestWithRawBody).rawBody = Buffer.from(buffer);
    },
  })
);

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "saas-labs-call-dashboard",
  });
});

// API routes
app.use("/webhooks", webhookRouter);
app.use("/api", statsRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
