import { env } from "../lib/env";
import { logger } from "../lib/logger";
import { AppSettingService } from "./appSettingService";
import { ConversationService } from "./conversationService";
import { WhatsAppService } from "./whatsappService";

const HOUR_MS = 60 * 60 * 1000;
const UNKNOWN = "Nao informado";

export class FollowUpService {
  constructor(
    private readonly conversationService = new ConversationService(),
    private readonly whatsappService = new WhatsAppService(),
    private readonly appSettingService = new AppSettingService()
  ) {}

  start(): void {
    if (!env.FOLLOW_UP_ENABLED) {
      logger.info("Follow-up automatico desativado (FOLLOW_UP_ENABLED=false)");
      return;
    }

    const intervalMs = env.FOLLOW_UP_SCAN_MINUTES * 60 * 1000;
    const timer = setInterval(() => {
      void this.scan().catch((error) => logger.error({ error }, "Follow-up scan failed"));
    }, intervalMs);
    timer.unref();
    logger.info({ everyMinutes: env.FOLLOW_UP_SCAN_MINUTES }, "Follow-up automatico ativo");
  }

  async scan(): Promise<void> {
    const enabled = await this.appSettingService.getBoolean("aurora_enabled", true);
    if (!enabled) {
      return;
    }

    const now = Date.now();
    const staleBefore = new Date(now - env.FOLLOW_UP_AFTER_HOURS * HOUR_MS);
    const windowStart = now - env.FOLLOW_UP_WINDOW_HOURS * HOUR_MS;

    const candidates = await this.conversationService.listFollowUpCandidates(staleBefore, 10);

    for (const conversation of candidates) {
      const messages = conversation.messages; // ordem desc (mais recente primeiro)
      const lastMessage = messages[0];
      // So faz follow-up quando a ultima mensagem foi nossa (cliente ficou em silencio).
      if (!lastMessage || lastMessage.role !== "ASSISTANT") {
        continue;
      }

      // Respeita a janela de 24h da Meta: precisa ter mensagem do cliente recente.
      const lastUserMessage = messages.find((m) => m.role === "USER");
      if (!lastUserMessage || lastUserMessage.createdAt.getTime() < windowStart) {
        continue;
      }

      const lead = conversation.contact.leads[0];
      const service = lead && lead.desiredService !== UNKNOWN ? lead.desiredService : null;
      const firstName = (conversation.contact.name ?? "").trim().split(/\s+/)[0];
      const greeting = firstName ? `Oi, ${firstName}! ` : "Oi! ";
      const servicePart = service ? ` com ${service.toLowerCase()}` : "";
      const body = `${greeting}Aqui e a Aurora, da ${env.BUSINESS_NAME}. Passando so pra saber se ainda posso te ajudar${servicePart}. Quando quiser retomar, e so me responder por aqui.`;

      try {
        await this.whatsappService.sendTextMessage(conversation.contact.phone, body);
        await this.conversationService.saveAssistantMessage(conversation.id, body);
        await this.conversationService.markFollowUp(conversation.id);
        logger.info({ conversationId: conversation.id }, "Follow-up enviado");
      } catch (error) {
        logger.error({ error, conversationId: conversation.id }, "Falha ao enviar follow-up");
        // Marca mesmo assim para nao ficar tentando em loop.
        await this.conversationService.markFollowUp(conversation.id).catch(() => undefined);
      }
    }
  }
}

export const followUpService = new FollowUpService();
