import { prisma } from "../lib/prisma";
import { ExtractedLeadFields, extractLeadFields } from "../utils/extractLeadFields";

const UNKNOWN = "Nao informado";
const MAX_NOTES_LENGTH = 1000;

function appendNote(existing: string | null | undefined, addition: string | undefined): string {
  const base = existing && existing !== UNKNOWN ? existing : "";

  if (!addition || base.includes(addition)) {
    return base || addition || "";
  }

  const merged = [base, addition].filter(Boolean).join("\n");
  return merged.length <= MAX_NOTES_LENGTH ? merged : merged.slice(-MAX_NOTES_LENGTH);
}
const LeadStatus = {
  NEW: "NEW",
  QUALIFIED: "QUALIFIED",
  HUMAN_HANDOFF: "HUMAN_HANDOFF"
} as const;

function hasUsefulLeadData(fields: ExtractedLeadFields): boolean {
  return Boolean(fields.name || fields.company || fields.desiredService || fields.budget || fields.urgency);
}

function scoreLead(lead: {
  status: string;
  name: string;
  company: string;
  desiredService: string;
  budget: string;
  urgency: string;
}): number {
  let score = 0;

  if (lead.status === LeadStatus.HUMAN_HANDOFF) score += 100;
  if (lead.status === LeadStatus.QUALIFIED) score += 70;
  if (lead.desiredService !== UNKNOWN) score += 20;
  if (lead.budget !== UNKNOWN) score += 10;
  if (lead.urgency !== UNKNOWN) score += 10;
  if (lead.name !== UNKNOWN) score += 5;
  if (lead.company !== UNKNOWN) score += 5;

  return score;
}

export class LeadService {
  async updateFromMessage(contactId: string, content: string): Promise<void> {
    const fields = extractLeadFields(content);

    if (!hasUsefulLeadData(fields)) {
      return;
    }

    const currentLead = await prisma.lead.findFirst({
      where: {
        contactId,
        status: {
          in: [LeadStatus.NEW, LeadStatus.QUALIFIED]
        }
      },
      orderBy: { updatedAt: "desc" }
    });

    if (fields.name || fields.company) {
      const contact = await prisma.contact.findUnique({ where: { id: contactId } });
      // Nao sobrescreve o nome verificado do perfil do WhatsApp com um palpite de regex.
      const shouldSetName = Boolean(fields.name && !contact?.name);
      const shouldSetCompany = Boolean(fields.company && !contact?.company);

      if (shouldSetName || shouldSetCompany) {
        await prisma.contact.update({
          where: { id: contactId },
          data: {
            ...(shouldSetName ? { name: fields.name } : {}),
            ...(shouldSetCompany ? { company: fields.company } : {})
          }
        });
      }
    }

    if (!currentLead) {
      await prisma.lead.create({
        data: {
          contactId,
          name: fields.name ?? UNKNOWN,
          company: fields.company ?? UNKNOWN,
          desiredService: fields.desiredService ?? UNKNOWN,
          budget: fields.budget ?? UNKNOWN,
          urgency: fields.urgency ?? UNKNOWN,
          notes: fields.notes ?? content,
          status: fields.desiredService ? LeadStatus.QUALIFIED : LeadStatus.NEW
        }
      });
      return;
    }

    await prisma.lead.update({
      where: { id: currentLead.id },
      data: {
        name: fields.name ?? currentLead.name,
        company: fields.company ?? currentLead.company,
        desiredService: fields.desiredService ?? currentLead.desiredService,
        budget: fields.budget ?? currentLead.budget,
        urgency: fields.urgency ?? currentLead.urgency,
        notes: appendNote(currentLead.notes, fields.notes),
        status: fields.desiredService ? LeadStatus.QUALIFIED : currentLead.status
      }
    });
  }

  // Aplica dados extraidos pela IA (mais confiavel que o regex). So preenche/atualiza
  // campos que vieram preenchidos; nao apaga o que ja existe.
  async applyAiExtraction(
    contactId: string,
    fields: { name?: string; company?: string; desiredService?: string; budget?: string; urgency?: string }
  ): Promise<void> {
    const hasAny = Boolean(
      fields.name || fields.company || fields.desiredService || fields.budget || fields.urgency
    );
    if (!hasAny) {
      return;
    }

    // Atualiza o contato (nome/empresa) apenas se ainda estiver vazio.
    const contact = await prisma.contact.findUnique({ where: { id: contactId } });
    const setName = Boolean(fields.name && !contact?.name);
    const setCompany = Boolean(fields.company && !contact?.company);
    if (setName || setCompany) {
      await prisma.contact.update({
        where: { id: contactId },
        data: {
          ...(setName ? { name: fields.name } : {}),
          ...(setCompany ? { company: fields.company } : {})
        }
      });
    }

    const currentLead = await prisma.lead.findFirst({
      where: { contactId, status: { in: [LeadStatus.NEW, LeadStatus.QUALIFIED] } },
      orderBy: { updatedAt: "desc" }
    });

    if (!currentLead) {
      await prisma.lead.create({
        data: {
          contactId,
          name: fields.name ?? UNKNOWN,
          company: fields.company ?? UNKNOWN,
          desiredService: fields.desiredService ?? UNKNOWN,
          budget: fields.budget ?? UNKNOWN,
          urgency: fields.urgency ?? UNKNOWN,
          notes: UNKNOWN,
          status: fields.desiredService ? LeadStatus.QUALIFIED : LeadStatus.NEW
        }
      });
      return;
    }

    await prisma.lead.update({
      where: { id: currentLead.id },
      data: {
        name: fields.name ?? currentLead.name,
        company: fields.company ?? currentLead.company,
        desiredService: fields.desiredService ?? currentLead.desiredService,
        budget: fields.budget ?? currentLead.budget,
        urgency: fields.urgency ?? currentLead.urgency,
        status: fields.desiredService ? LeadStatus.QUALIFIED : currentLead.status
      }
    });
  }

  async markHumanHandoff(contactId: string): Promise<void> {
    const lead = await prisma.lead.findFirst({
      where: { contactId },
      orderBy: { updatedAt: "desc" }
    });

    if (!lead) {
      await prisma.lead.create({
        data: {
          contactId,
          name: UNKNOWN,
          company: UNKNOWN,
          desiredService: UNKNOWN,
          budget: UNKNOWN,
          urgency: UNKNOWN,
          notes: "Cliente solicitou atendimento humano.",
          status: LeadStatus.HUMAN_HANDOFF
        }
      });
      return;
    }

    await prisma.lead.update({
      where: { id: lead.id },
      data: { status: LeadStatus.HUMAN_HANDOFF }
    });
  }

  async getLatestLead(contactId: string) {
    return prisma.lead.findFirst({
      where: { contactId },
      orderBy: { updatedAt: "desc" }
    });
  }

  async listLeads() {
    return prisma.lead.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        contact: true
      }
    });
  }

  async listHotLeads(limit = 20) {
    const leads = await prisma.lead.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        contact: true
      }
    });

    return leads
      .map((lead) => ({
        ...lead,
        score: scoreLead(lead)
      }))
      .filter((lead) => lead.score > 0)
      .sort((a, b) => b.score - a.score || b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit);
  }
}
