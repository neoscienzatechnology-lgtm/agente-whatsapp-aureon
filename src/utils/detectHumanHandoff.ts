const HUMAN_HANDOFF_TERMS = [
  "humano",
  "atendente",
  "vendedor",
  "consultor",
  "reuniao",
  "ligacao",
  "wilian",
  "willian",
  "william"
];

const HUMAN_HANDOFF_PHRASES = [
  "falar com uma pessoa",
  "falar com pessoa",
  "uma pessoa real",
  "passa para uma pessoa",
  "me passa para uma pessoa",
  "quero uma pessoa"
];

const CLOSING_HANDOFF_PHRASES = [
  "quero fechar",
  "vamos fechar",
  "posso fechar",
  "fechar contrato",
  "fechar agora",
  "quero contratar",
  "vou contratar",
  "pode contratar",
  "pode fazer",
  "vamos comecar",
  "me manda o contrato",
  "manda o contrato",
  "enviar contrato",
  "me manda a proposta final",
  "manda a proposta final",
  "como faco para pagar",
  "qual o pix"
];

// Padroes que indicam que o cliente NAO quer humano (prefere o bot).
// Quando algum casa, suprimimos o sinal de pedido de humano.
const NEGATED_HUMAN_PATTERNS = [
  /\bnao (quero|preciso|preciso de|gostaria de) (falar com )?(um |uma )?(atendente|humano|pessoa|vendedor|consultor)/,
  /\bsem (falar com )?(atendente|humano|vendedor|consultor)/,
  /\bprefiro (o bot|continuar (com voce|por aqui)|falar com voce)/
];

export type HandoffReason = "human_request" | "closing_intent";

export type HandoffResult = {
  handoff: boolean;
  reason: HandoffReason | null;
};

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function includesWholeTerm(normalizedText: string, term: string): boolean {
  const normalizedTerm = normalizeForMatch(term);
  const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = `(?:^|\\W)${escaped}(?:$|\\W)`;

  return new RegExp(pattern, "i").test(normalizedText);
}

export function detectHandoff(text: string): HandoffResult {
  const normalized = normalizeForMatch(text);

  const isNegated = NEGATED_HUMAN_PATTERNS.some((pattern) => pattern.test(normalized));

  const asksForHuman =
    !isNegated &&
    (HUMAN_HANDOFF_TERMS.some((term) => includesWholeTerm(normalized, term)) ||
      HUMAN_HANDOFF_PHRASES.some((phrase) => normalized.includes(normalizeForMatch(phrase))));

  const wantsToClose = CLOSING_HANDOFF_PHRASES.some((phrase) => normalized.includes(normalizeForMatch(phrase)));

  if (wantsToClose) {
    return { handoff: true, reason: "closing_intent" };
  }

  if (asksForHuman) {
    return { handoff: true, reason: "human_request" };
  }

  return { handoff: false, reason: null };
}

export function detectHumanHandoff(text: string): boolean {
  return detectHandoff(text).handoff;
}
