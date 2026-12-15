import { prisma } from "../lib/prisma";
import { normalizePhone } from "../utils/normalizePhone";

const ConversationStatus = {
  ACTIVE: "ACTIVE",
  HUMAN_HANDOFF: "HUMAN_HANDOFF"
} as const;

const MessageRole = {
  USER: "USER",
  ASSISTANT: "ASSISTANT"
} as const;

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export class ConversationService {
  async hasProcessedMessage(whatsappMessageId: string): Promise<boolean> {
    const message = await prisma.message.findUnique({
      where: { whatsappMessageId }
    });

    return Boolean(message);
  }

  async getOrCreateContact(phone: string, profileName?: string) {
    const normalizedPhone = normalizePhone(phone);

    return prisma.contact.upsert({
      where: { phone: normalizedPhone },
      update: profileName ? { name: profileName } : {},
      create: {
        phone: normalizedPhone,
        name: profileName
      }
    });
  }

  async getOrCreateActiveConversation(contactId: string) {
    const existing = await prisma.conversation.findFirst({
      where: {
        contactId,
        status: ConversationStatus.ACTIVE
      },
      orderBy: { createdAt: "desc" }
    });

    if (existing) {
      return existing;
    }

    return prisma.conversation.create({
      data: {
        contactId,
        status: ConversationStatus.ACTIVE
      }
    });
  }

  async saveUserMessage(conversationId: string, content: string, whatsappMessageId?: string) {
    return prisma.message.create({
      data: {
        conversationId,
        content,
        whatsappMessageId,
        role: MessageRole.USER
      }
    });
  }

  async saveAssistantMessage(conversationId: string, content: string) {
    return prisma.message.create({
      data: {
        conversationId,
        content,
        role: MessageRole.ASSISTANT
      }
    });
  }

  async getRecentMessages(conversationId: string, limit = 10): Promise<ChatMessage[]> {
    const messages = await prisma.message.findMany({
      where: {
        conversationId,
        role: { in: [MessageRole.USER, MessageRole.ASSISTANT] }
      },
      orderBy: { createdAt: "desc" },
      take: limit
    });

    return messages.reverse().map((message) => ({
      role: message.role === MessageRole.USER ? "user" : "assistant",
      content: message.content
    }));
  }

  async countMessages(conversationId: string): Promise<number> {
    return prisma.message.count({
      where: { conversationId }
    });
  }

  async markHumanHandoff(conversationId: string, summary?: string) {
    return prisma.conversation.update({
      where: { id: conversationId },
      data: {
        status: ConversationStatus.HUMAN_HANDOFF,
        summary
      }
    });
  }

  // Conversas ACTIVE que ficaram frias e ainda nao receberam follow-up.
  async listFollowUpCandidates(staleBefore: Date, limit = 10) {
    return prisma.conversation.findMany({
      where: {
        status: ConversationStatus.ACTIVE,
        lastFollowUpAt: null,
        updatedAt: { lt: staleBefore }
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
      include: {
        contact: {
          include: { leads: { orderBy: { updatedAt: "desc" }, take: 1 } }
        },
        messages: { orderBy: { createdAt: "desc" }, take: 12 }
      }
    });
  }

  async markFollowUp(conversationId: string) {
    return prisma.conversation.update({
      where: { id: conversationId },
      data: { lastFollowUpAt: new Date() }
    });
  }

  async setConversationSummary(conversationId: string, summary: string) {
    return prisma.conversation.update({
      where: { id: conversationId },
      data: { summary }
    });
  }

  async listRecentConversations(limit = 50) {
    return prisma.conversation.findMany({
      orderBy: { updatedAt: "desc" },
      take: limit,
      include: {
        contact: {
          include: {
            leads: {
              orderBy: { updatedAt: "desc" },
              take: 1
            }
          }
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 6
        }
      }
    });
  }

  async listHotConversations(limit = 20) {
    return prisma.conversation.findMany({
      where: {
        OR: [
          { status: ConversationStatus.HUMAN_HANDOFF },
          {
            messages: {
              some: {
                role: MessageRole.USER,
                OR: [
                  { content: { contains: "quero contratar" } },
                  { content: { contains: "vamos fechar" } },
                  { content: { contains: "me manda o contrato" } },
                  { content: { contains: "qual o pix" } },
                  { content: { contains: "forma de pagamento" } }
                ]
              }
            }
          }
        ]
      },
      orderBy: { updatedAt: "desc" },
      take: limit,
      include: {
        contact: {
          include: {
            leads: {
              orderBy: { updatedAt: "desc" },
              take: 1
            }
          }
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 6
        }
      }
    });
  }

  async getConversation(conversationId: string) {
    return prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        contact: {
          include: {
            leads: {
              orderBy: { updatedAt: "desc" },
              take: 1
            }
          }
        },
        messages: {
          orderBy: { createdAt: "asc" }
        }
      }
    });
  }
}
