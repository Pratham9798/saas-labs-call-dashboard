
import { Router } from "express";
import { verifySignature } from "../middleware/verifySignature.js";
import { processWebhookEvent } from "../services/eventProcessor.js";

const router = Router();

// Receive and process call-center webhook events.
router.post("/calls", verifySignature, (req, res) => {
  const result = processWebhookEvent(req.body);

  res.status(result.status).json({
    success: result.success,
    message: result.message,
  });
});

export default router;
