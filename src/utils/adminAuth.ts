import { Request, Response } from "express";
import { env } from "../lib/env";

export function requireAdminAuth(req: Request, res: Response): boolean {
  if (!env.ADMIN_API_TOKEN) {
    return true;
  }

  const authHeader = req.header("authorization");
  const queryToken = typeof req.query.token === "string" ? req.query.token : undefined;
  const expected = `Bearer ${env.ADMIN_API_TOKEN}`;

  if (authHeader === expected || queryToken === env.ADMIN_API_TOKEN) {
    return true;
  }

  res.status(401).json({ error: "Unauthorized" });
  return false;
}
