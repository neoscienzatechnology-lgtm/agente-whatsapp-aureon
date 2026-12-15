import { Router, Request } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../lib/env";
import { logger } from "../lib/logger";
import { getClaudeService, ImageAttachment } from "../services/claudeService";
import { ConversationService } from "../services/conversationService";
import { AppSettingService } from "../services/appSettingService";
import { LeadService } from "../services/leadService";
import { NotificationService } from "../services/notificationService";
import { WhatsAppService } from "../services/whatsappService";
import { transcriptionService } from "../services/transcriptionService";
import { buildHandoffSummary } from "../utils/buildHandoffSummary";
import { detectHandoff, HandoffReason } from "../utils/detectHumanHandoff";
import { normalizePhone } from "../utils/normalizePhone";

type RequestWithRawBody = Request & {
  rawBody?: string;
};

const webhookQuerySchema = z.object({
  "hub.mode": z.string(),
  "hub.verify_token": z.string(),
  "hub.challenge": z.string()
});

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_MESSAGES = 12;
const SUMMARY_TRIGGER_MESSAGE_COUNT = 16;
const MAX_IMAGE_BYTES = 4_000_000;
const MESSAGE_DEBOUNCE_MS = 7_000;
const FALLBACK_MESSAGE =
  "Aqui e a Aurora. Tive uma instabilidade, mas ja registrei sua mensagem. Um atendente pode continuar o atendimento em breve.";

export const whatsappWebhookRouter = Router();

const conversationService = new ConversationService();
const appSettingService = new AppSettingService();
const leadService = new LeadService();
const whatsappService = new WhatsAppService();
const notificationService = new NotificationService(whatsappService);

// Limpa periodicamente entradas expiradas para o Map nao crescer indefinidamente.
const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [phone, entry] of rateLimitStore) {
    if (entry.resetAt < now) {
      rateLimitStore.delete(phone);
    }
  }
}, RATE_LIMIT_WINDOW_MS);
rateLimitCleanup.unref();

function isRateLimited(phone: string): boolean {
  const now = Date.now();
  const current = rateLimitStore.get(phone);

  if (!current || current.resetAt < now) {
    rateLimitStore.set(phone, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS
    });
    return false;
  }

  current.count += 1;
  return current.count > RATE_LIMIT_MAX_MESSAGES;
}

