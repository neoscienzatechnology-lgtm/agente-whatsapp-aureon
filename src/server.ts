import express from "express";
import pino from "pino";
import pinoHttp from "pino-http";
import { adminRouter } from "./routes/admin";
import { healthRouter } from "./routes/health";
import { whatsappWebhookRouter } from "./routes/whatsappWebhook";
import { env } from "./lib/env";
import { logger } from "./lib/logger";
import { prisma } from "./lib/prisma";
import { followUpService } from "./services/followUpService";

const app = express();

app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
    }
  })
);

app.use(
  pinoHttp({
    logger,
    redact: ["req.headers.authorization", "req.headers.cookie", "req.query.token"],
    serializers: {
      req(req) {
        const serialized = pino.stdSerializers.req(req);
        if (typeof serialized.url === "string") {
          // Evita vazar o ADMIN_API_TOKEN passado via query string nos logs.
          serialized.url = serialized.url.replace(/([?&]token=)[^&]*/gi, "$1[redacted]");
        }
        return serialized;
      }
    }
  })
);

app.use(healthRouter);
app.use(adminRouter);
app.use(whatsappWebhookRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err }, "Unhandled request error");
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "Aureon WhatsApp agent started");
  followUpService.start();
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, "Shutting down");
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
