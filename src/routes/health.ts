import { Router } from "express";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "agente-whatsapp-aureon",
    timestamp: new Date().toISOString()
  });
});
