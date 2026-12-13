import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createHash } from "node:crypto";
import webhookRouter from "./routes/webhook.js";


dotenv.config({ path: ".env" });

const diagnosticSecret = process.env.WEBHOOK_SECRET ?? "";
console.log("[TEMP] Secret length:", diagnosticSecret.length);
console.log(
  "[TEMP] Secret fingerprint:",
  createHash("sha256").update(diagnosticSecret).digest("hex")
);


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

async function startServer() {
  const databaseDriver = process.env.DATABASE_DRIVER || "sqlite";

  if (databaseDriver === "postgres") {
    const { initializePostgres } = await import(
      "./database/postgres.js"
    );
    await initializePostgres();

    const { default: statsRouter } = await import(
      "./routes/postgresStats.js"
    );
    app.use("/api", statsRouter);

    console.log("Using PostgreSQL database.");
  } else if (databaseDriver === "sqlite") {
    // Importing this module initializes the SQLite database.
    await import("./database/db.js");

    const { default: statsRouter } = await import(
      "./routes/stats.js"
    );
    app.use("/api", statsRouter);

    console.log("Using SQLite database.");
  } else {
    throw new Error(`Unsupported DATABASE_DRIVER: ${databaseDriver}`);
  }

  app.use("/webhooks", webhookRouter);

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
