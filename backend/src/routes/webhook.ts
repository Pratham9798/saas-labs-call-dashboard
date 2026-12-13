import { Router } from "express";
import { verifySignature } from "../middleware/verifySignature.js";

const router = Router();

// Receive and process call-center webhook events.
router.post("/calls", verifySignature, async (req, res) => {
  try {
    const databaseDriver = process.env.DATABASE_DRIVER || "sqlite";

    if (databaseDriver === "postgres") {
      const { processPostgresWebhookEvent } = await import(
        "../services/postgresEventProcessor.js"
      );

      const result = await processPostgresWebhookEvent(req.body);

      res.status(result.status).json({
        success: result.success,
        message: result.message,
      });

      return;
    }

    if (databaseDriver === "sqlite") {
      const { processWebhookEvent } = await import(
        "../services/eventProcessor.js"
      );

      const result = processWebhookEvent(req.body);

      res.status(result.status).json({
        success: result.success,
        message: result.message,
      });

      return;
    }

    res.status(500).json({
      success: false,
      message: "Unsupported database driver",
    });
  } catch (error) {
    console.error("Webhook processing failed:", error);

    res.status(500).json({
      success: false,
      message: "Failed to process event",
    });
  }
});

export default router;
