import { servicesCatalog } from "../config/servicesCatalog";

export type ExtractedLeadFields = {
  name?: string;
  company?: string;
  desiredService?: string;
  budget?: string;
  urgency?: string;
  notes?: string;
};

const serviceAliases: Record<string, string[]> = {
  "Diagnostico Digital Express": ["diagnostico", "analise digital"],
  "Aureon Local Start": ["local start", "plano local", "presenca local", "google instagram whatsapp"],
  "Aureon Presenca Local": ["presenca local", "presenca digital"],
  "Aureon Google + WhatsApp": ["google meu negocio", "google e whatsapp", "google + whatsapp"],
  "Aureon Social Start": ["social start", "instagram", "posts", "postagens", "redes sociais"],
  "Pacote Simples": ["pacote simples"],
  "Pacote Premium": ["pacote premium", "premium"],
  "Plano Crescimento Local Aureon": ["crescimento local"],
  "Pacote Direcao Total": ["direcao total"],
  "Landing page": ["landing page", "pagina de captura", "pagina de vendas"],
  "Site institucional": ["site", "site institucional", "site novo", "criar site", "reformular site"],
  "Loja virtual": ["loja virtual", "ecommerce", "e-commerce"],
  "Sistema sob medida": ["sistema", "sistema sob medida", "software", "aplicativo"],
  "Automacao com IA": ["automacao", "automacao com ia", "ia"],
  "Atendimento automatizado WhatsApp": ["atendimento whatsapp", "bot whatsapp", "chatbot", "whatsapp automatico"],
  "Trafego pago": ["trafego pago", "anuncio", "anuncios", "meta ads", "google ads"],
  "Social media": ["social media", "instagram", "posts", "redes sociais"],
  "Identidade visual": ["identidade visual", "logo", "marca", "branding"],
  "Manutencao de notebook/computador": [
    "notebook",
    "computador",
    "pc",
    "formatacao",
    "limpeza de notebook",
    "manutencao de computador",
    "manutencao de notebook"
  ]
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function includesPhrase(normalizedText: string, phrase: string): boolean {
  const normalizedPhrase = normalize(phrase);
  const escaped = normalizedPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\W)${escaped}(?:s)?(?:$|\\W)`, "i").test(normalizedText);
}

function matchFirst(text: string, patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim();

    if (value) {
      return value.replace(/[.,;!?]+$/, "");
    }
  }

  return undefined;
}

// Palavras que indicam que o trecho capturado NAO e um nome proprio.
const NON_NAME_WORDS = new Set([
  "dono",
  "dona",
  "gerente",
  "responsavel",
  "cliente",
  "socio",
  "diretor",
  "do",
  "da",
  "de",
  "o",
  "a",
  "um",
  "uma",
  "meio",
  "muito",
  "so",
  "apenas"
]);

function sanitizePersonOrCompany(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }

  // Mantem apenas o inicio com letras/espacos; corta na primeira pontuacao ou digito.
  const cleaned = value.replace(/[^A-Za-zÀ-ÿ\s].*$/u, "").trim();
  if (!cleaned) {
    return undefined;
  }

  const words = cleaned.split(/\s+/).slice(0, 4);
  const first = normalize(words[0] ?? "");

  if (!first || first.length < 2 || NON_NAME_WORDS.has(first)) {
    return undefined;
  }

  const result = words.join(" ");
  return result.length <= 60 ? result : undefined;
}

function detectService(text: string): string | undefined {
  const normalized = normalize(text);

  for (const service of servicesCatalog) {
    const aliases = serviceAliases[service.name] ?? [service.name];
    if (aliases.some((alias) => includesPhrase(normalized, alias))) {
      return service.name;
    }
  }

  return undefined;
}

export function extractLeadFields(text: string): ExtractedLeadFields {
  const budget = matchFirst(text, [
    /(?:or[cç]amento|budget|verba|tenho|ate|até)\s*(?:de|por|uns|aproximadamente)?\s*(R\$\s?[\d.,]+)/i,
    /(R\$\s?[\d.,]+)/i,
    /(\d{3,}\s*(?:reais|mil))/i
  ]);

  const urgency = matchFirst(text, [
    /(?:prazo|urg[eê]ncia|preciso para|quero para)\s*(?:e|é|de|para)?\s*([^.,;\n]+)/i,
    /(urgente|essa semana|hoje|amanh[aã]|este m[eê]s|proximo mes|pr[oó]ximo m[eê]s)/i
  ]);

  return {
    name: sanitizePersonOrCompany(
      matchFirst(text, [
        /(?:meu nome e|meu nome é|me chamo|sou o|sou a)\s+([^.,;\n]+)/i,
        /(?:nome:)\s*([^.,;\n]+)/i
      ])
    ),
    company: sanitizePersonOrCompany(
      matchFirst(text, [
        /(?:empresa e|empresa é|empresa:|sou da|trabalho na|trabalho no)\s+([^.,;\n]+)/i,
        /(?:minha empresa se chama)\s+([^.,;\n]+)/i
      ])
    ),
    desiredService: detectService(text),
    budget,
    urgency,
    notes: text.length > 20 ? text : undefined
  };
}
