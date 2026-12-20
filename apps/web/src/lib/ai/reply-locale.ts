import { normalizeLocale, type AiLocale } from "./ai-disclaimer";

/**
 * Regra única de idioma das respostas da IA:
 * 1. vale o idioma em que a pessoa escreveu;
 * 2. sem sinal claro (nome próprio, número, emoji), vale o idioma escolhido no site;
 * 3. sem escolha, português do Brasil.
 * Documentos pagos (PDF, DOCX, XLSX) saem sempre em português.
 */

// Uma lista de palavras por idioma; `\b` do JS não reconhece acentos, por isso a separação manual.
const words = (s: string) => new Set(s.split(/\s+/));
const PT = words(
  "meu minha meus minhas está esta não nao você voce vocês cachorro cachorra gato gata gatinho ração racao vomitando vomitou sangue tá tem como quando preciso ajuda ajude obrigado obrigada olá ola oi bom boa dia tarde noite também tambem muito comendo bebendo cocô xixi diarreia dor ele ela onde qual quais quero pra para com sem estão um uma uns umas de do da dos das no na nos nas em que o os as ao crie criar faça faca fazer gere gerar mostre mostrar monte liste explique quanto quantos quantas custa posso pode poderia meus seu sua é são sao foi mais por favor lista resumo plano vendas pedidos agenda consulta vacina vacinas remédio"
);
const ES = words(
  "mi mis está esta perro perra gato gata gatito vomitando vomitó vomito sangre tiene cómo cuándo necesito ayuda gracias hola buenos buenas días dias también mucho comiendo bebiendo diarrea dolor él ella dónde donde cuál cuáles quiero para con sin están pienso qué que no un una unos unas de del el la los las y en lo al crea crear haz hacer genera generar muestra muestre cuánto cuántos cuesta puedo puede puedes es son más por favor resumen ventas pedidos cita vacuna vacunas tengo mascota mascotas"
);
const EN = words(
  "my is are the dog dogs cat cats puppy kitten pet pets vomiting vomited threw blood has have how when need help thanks hello hi also very eating drinking diarrhea diarrhoea pain he she where which want for with without what not it isn't won't can't doesn't create make show please you can of to an this that tell write should would could your list i i'm give and in on from does did was were plan summary sales orders much many"
);

export function detectMessageLocale(message: string): AiLocale | null {
  const text = message.toLowerCase().replace(/’/g, "'");
  if (!text.trim()) return null;
  let pt = /[ãõç]/.test(text) ? 2 : 0;
  let es = /[ñ¿¡]/.test(text) ? 2 : 0;
  let en = 0;
  for (const w of text.match(/[\p{L}']+/gu) ?? []) {
    if (PT.has(w)) pt++;
    if (ES.has(w)) es++;
    if (EN.has(w)) en++;
  }
  const best = Math.max(pt, es, en);
  if (best === 0) return null;
  // Empate com português (palavras comuns às línguas): português é o padrão do site.
  if (pt === best) return "pt-BR";
  return en > es ? "en-US" : "es-ES";
}

export function replyLocale(message: string, interfaceLocale?: string | null): AiLocale {
  return detectMessageLocale(message) ?? normalizeLocale(interfaceLocale);
}

/** Linha de instrução para os prompts; repete a regra ao modelo, que enxerga a mensagem inteira. */
export function replyLanguageInstruction(locale: AiLocale): string {
  if (locale === "en-US") return "Write the whole answer in English, the language of the user's message. Do not mix languages.";
  if (locale === "es-ES") return "Escribe toda la respuesta en español, el idioma del mensaje del usuario. No mezcles idiomas.";
  return "Escreva toda a resposta em português do Brasil, o idioma da mensagem do usuário. Não misture idiomas.";
}
