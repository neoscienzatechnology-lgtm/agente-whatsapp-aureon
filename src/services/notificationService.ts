import { env } from "../lib/env";
import { logger } from "../lib/logger";
import { normalizePhone } from "../utils/normalizePhone";
import { WhatsAppService } from "./whatsappService";

export class NotificationService {
  constructor(private readonly whatsappService = new WhatsAppService()) {}

  async notifyHumanHandoff(input: {
    contactName?: string | null;
    contactPhone: string;
    message: string;
    reason: "human_request" | "closing_intent";
    summary?: string | null;
  }): Promise<void> {
    const adminPhone = normalizePhone(env.ADMIN_NOTIFY_PHONE ?? "");

    if (!adminPhone) {
      return;
    }

    const leadPhone = normalizePhone(input.contactPhone);
    if (adminPhone === leadPhone) {
      return;
    }

    const reasonText = input.reason === "closing_intent" ? "intencao de fechamento" : "pedido de atendimento humano";
    const body = [
      "Alerta Aurora: lead quente no WhatsApp.",
      `Motivo: ${reasonText}.`,
      `Contato: ${input.contactName || "sem nome"} (${leadPhone}).`,
      `Mensagem: ${input.message.slice(0, 500)}`,
      input.summary ? `Resumo: ${input.summary.slice(0, 900)}` : null,
      "Abra o painel: https://whatsapp.aureondigital.com.br/admin"
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await this.whatsappService.sendTextMessage(adminPhone, body);
    } catch (error) {
      logger.error({ error }, "Failed to send hot lead notification");
    }
  }
}
