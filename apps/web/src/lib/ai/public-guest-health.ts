/**
 * Triagem de saúde do chat público (visitante sem sessão).
 *
 * Lógica pura: sem Prisma, sem OpenAI, sem secrets — testável isoladamente.
 *
 * Objetivo: quando o visitante descreve um sintoma do próprio pet ("meu cachorro
 * está vomitando"), a IA deve orientar — e não pedir login. Sinais de alerta
 * levam direto à Emergência EccoPet, mesmo que a OpenAI esteja indisponível.
 */
import type { AiLocale } from "@/lib/ai/ai-disclaimer";

export const EMERGENCY_PATH = "/marketplace/emergencia";
export const VET_SERVICES_PATH = "/marketplace/servicos";

/* -------------------------------------------------------------------------- */
/* Idioma da mensagem                                                          */
/* -------------------------------------------------------------------------- */

const PT_MARKERS =
  /\b(meu|minha|meus|minhas|est[áa]|n[ãa]o|voc[êe]|cachorro|cachorra|gatinho|ra[çc][ãa]o|vomitando|vomitou|sangue|t[áa]|tem|como|quando|preciso|ajuda|obrigad[oa]|ol[áa]|oi|bom dia|boa tarde|boa noite|tamb[ée]m|muito|comendo|bebendo|cocô|xixi|diarreia|dor|ele|ela|onde|qual|quero|pra|para|com|sem|est[ãa]o)\b/gi;
const ES_MARKERS =
  /\b(mi|mis|est[áa]|perro|perra|gatito|vomitando|vomit[óo]|sangre|tiene|c[óo]mo|cu[áa]ndo|necesito|ayuda|gracias|hola|buenos d[ií]as|tambi[ée]n|mucho|comiendo|bebiendo|diarrea|dolor|[ée]l|ella|d[óo]nde|cu[áa]l|quiero|para|con|sin|est[áa]n|pienso|qu[ée]|no)\b/gi;
const EN_MARKERS =
  /\b(my|is|are|the|dog|cat|puppy|kitten|vomiting|vomited|threw up|blood|has|have|how|when|need|help|thanks|hello|hi|also|very|eating|drinking|diarrh?ea|pain|he|she|where|which|want|for|with|without|what|not|it|isn'?t|won'?t|can'?t|doesn'?t)\b/gi;

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

/**
 * Detecta o idioma da mensagem (PT/ES/EN). Retorna null quando não há sinal
 * suficiente — o chamador decide o padrão (PT-BR).
 */
export function detectMessageLocale(message: string): AiLocale | null {
  const text = message.toLowerCase();
  if (!text.trim()) return null;
  // Caracteres exclusivos são sinais fortes.
  const ptStrong = /[ãõç]|\b(n[ãa]o|voc[êe])\b/.test(text) ? 2 : 0;
  const esStrong = /[ñ¿¡]/.test(text) ? 2 : 0;
  const pt = countMatches(text, PT_MARKERS) + ptStrong;
  const es = countMatches(text, ES_MARKERS) + esStrong;
  const en = countMatches(text, EN_MARKERS);
  const best = Math.max(pt, es, en);
  if (best === 0) return null;
  // Empate PT/ES (palavras comuns às duas línguas): PT-BR é o padrão do site.
  if (pt === best) return "pt-BR";
  if (en === best && en > es) return "en-US";
  if (es === best) return "es-ES";
  return "pt-BR";
}

/**
 * Idioma da resposta: o idioma da mensagem vence o da interface.
 * Sem sinal claro, usa PT-BR (padrão do site), não o idioma da interface.
 */
export function resolveReplyLocale(message: string, _interfaceLocale?: string | null): AiLocale {
  return detectMessageLocale(message) ?? "pt-BR";
}

/* -------------------------------------------------------------------------- */
/* Sintomas e sinais de alerta                                                 */
/* -------------------------------------------------------------------------- */

