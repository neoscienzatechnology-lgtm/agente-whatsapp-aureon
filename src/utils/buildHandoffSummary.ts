import { ChatMessage } from "../services/conversationService";

type LeadSnapshot = {
  name: string;
  company: string;
  desiredService: string;
  budget: string;
  urgency: string;
  notes: string;
  status: string;
};

type HandoffSummaryInput = {
  contactName?: string | null;
  phone: string;
  lead?: LeadSnapshot | null;
  recentMessages: ChatMessage[];
  reason: "human_request" | "closing_intent" | "fallback";
};

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function compactMessages(messages: ChatMessage[]): string {
  const userMessages = messages
    .filter((message) => message.role === "user")
    .slice(-2)
    .map((message) => cleanText(message.content))
    .filter(Boolean);

  if (!userMessages.length) {
    return "Sem mensagens recentes relevantes.";
  }

  return userMessages.map((message, index) => `${index + 1}. ${message}`).join(" | ");
}

export function buildHandoffSummary(input: HandoffSummaryInput): string {
  const parts = [
    `Contato: ${cleanText(input.contactName || "Sem nome")} (${input.phone})`,
    input.lead
      ? `Lead: ${cleanText(input.lead.desiredService || "Nao informado")} | ${cleanText(
          input.lead.budget || "Nao informado"
        )} | ${cleanText(input.lead.urgency || "Nao informado")}`
      : "Lead: nao identificado ainda",
    input.lead?.company && input.lead.company !== "Nao informado"
      ? `Empresa: ${cleanText(input.lead.company)}`
      : null,
    input.lead?.notes && input.lead.notes !== "Nao informado"
      ? `Observacoes: ${cleanText(input.lead.notes)}`
      : null,
    `Ultimas mensagens: ${compactMessages(input.recentMessages)}`,
    `Motivo: ${input.reason === "closing_intent" ? "intencao de fechamento" : input.reason === "human_request" ? "pedido de humano" : "fallback operacional"}`
  ];

  return parts.filter(Boolean).join(" | ");
}
