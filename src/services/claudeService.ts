import Anthropic from "@anthropic-ai/sdk";
import { buildAgentSystemPrompt } from "../prompts/agentPrompt";
import { env, requireEnv } from "../lib/env";
import { ChatMessage } from "./conversationService";

export type ImageAttachment = {
  mediaType: string;
  base64: string;
};

export type ExtractedLead = {
  name?: string;
  company?: string;
  desiredService?: string;
  budget?: string;
  urgency?: string;
};

function findLastUserIndex(messages: Anthropic.MessageParam[]): number {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "user") {
      return i;
    }
  }
  return -1;
}

export class ClaudeService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: requireEnv("ANTHROPIC_API_KEY"),
      timeout: 20_000,
      maxRetries: 2
    });
  }

  async generateReply(
    messages: ChatMessage[],
    conversationSummary?: string | null,
    imageAttachments?: ImageAttachment[]
  ): Promise<string> {
    const system: Anthropic.TextBlockParam[] = [
      {
        type: "text",
        text: buildAgentSystemPrompt(),
        cache_control: { type: "ephemeral" }
      }
    ];

    if (conversationSummary && conversationSummary.trim()) {
      system.push({
        type: "text",
        text: `Resumo do que ja foi conversado com este cliente (use para nao repetir perguntas ja respondidas): ${conversationSummary.trim()}`
      });
    }

    const apiMessages: Anthropic.MessageParam[] = messages.map((message) => ({
      role: message.role,
      content: message.content
    }));

    // Anexa imagens recebidas ao ultimo turno do usuario (Claude e multimodal).
    if (imageAttachments?.length) {
      const lastUserIndex = findLastUserIndex(apiMessages);
      if (lastUserIndex >= 0) {
        const existing = apiMessages[lastUserIndex];
        const textContent = typeof existing.content === "string" ? existing.content : "";
        apiMessages[lastUserIndex] = {
          role: "user",
          content: [
            ...imageAttachments.map((image) => ({
              type: "image" as const,
              source: {
                type: "base64" as const,
                media_type: image.mediaType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
                data: image.base64
              }
            })),
            { type: "text" as const, text: textContent || "O cliente enviou esta imagem. Interprete e responda de forma util." }
          ]
        };
      }
    }

    const response = await this.client.messages.create({
      model: env.CLAUDE_MODEL,
      max_tokens: 350,
      temperature: 0.4,
      system,
      messages: apiMessages
    });

    const firstText = response.content.find((content) => content.type === "text");
    const text = firstText?.type === "text" ? firstText.text : "";

    return this.limitForWhatsApp(text);
  }

  async summarizeConversation(messages: ChatMessage[]): Promise<string> {
    const transcript = messages
      .map((message) => `${message.role === "user" ? "Cliente" : "Aurora"}: ${message.content}`)
      .join("\n");

    const response = await this.client.messages.create({
      model: env.CLAUDE_MODEL,
      max_tokens: 220,
      temperature: 0,
      system:
        "Resuma a conversa de atendimento em portugues brasileiro, em no maximo 5 linhas curtas. Foque em: objetivo do cliente, tipo de negocio, servico de interesse, orcamento, urgencia e o que ja foi perguntado/respondido. Nao invente dados.",
      messages: [
        {
          role: "user",
          content: `Resuma esta conversa:\n\n${transcript}`
        }
      ]
    });

    const firstText = response.content.find((content) => content.type === "text");
    return firstText?.type === "text" ? firstText.text.trim() : "";
  }

  // Extrai dados do lead de forma estruturada (usa um modelo leve para custo baixo).
  async extractLeadStructured(messages: ChatMessage[]): Promise<ExtractedLead | null> {
    const transcript = messages
      .map((message) => `${message.role === "user" ? "Cliente" : "Assistente"}: ${message.content}`)
      .join("\n");

    if (!transcript.trim()) {
      return null;
    }

    try {
      const response = await this.client.messages.create({
        model: env.LEAD_EXTRACTION_MODEL,
        max_tokens: 250,
        temperature: 0,
        system:
          'Voce extrai dados de um lead a partir de uma conversa de atendimento. Responda APENAS com um objeto JSON valido, sem texto extra, com as chaves: "name" (nome da pessoa), "company" (empresa/negocio), "desiredService" (servico ou necessidade principal), "budget" (orcamento mencionado), "urgency" (prazo/urgencia). Use null quando a informacao nao aparecer claramente. Nao invente nada.',
        messages: [{ role: "user", content: `Conversa:\n${transcript}` }]
      });

      const firstText = response.content.find((content) => content.type === "text");
      const raw = firstText?.type === "text" ? firstText.text : "";
      const jsonText = raw.replace(/```json|```/gi, "").trim();
      const match = jsonText.match(/\{[\s\S]*\}/);
      if (!match) {
        return null;
      }

      const parsed = JSON.parse(match[0]) as Record<string, unknown>;
      const clean = (value: unknown): string | undefined => {
        if (typeof value !== "string") return undefined;
        const trimmed = value.trim();
        if (!trimmed || trimmed.toLowerCase() === "null" || trimmed.length > 120) return undefined;
        return trimmed;
      };

      return {
        name: clean(parsed.name),
        company: clean(parsed.company),
        desiredService: clean(parsed.desiredService),
        budget: clean(parsed.budget),
        urgency: clean(parsed.urgency)
      };
    } catch {
      return null;
    }
  }

  private limitForWhatsApp(text: string): string {
    const clean = text.trim();

    if (clean.length <= 1200) {
      return clean;
    }

    return `${clean.slice(0, 1190).trim()}...`;
  }
}

let instance: ClaudeService | null = null;

export function getClaudeService(): ClaudeService {
  if (!instance) {
    instance = new ClaudeService();
  }
  return instance;
}
