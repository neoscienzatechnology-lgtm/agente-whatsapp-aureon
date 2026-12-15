import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().default("file:./dev.db"),
  WHATSAPP_API_VERSION: z.string().default("v23.0"),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: z.string().default("claude-haiku-4-5"),
  // Modelo leve usado so para extracao estruturada de leads (custo baixo).
  LEAD_EXTRACTION_MODEL: z.string().default("claude-haiku-4-5-20251001"),
  BUSINESS_NAME: z.string().default("Aureon Digital"),
  HUMAN_CONTACT_NAME: z.string().default("Equipe Aureon"),
  ADMIN_API_TOKEN: z.string().optional(),
  ADMIN_NOTIFY_PHONE: z.string().optional(),
  // Transcricao de audio (opcional). Sem chave, o agente pede texto.
  TRANSCRIPTION_PROVIDER: z.string().default("openai"),
  TRANSCRIPTION_API_KEY: z.string().optional(),
  TRANSCRIPTION_MODEL: z.string().default("whisper-1"),
  // Follow-up automatico de conversas frias (dentro da janela de 24h da Meta).
  FOLLOW_UP_ENABLED: z
    .string()
    .default("true")
    .transform((value) => value.toLowerCase() !== "false"),
  FOLLOW_UP_AFTER_HOURS: z.coerce.number().positive().default(4),
  FOLLOW_UP_WINDOW_HOURS: z.coerce.number().positive().default(24),
  FOLLOW_UP_SCAN_MINUTES: z.coerce.number().positive().default(15)
});

export const env = envSchema.parse(process.env);

// Em producao, exige os segredos sensiveis para nao subir um servico inseguro.
if (env.NODE_ENV === "production") {
  const requiredInProduction: Array<keyof typeof env> = [
    "WHATSAPP_APP_SECRET",
    "ADMIN_API_TOKEN"
  ];

  const missing = requiredInProduction.filter((key) => {
    const value = env[key];
    return typeof value !== "string" || value.trim() === "";
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables in production: ${missing.join(", ")}`
    );
  }
}

export function requireEnv(name: keyof typeof env): string {
  const value = env[name];

  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}