function hasValidMetaSignature(req: RequestWithRawBody): boolean {
  if (!env.WHATSAPP_APP_SECRET) {
    return true;
  }

  const signature = req.header("x-hub-signature-256");

  if (!signature || !req.rawBody) {
    return false;
  }

  const expected = `sha256=${crypto
    .createHmac("sha256", env.WHATSAPP_APP_SECRET)
    .update(req.rawBody)
    .digest("hex")}`;

  if (signature.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

function getFirstMessage(payload: any) {
  const value = payload?.entry?.[0]?.changes?.[0]?.value;
  const message = value?.messages?.[0];
  const profileName = value?.contacts?.[0]?.profile?.name;

  return { message, profileName };
}

// Atualiza o resumo da conversa de forma assincrona (nao bloqueia a resposta ao cliente).
async function refreshConversationSummary(conversationId: string): Promise<void> {
  try {
    const total = await conversationService.countMessages(conversationId);
    if (total < SUMMARY_TRIGGER_MESSAGE_COUNT) {
      return;
    }

    const history = await conversationService.getRecentMessages(conversationId, 30);
    const summary = await getClaudeService().summarizeConversation(history);
    if (summary) {
      await conversationService.setConversationSummary(conversationId, summary);
    }
  } catch (error) {
    logger.warn({ error, conversationId }, "Failed to refresh conversation summary");
  }
}

// Extrai os dados do lead via IA (assincrono, nao bloqueia a resposta ao cliente).
async function refreshLeadExtraction(contactId: string, conversationId: string): Promise<void> {
  try {
    const history = await conversationService.getRecentMessages(conversationId, 12);
    const fields = await getClaudeService().extractLeadStructured(history);
    if (fields) {
      await leadService.applyAiExtraction(contactId, fields);
    }
  } catch (error) {
    logger.warn({ error, conversationId }, "Failed to refresh lead extraction");
  }
}

type IncomingContent =
  | { kind: "text"; text: string; stored: string; images: ImageAttachment[] }
  | { kind: "unsupported"; stored: string; reply: string };

// Normaliza a mensagem recebida: texto direto, audio transcrito ou imagem para o Claude.
async function resolveIncomingContent(message: any): Promise<IncomingContent> {
  if (message.type === "text") {
    const text = String(message.text?.body ?? "").trim();
    return { kind: "text", text, stored: text, images: [] };
  }

  if (message.type === "image" && message.image?.id) {
    try {
      const { url, mimeType } = await whatsappService.getMediaUrl(message.image.id);
      const buffer = await whatsappService.downloadMedia(url);
      if (buffer.length > MAX_IMAGE_BYTES) {
        return {
          kind: "unsupported",
          stored: "[imagem muito grande]",
          reply: "Recebi sua imagem, mas ela e muito grande para eu analisar. Pode me descrever rapidamente o que voce precisa?"
        };
      }
      const caption = String(message.image?.caption ?? "").trim();
      return {
        kind: "text",
        text: caption || "(o cliente enviou uma imagem)",
        stored: caption ? `[imagem] ${caption}` : "[imagem]",
        images: [{ mediaType: mimeType || "image/jpeg", base64: buffer.toString("base64") }]
      };
    } catch (error) {
      logger.error({ error }, "Failed to process incoming image");
      return {
        kind: "unsupported",
        stored: "[imagem]",
        reply: "Recebi sua imagem, mas tive um problema para abrir. Pode me descrever rapidamente o que voce precisa?"
      };
    }
  }

  if ((message.type === "audio" || message.type === "voice") && (message.audio?.id || message.voice?.id)) {
    const mediaId = message.audio?.id ?? message.voice?.id;
    try {
      const { url, mimeType } = await whatsappService.getMediaUrl(mediaId);
      const buffer = await whatsappService.downloadMedia(url);
      const transcript = await transcriptionService.transcribe(buffer, mimeType || "audio/ogg");
      if (transcript) {
        return { kind: "text", text: transcript, stored: `[audio] ${transcript}`, images: [] };
      }
    } catch (error) {
      logger.error({ error }, "Failed to process incoming audio");
    }
    return {
      kind: "unsupported",
      stored: "[audio]",
      reply: "Recebi seu audio. Para eu te ajudar melhor agora, me manda sua mensagem por texto aqui no WhatsApp."
    };
  }

  return {
    kind: "unsupported",
    stored: `[${message.type}]`,
    reply: "Recebi seu arquivo, mas consigo te atender melhor por texto. Pode me descrever rapidamente o que voce precisa?"
  };
}

type PendingBurst = {
  contactId: string;
  conversationId: string;
  from: string;
  contactName: string | null;
  summary: string | null;
  images: ImageAttachment[];
  timer: NodeJS.Timeout | null;
};

const pendingByPhone = new Map<string, PendingBurst>();
const notifiedHandoffs = new Set<string>();
const HANDOFF_MARKER = /\[\[\s*HANDOFF\s*:\s*(fechamento|closing|humano|human)\s*\]\]/i;

// Remove o marcador [[HANDOFF:...]] da resposta e retorna o motivo, se houver.
function stripHandoffMarker(reply: string): { text: string; reason: HandoffReason | null } {
  const match = reply.match(HANDOFF_MARKER);
  if (!match) {
    return { text: reply, reason: null };
  }
  const raw = match[1].toLowerCase();
  const reason: HandoffReason = raw === "fechamento" || raw === "closing" ? "closing_intent" : "human_request";
  const text = reply.replace(HANDOFF_MARKER, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text, reason };
}

async function triggerHandoff(
  pending: PendingBurst,
  reason: HandoffReason,
  lastUserText: string
): Promise<void> {
  if (notifiedHandoffs.has(pending.conversationId)) {
    return;
  }
  notifiedHandoffs.add(pending.conversationId);

  const recentMessages = await conversationService.getRecentMessages(pending.conversationId, 6);
  const latestLead = await leadService.getLatestLead(pending.contactId);
  const handoffSummary = buildHandoffSummary({
    contactName: pending.contactName,
    phone: pending.from,
    lead: latestLead
      ? {
          name: latestLead.name,
          company: latestLead.company,
          desiredService: latestLead.desiredService,
          budget: latestLead.budget,
          urgency: latestLead.urgency,
          notes: latestLead.notes,
          status: latestLead.status
        }
      : null,
    recentMessages,
    reason
  });
  await conversationService.markHumanHandoff(pending.conversationId, handoffSummary);
  await leadService.markHumanHandoff(pending.contactId);
  await notificationService.notifyHumanHandoff({
    contactName: pending.contactName,
    contactPhone: pending.from,
    message: lastUserText,
    reason,
    summary: handoffSummary
  });
}

// Gera UMA resposta para o conjunto de mensagens acumuladas no burst.
async function respondToBurst(pending: PendingBurst): Promise<void> {
  try {
    const context = await conversationService.getRecentMessages(pending.conversationId, 16);
    const rawReply = await getClaudeService().generateReply(
      context,
      pending.summary,
      pending.images.length ? pending.images : undefined
    );

    const { text: cleanReply, reason: aiReason } = stripHandoffMarker(rawReply);
    const finalReply = cleanReply || "Certo! Pode me contar um pouco mais pra eu te ajudar?";

    await conversationService.saveAssistantMessage(pending.conversationId, finalReply);
    await whatsappService.sendTextMessage(pending.from, finalReply);

    // Decide handoff: marcador da IA tem prioridade; senao, regex nas ultimas falas do cliente.
    let reason: HandoffReason | null = aiReason;
    const trailingUserText = context
      .filter((m) => m.role === "user")
      .slice(-3)
      .map((m) => m.content)
      .join(" ");
    if (!reason && trailingUserText) {
      const rx = detectHandoff(trailingUserText);
      if (rx.handoff) {
        reason = rx.reason;
      }
    }
    if (reason) {
      await triggerHandoff(pending, reason, trailingUserText);
    }

    void refreshConversationSummary(pending.conversationId);
    void refreshLeadExtraction(pending.contactId, pending.conversationId);
  } catch (error) {
    logger.error({ error }, "Claude or WhatsApp response flow failed");
    await conversationService.saveAssistantMessage(pending.conversationId, FALLBACK_MESSAGE);
    await whatsappService.sendTextMessage(pending.from, FALLBACK_MESSAGE);
  }
}

// Acumula mensagens e responde uma vez apos o cliente parar de digitar (debounce).
function scheduleBurst(info: Omit<PendingBurst, "timer">): void {
  const existing = pendingByPhone.get(info.from);
  if (existing?.timer) {
    clearTimeout(existing.timer);
  }

  const pending: PendingBurst = {
    ...info,
    images: [...(existing?.images ?? []), ...info.images],
    summary: info.summary ?? existing?.summary ?? null,
    timer: null
  };

  pending.timer = setTimeout(() => {
    pendingByPhone.delete(info.from);
    void respondToBurst(pending).catch((error) => {
      logger.error({ error }, "respondToBurst failed");
    });
  }, MESSAGE_DEBOUNCE_MS);

  pendingByPhone.set(info.from, pending);
}

async function handleInboundMessage(message: any, profileName?: string): Promise<void> {
  const from = normalizePhone(message.from ?? "");
  const messageId = message.id as string | undefined;

  if (!from || !messageId) {
    return;
  }

  if (await conversationService.hasProcessedMessage(messageId)) {
    logger.info({ whatsappMessageId: messageId }, "Ignoring duplicate WhatsApp message");
    return;
  }

  if (isRateLimited(from)) {
    logger.warn({ phone: from }, "Rate limit exceeded for phone");
    return;
  }

  const contact = await conversationService.getOrCreateContact(from, profileName);
  const conversation = await conversationService.getOrCreateActiveConversation(contact.id);
  const incoming = await resolveIncomingContent(message);

  // Registra sempre a mensagem recebida (dedup por messageId).
  await conversationService.saveUserMessage(conversation.id, incoming.stored || `[${message.type}]`, messageId);

  const auroraEnabled = await appSettingService.getBoolean("aurora_enabled", true);

  if (!auroraEnabled) {
    const pausedReply =
      "A Aurora esta pausada no momento. Sua mensagem foi registrada e um atendente pode continuar quando o atendimento for retomado.";
    await conversationService.saveAssistantMessage(conversation.id, pausedReply);
    await whatsappService.sendTextMessage(from, pausedReply);
    return;
  }

  if (incoming.kind === "unsupported") {
    await conversationService.saveAssistantMessage(conversation.id, incoming.reply);
    await whatsappService.sendTextMessage(from, incoming.reply);
    return;
  }

  const { text, images } = incoming;

  if (!text && images.length === 0) {
    return;
  }

  if (text) {
    await leadService.updateFromMessage(contact.id, text);
  }

  // Agrupa as mensagens do cliente e responde uma vez (evita responder a fragmentos).
  scheduleBurst({
    contactId: contact.id,
    conversationId: conversation.id,
    from,
    contactName: contact.name,
    summary: conversation.summary,
    images
  });
}

whatsappWebhookRouter.get("/webhook/whatsapp", (req, res) => {
  const parsed = webhookQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.sendStatus(400);
    return;
  }

  const { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = parsed.data;

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(challenge);
    return;
  }

  res.sendStatus(403);
});

whatsappWebhookRouter.post("/webhook/whatsapp", (req: RequestWithRawBody, res) => {
  if (!hasValidMetaSignature(req)) {
    logger.warn("Invalid Meta webhook signature");
    res.sendStatus(401);
    return;
  }

  const { message, profileName } = getFirstMessage(req.body);

  // Confirma o recebimento imediatamente para a Meta nao reenviar o webhook.
  res.sendStatus(200);

  if (!message) {
    return;
  }

  void handleInboundMessage(message, profileName).catch((error) => {
    logger.error({ error }, "Unhandled error while processing inbound WhatsApp message");
  });
});