/** Sinais de alerta: orientar a ir ao veterinário AGORA. */
const RED_FLAG_PATTERNS: RegExp[] = [
  // Respiração
  /\b(n[ãa]o\s+(consegue|est[áa])\s+respir\w*|falta\s+de\s+ar|respira(ndo|[çc][ãa]o)\s+(com\s+dificuldade|ofegante|dif[íi]cil)|dificuldade\s+(para|pra|de)\s+respirar|engasg\w*|sufoc\w*|l[íi]ngua\s+(roxa|azul)|gengiva\s+(roxa|azul|branca|p[áa]lida))/i,
  /\b(can'?t\s+breathe|not\s+breathing|trouble\s+breathing|struggling\s+to\s+breathe|choking|blue\s+(gums|tongue)|pale\s+gums)\b/i,
  /\b(no\s+puede\s+respirar|dificultad\s+para\s+respirar|se\s+est[áa]\s+ahogando|enc[íi]as\s+(p[áa]lidas|azules|moradas))\b/i,
  // Convulsão / desmaio / inconsciência
  /\b(convuls\w*|ataque\s+epil\w*|desmai\w*|inconscien\w*|n[ãa]o\s+(acorda|reage|responde|levanta)|desacordad\w*|tremendo\s+muito|colapso|caiu\s+e\s+n[ãa]o)/i,
  /\b(seizure\w*|convulsion\w*|fainted|collapsed?|unconscious|unresponsive|won'?t\s+wake)\b/i,
  /\b(convulsi\w*|se\s+desmay\w*|inconsciente|no\s+reacciona|no\s+despierta)\b/i,
  // Sangramento / trauma
  /\b(sangrando|sangramento|sangrou|perdendo\s+sangue|muito\s+sangue|hemorrag\w*|atropelad\w*|atropelo|caiu\s+de|queda\s+de|fratur\w*|osso\s+quebrad\w*|mordid\w*\s+por|ferida\s+(grande|funda|profunda))/i,
  /\b(bleeding|lots\s+of\s+blood|hit\s+by\s+a\s+car|run\s+over|broken\s+(bone|leg)|fracture|deep\s+wound|bitten\s+by)\b/i,
  /\b(sangrado|sangrando|mucha\s+sangre|atropellad\w*|fractura|hueso\s+roto|herida\s+profunda)\b/i,
  // Intoxicação / ingestão perigosa
  /\b(envenen\w*|intoxica\w*|veneno|chumbinho|raticida|comeu\s+(chocolate|uva|passas?|cebola|alho|xilitol|rem[ée]dio|medicamento|veneno|pilha|osso)|engoliu|ingeriu)/i,
  /\b(poison\w*|toxic|ate\s+(chocolate|grapes?|raisins?|onions?|garlic|xylitol|medication|pills?|rat\s+poison)|swallowed)\b/i,
  /\b(envenenad\w*|intoxicad\w*|veneno|comi[óo]\s+(chocolate|uvas?|pasas?|cebolla|ajo|xilitol|medicamento)|se\s+trag[óo])\b/i,
  // Barriga distendida / tentativa de vomitar sem sucesso (torção gástrica)
  /\b(barriga\s+(inchada|dura|estufada|distendida)|abd[ôo]men\s+(inchado|distendido|duro)|tenta\s+vomitar\s+e\s+n[ãa]o\s+(sai|consegue))/i,
  /\b(bloated|swollen\s+(belly|abdomen)|distended|retching\s+(but\s+)?nothing|dry\s+heaving)\b/i,
  /\b(barriga\s+hinchada|abdomen\s+(hinchado|distendido)|intenta\s+vomitar\s+y\s+no)\b/i,
  // Urina bloqueada (sobretudo gatos machos)
  /\b(n[ãa]o\s+(consegue|est[áa]\s+conseguindo)\s+(fazer\s+xixi|urinar)|sem\s+urinar|xixi\s+com\s+sangue|for[çc]a\s+(para|pra)\s+urinar)/i,
  /\b(can'?t\s+(pee|urinate)|straining\s+to\s+(pee|urinate)|no\s+urine)\b/i,
  /\b(no\s+puede\s+(orinar|hacer\s+pis)|sin\s+orinar)\b/i,
  // Calor / temperatura
  /\b(insola[çc][ãa]o|hipertermia|muito\s+quente\s+e\s+ofegante|heatstroke|heat\s+stroke|golpe\s+de\s+calor)\b/i,
  // Vômito/diarreia graves
  /\b(v[ôo]mito|vomit\w*|diarr?eia)\s+(com\s+sangue|o\s+dia\s+todo|sem\s+parar|v[áa]rias\s+vezes|h[áa]\s+mais\s+de\s+(um|1|dois|2)\s+dias?)/i,
  /\b(vomit\w*|diarrh?ea)\s+(with\s+blood|all\s+day|non[-\s]?stop|for\s+(two|2|several)\s+days)\b/i,
  // Parto difícil
  /\b(parto\s+(dif[íi]cil|complicado)|filhote\s+preso|em\s+trabalho\s+de\s+parto\s+h[áa]\s+horas|difficult\s+(birth|labor)|puppy\s+stuck)\b/i,
];

/** Sintomas comuns: orientar e indicar consulta. */
const SYMPTOM_PATTERN =
  /\b(v[ôo]mit\w*|vomit\w*|threw\s+up|throwing\s+up|diarr?h?eia|diarrh?ea|diarrea|fezes\s+mole\w*|coc[ôo]\s+mole|tos(se|sindo)|cough\w*|espirr\w*|sneez\w*|febre|fever|fiebre|quente|mancando|mancar|manca|limp\w*|cojea\w*|co[çc]ando|co[çc]eira|itch\w*|picaz[óo]n|rasca\w*|ferid\w*|wound|herida|caroço|n[óo]dulo|lump|bulto|n[ãa]o\s+(quer\s+)?(come|comer|bebe|beber)|sem\s+(apetite|fome)|not\s+eating|won'?t\s+eat|no\s+come|ap[áa]tic\w*|lethargic|let[áa]rgic\w*|abatid\w*|triste|desanimad\w*|dor|doendo|dolor|pain|hurt\w*|choran\w*|ganind\w*|olho\s+(vermelho|inchado|lacrimejando)|secre[çc][ãa]o|red\s+eye|ojo\s+rojo|orelha|ouvido|ear\s+infection|o[íi]do|pulga\w*|carrapat\w*|flea\w*|tick\w*|garrapata\w*|queda\s+de\s+pelo|perdendo\s+pelo|hair\s+loss|ca[íi]da\s+de\s+pelo|xixi|urin\w*|pee|orina\w*|inchad\w*|swollen|hinchad\w*|tremend\w*|trembl\w*|shaking|temblan\w*|baba\w*|drool\w*|mal\s+h[áa]lito|bad\s+breath|doente|sick|enferm\w*|passando\s+mal|n[ãa]o\s+est[áa]\s+bem|not\s+well|no\s+est[áa]\s+bien|machucad\w*|injur\w*|lastimad\w*|sintoma\w*|symptom\w*|s[íi]ntoma\w*)/i;

const PET_PATTERN =
  /\b(pet|pets|c[ãa]o|c[ãa]es|cachorr\w*|cadel\w*|filhote\w*|gat[oa]s?|gatinh\w*|felin\w*|canin\w*|dog|dogs|puppy|puppies|cat|cats|kitten\w*|perr[oa]s?|cachorr\w*|mascota\w*|p[áa]ssaro|ave|coelho|hamster|calopsita|bird|rabbit|conejo)\b/i;

export type GuestHealthAssessment =
  | { kind: "none" }
  | { kind: "symptom"; urgent: false }
  | { kind: "emergency"; urgent: true };

/**
 * Classifica se a mensagem descreve um problema de saúde do pet.
 * Sinal de alerta sozinho já conta (ex.: "está convulsionando").
 */
export function assessGuestHealth(message: string): GuestHealthAssessment {
  const text = message.trim();
  if (!text) return { kind: "none" };
  if (RED_FLAG_PATTERNS.some((p) => p.test(text))) return { kind: "emergency", urgent: true };
  if (SYMPTOM_PATTERN.test(text) && (PET_PATTERN.test(text) || /\b(ele|ela|he|she|it|[ée]l)\b/i.test(text))) {
    return { kind: "symptom", urgent: false };
  }
  // Sintoma sem pet explícito ("está vomitando desde ontem") — trate como saúde.
  if (SYMPTOM_PATTERN.test(text) && /\b(est[áa]|is|has|tem|tiene)\b/i.test(text)) {
    return { kind: "symptom", urgent: false };
  }
  return { kind: "none" };
}

/* -------------------------------------------------------------------------- */
/* Textos                                                                      */
/* -------------------------------------------------------------------------- */

const RED_FLAGS_LIST: Record<AiLocale, string> = {
  "pt-BR":
    "**Procure atendimento veterinário imediatamente se houver:** dificuldade para respirar ou gengiva roxa/branca; convulsão ou desmaio; sangramento ou atropelamento; suspeita de intoxicação (veneno, chocolate, remédio); barriga inchada com tentativas de vômito sem sucesso; não conseguir fazer xixi; vômito ou diarreia com sangue ou sem parar.",
  "en-US":
    "**Get veterinary care immediately if you see:** trouble breathing or blue/pale gums; seizure or collapse; bleeding or being hit by a car; possible poisoning (rat poison, chocolate, medication); swollen belly with unproductive retching; unable to pee; vomiting or diarrhea with blood or non-stop.",
  "es-ES":
    "**Busca atención veterinaria de inmediato si hay:** dificultad para respirar o encías azuladas/pálidas; convulsión o desmayo; sangrado o atropello; posible intoxicación (veneno, chocolate, medicamentos); barriga hinchada con arcadas sin vómito; no puede orinar; vómito o diarrea con sangre o sin parar.",
};

const EMERGENCY_REPLY: Record<AiLocale, (path: string) => string> = {
  "pt-BR": (path) =>
    [
      "🚨 **Isso pode ser uma emergência.** Leve seu pet a um veterinário **agora** — não espere melhorar sozinho.",
      "",
      `👉 [Abrir Emergência EccoPet](${path}) para ver clínicas e plantões 24h perto de você.`,
      "",
      "**Enquanto isso:**",
      "- Mantenha o pet calmo, aquecido e em local seguro.",
      "- **Não** dê remédios humanos, leite, óleo nem provoque vômito sem orientação veterinária.",
      "- Se ele comeu algo tóxico, leve a embalagem junto.",
      "- Ligue para a clínica no caminho para avisar que está chegando.",
    ].join("\n"),
  "en-US": (path) =>
    [
      "🚨 **This may be an emergency.** Take your pet to a vet **now** — don't wait for it to pass.",
      "",
      `👉 [Open EccoPet Emergency](${path}) to find 24h clinics near you.`,
      "",
      "**Meanwhile:**",
      "- Keep your pet calm, warm and in a safe place.",
      "- **Don't** give human medicine, milk or oil, and don't induce vomiting without a vet's advice.",
      "- If they ate something toxic, bring the packaging.",
      "- Call the clinic on the way so they're ready.",
    ].join("\n"),
  "es-ES": (path) =>
    [
      "🚨 **Esto puede ser una emergencia.** Lleva a tu mascota al veterinario **ahora** — no esperes a que pase.",
      "",
      `👉 [Abrir Emergencia EccoPet](${path}) para ver clínicas 24h cerca de ti.`,
      "",
      "**Mientras tanto:**",
      "- Mantén a tu mascota tranquila, abrigada y en un lugar seguro.",
      "- **No** le des medicamentos humanos, leche ni aceite, ni provoques el vómito sin indicación veterinaria.",
      "- Si comió algo tóxico, lleva el envase.",
      "- Llama a la clínica en el camino para avisar.",
    ].join("\n"),
};

/** Resposta determinística para sinais de alerta (não depende da OpenAI). */
export function guestEmergencyReply(locale: AiLocale): string {
  return EMERGENCY_REPLY[locale](EMERGENCY_PATH);
}

/** Rodapé obrigatório em qualquer resposta de saúde. */
export function guestHealthFooter(locale: AiLocale): string {
  const vets: Record<AiLocale, string> = {
    "pt-BR": `Encontre um veterinário: [Emergência 24h](${EMERGENCY_PATH}) · [Clínicas e serviços](${VET_SERVICES_PATH})`,
    "en-US": `Find a vet: [24h Emergency](${EMERGENCY_PATH}) · [Clinics and services](${VET_SERVICES_PATH})`,
    "es-ES": `Encuentra un veterinario: [Emergencia 24h](${EMERGENCY_PATH}) · [Clínicas y servicios](${VET_SERVICES_PATH})`,
  };
  return `${RED_FLAGS_LIST[locale]}\n\n${vets[locale]}`;
}

/** Orientação básica quando a OpenAI está indisponível. */
export function guestHealthFallbackReply(locale: AiLocale): string {
  const body: Record<AiLocale, string> = {
    "pt-BR": [
      "Sinto muito que seu pet não esteja bem. Algumas orientações gerais enquanto você observa:",
      "- Ofereça água fresca em pequenas quantidades. Se houve vômito, espere algumas horas antes de oferecer comida.",
      "- Anote quando começou, quantas vezes aconteceu e se ele está comendo, bebendo e fazendo xixi normalmente.",
      "- Não dê remédios de uso humano sem orientação veterinária.",
      "- Se não melhorar em 24 horas (ou 12 horas em filhotes, idosos e gatos), marque uma consulta.",
    ].join("\n"),
    "en-US": [
      "I'm sorry your pet isn't feeling well. Some general guidance while you watch them:",
      "- Offer fresh water in small amounts. After vomiting, wait a few hours before offering food.",
      "- Note when it started, how often it happens and whether they're eating, drinking and peeing normally.",
      "- Don't give human medicine without a vet's advice.",
      "- If there's no improvement in 24 hours (12 hours for puppies, seniors and cats), book a vet visit.",
    ].join("\n"),
    "es-ES": [
      "Siento que tu mascota no esté bien. Algunas orientaciones generales mientras la observas:",
      "- Ofrece agua fresca en poca cantidad. Si vomitó, espera unas horas antes de darle comida.",
      "- Anota cuándo empezó, cuántas veces ocurrió y si come, bebe y orina con normalidad.",
      "- No le des medicamentos humanos sin indicación veterinaria.",
      "- Si no mejora en 24 horas (12 horas en cachorros, mayores y gatos), pide una consulta.",
    ].join("\n"),
  };
  return `${body[locale]}\n\n${guestHealthFooter(locale)}`;
}

/** Instruções extras do system prompt para perguntas de saúde. */
export function guestHealthSystemLines(locale: AiLocale): string[] {
  const lines: Record<AiLocale, string[]> = {
    "pt-BR": [
      "O visitante descreveu um problema de saúde do pet. Isso NÃO exige login: oriente agora.",
      "Dê orientação de primeiros cuidados segura e geral (hidratação, observação, o que evitar), em até 6 tópicos curtos.",
      "Nunca diagnostique com certeza nem prescreva medicamento ou dose.",
      "Pergunte 1 ou 2 coisas úteis (idade, há quanto tempo, se come e bebe) e diga quando procurar um veterinário.",
      "Não repita a lista de sinais de alerta: ela é adicionada automaticamente ao final.",
    ],
    "en-US": [
      "The visitor described a pet health problem. This does NOT require sign-in: help now.",
      "Give safe, general first-care guidance (hydration, what to watch, what to avoid), in up to 6 short bullets.",
      "Never give a definitive diagnosis or prescribe medication or doses.",
      "Ask 1 or 2 useful questions (age, how long, eating and drinking) and say when to see a vet.",
      "Don't repeat the warning-signs list: it is appended automatically.",
    ],
    "es-ES": [
      "El visitante describió un problema de salud de su mascota. Esto NO requiere iniciar sesión: ayuda ahora.",
      "Da orientación general y segura de primeros cuidados (hidratación, qué observar, qué evitar), en hasta 6 puntos breves.",
      "Nunca des un diagnóstico definitivo ni recetes medicamentos o dosis.",
      "Haz 1 o 2 preguntas útiles (edad, desde cuándo, si come y bebe) y di cuándo ir al veterinario.",
      "No repitas la lista de señales de alarma: se añade automáticamente al final.",
    ],
  };
  return lines[locale];
}
