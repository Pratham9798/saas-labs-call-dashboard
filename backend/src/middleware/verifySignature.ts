
import { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";

interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

export function verifySignature(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const secret = process.env.WEBHOOK_SECRET;

  if (!secret) {
    console.error("WEBHOOK_SECRET is not configured");

    res.status(500).json({
      error: "Webhook security is not configured",
    });
    return;
  }

  const signature = req.headers["x-signature"];

  if (typeof signature !== "string") {
    res.status(401).json({
      error: "Missing webhook signature",
    });
    return;
  }

  const request = req as RequestWithRawBody;
  const rawBody = request.rawBody;

  if (!rawBody || !Buffer.isBuffer(rawBody)) {
    res.status(400).json({
      error: "Raw request body is unavailable",
    });
    return;
  }

  // Expected format: sha256=<hex digest>
  if (!signature.startsWith("sha256=")) {
    res.status(401).json({
      error: "Invalid signature format",
    });
    return;
  }

  const receivedHash = signature.slice(7);

  if (!/^[a-fA-F0-9]{64}$/.test(receivedHash)) {
    res.status(401).json({
      error: "Invalid signature",
    });
    return;
  }

  // Generate HMAC-SHA256 using the original raw request body.
  const expectedHash = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const receivedBuffer = Buffer.from(receivedHash, "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  // Constant-time comparison prevents timing attacks.
  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    res.status(401).json({
      error: "Invalid webhook signature",
    });
    return;
  }

  next();
}
