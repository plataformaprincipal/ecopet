import "server-only";
import type { OfferPurchase } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { emptyDoc, type OfferDoc } from "./doc";
import { energy } from "./calc";
import { OfferError } from "./errors";

/** Documentos montados só com dados registrados: sem IA, sem estimativa. */
const date = (d: Date | null | undefined) => (d ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const SPECIES: Record<string, string> = { DOG: "Cão", CAT: "Gato", BIRD: "Ave", RODENT: "Roedor", REPTILE: "Réptil", FISH: "Peixe", OTHER: "Outro" };
const num = (n: number) => String(n).replace(".", ",");
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

async function petBundle(userId: string, petId: string | null) {
  const pet = petId
    ? await prisma.pet.findFirst({
        where: { id: petId, ownerId: userId, deletedAt: null },
        include: {
          vaccinations: true, medications: true, allergies: true, exams: true, consultations: true,
          weightRecords: { orderBy: { recordedAt: "asc" } }, events: { orderBy: { createdAt: "asc" } },
          petDocuments: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
        },
      })
    : null;
  if (!pet) throw new OfferError("PET_REQUIRED", "Pet não encontrado.");
  return pet;
}
type Bundle = Awaited<ReturnType<typeof petBundle>>;

function identity(pet: Bundle): string[][] {
  return [
    ["Nome", pet.name], ["Espécie", SPECIES[pet.species] ?? pet.species], ["Raça", pet.breed ?? ""], ["Sexo", pet.sex ?? ""],
    ["Nascimento", date(pet.birthDate)], ["Peso", pet.weight ? `${num(pet.weight)} kg` : ""], ["Cor", pet.color ?? ""],
    ["Castrado", pet.neutered ? "Sim" : "Não"], ["Microchip", pet.microchip ?? (pet.hasMicrochip ? "Sim" : "")],
  ].filter((r) => r[1]) as string[][];
}

function timeline(pet: Bundle): string[][] {
  const src = "Meu Pet";
  const rows: Array<[Date, string, string, string]> = [
    ...pet.vaccinations.map((v): [Date, string, string, string] => [v.date, "Vacina", [v.name, v.nextDue && `próxima informada: ${date(v.nextDue)}`].filter(Boolean).join(", "), src]),
    ...pet.medications.flatMap((m): Array<[Date, string, string, string]> => (m.startDate ? [[m.startDate, "Medicamento informado", [m.name, m.dosage, m.frequency].filter(Boolean).join(", "), src]] : [])),
    ...pet.exams.map((e): [Date, string, string, string] => [e.date, "Exame", [e.type, e.result].filter(Boolean).join(": "), src]),
    ...pet.consultations.map((c): [Date, string, string, string] => [c.date, "Consulta", [c.type, c.notes].filter(Boolean).join(": "), src]),
    ...pet.events.map((e): [Date, string, string, string] => [e.createdAt, "Evento", e.title, src]),
    ...pet.petDocuments.map((d): [Date, string, string, string] => [d.documentDate ?? d.createdAt, "Documento", d.name, src]),
    ...pet.weightRecords.map((w): [Date, string, string, string] => [w.recordedAt, "Peso", `${num(w.weight)} kg`, src]),
  ];
  return rows.sort((x, y) => x[0].getTime() - y[0].getTime()).map(([at, ...rest]) => [date(at), ...rest]);
}
function weightChart(pet: Bundle): OfferDoc["charts"] {
  const w = pet.weightRecords.slice(-24);
  return w.length < 2 ? [] : [{ title: "Evolução de peso", kind: "line", unit: "kg", labels: w.map((x) => date(x.recordedAt)), series: [{ name: pet.name, values: w.map((x) => x.weight) }] }];
}
const NOT_OFFICIAL = "Documento informativo gerado a partir dos registros do tutor. Não é documento oficial nem laudo veterinário.";

async function socialReport(userId: string): Promise<OfferDoc> {
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 86_400_000);
  const where = { authorId: userId, deletedAt: null };
  const [posts, followers, newFollowers] = await Promise.all([
    prisma.socialPost.findMany({ where: { ...where, createdAt: { gte: from } }, orderBy: { createdAt: "asc" }, select: { content: true, createdAt: true, _count: { select: { likes: true, comments: true, saves: true, shares: true } } } }),
    prisma.userFollow.count({ where: { followingId: userId } }),
    prisma.userFollow.count({ where: { followingId: userId, createdAt: { gte: from } } }),
  ]);
  const sum = (k: "likes" | "comments" | "saves" | "shares") => posts.reduce((s, p) => s + p._count[k], 0);
  const doc = emptyDoc("Relatório comercial do perfil", `Período de ${date(from)} a ${date(to)}.`);
  doc.sections.push({ heading: "Resumo do período", paragraphs: [], bullets: [`Publicações: ${posts.length}`, `Curtidas: ${sum("likes")}`, `Comentários: ${sum("comments")}`, `Salvamentos: ${sum("saves")}`, `Compartilhamentos: ${sum("shares")}`, `Seguidores: ${followers} (${newFollowers} novos no período)`] });
  if (posts.length) {
    doc.tables.push({ title: "Publicações", columns: ["Data", "Publicação", "Curtidas", "Comentários", "Salvos", "Compart."], rows: posts.map((p) => [date(p.createdAt), p.content.trim().slice(0, 90) || "(só mídia)", ...(["likes", "comments", "saves", "shares"] as const).map((k) => String(p._count[k]))]) });
    const last = posts.slice(-12);
    doc.charts.push({ title: "Interações por publicação", kind: "bar", unit: "", labels: last.map((p) => date(p.createdAt).slice(0, 5)), series: [{ name: "Curtidas + comentários", values: last.map((p) => p._count.likes + p._count.comments) }] });
  }
  doc.limitations.push("Alcance (pessoas que viram) não é medido por publicação na plataforma e por isso não aparece aqui.");
  return doc;
}

async function ongReport(userId: string): Promise<OfferDoc> {
  const [listings, requests, campaigns] = await Promise.all([
    prisma.adoptionListing.findMany({ where: { ongId: userId }, orderBy: { createdAt: "desc" } }),
    prisma.adoptionRequest.findMany({ where: { listing: { ongId: userId } }, include: { listing: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.campaign.findMany({ where: { ongId: userId }, orderBy: { createdAt: "desc" } }),
  ]);
  const doc = emptyDoc("Gestão institucional da ONG", `Situação em ${date(new Date())}.`);
  doc.sections.push({ heading: "Resumo", paragraphs: [], bullets: [`Animais cadastrados: ${listings.length}`, `Solicitações de adoção: ${requests.length}`, `Campanhas: ${campaigns.length}`] });
  if (listings.length) doc.tables.push({ title: "Animais", columns: ["Nome", "Espécie", "Raça", "Situação", "Cadastro"], rows: listings.map((l) => [l.name, SPECIES[l.species] ?? l.species, l.breed ?? "", l.status, date(l.createdAt)]) });
  if (requests.length) doc.tables.push({ title: "Solicitações", columns: ["Animal", "Situação", "Data"], rows: requests.map((r) => [r.listing.name, r.status, date(r.createdAt)]) });
  if (campaigns.length) doc.tables.push({ title: "Campanhas", columns: ["Título", "Situação", "Meta", "Arrecadado"], rows: campaigns.map((c) => [c.title, c.status, c.goalAmount ? brl(c.goalAmount) : "", brl(c.raisedAmount)]) });
  return doc;
}

/** Vendas reais do parceiro (Pro Starter ou superior); por produto no Pro Business. */
export async function partnerSalesReport(partnerId: string, opts: { days: number; byProduct: boolean }): Promise<OfferDoc> {
  const to = new Date();
  const from = new Date(to.getTime() - opts.days * 86_400_000);
  const orders = await prisma.order.findMany({
    where: { partnerId, createdAt: { gte: from }, status: { notIn: ["PENDING", "CANCELLED", "REFUNDED"] } },
    include: { items: true }, orderBy: { createdAt: "asc" },
  });
  const total = orders.reduce((s, o) => s + o.total, 0);
  const net = orders.reduce((s, o) => s + o.partnerAmount, 0);
  const doc = emptyDoc("Relatório de vendas", `Período de ${date(from)} a ${date(to)}. Só pedidos pagos e não estornados.`);
  doc.sections.push({ heading: "Resumo", paragraphs: [], bullets: [`Pedidos: ${orders.length}`, `Vendas: ${brl(total)}`, `A receber (já sem a comissão): ${brl(net)}`, `Ticket médio: ${brl(orders.length ? total / orders.length : 0)}`] });
  if (!orders.length) return doc;
  const byDay = new Map<string, number>();
  for (const o of orders) byDay.set(date(o.createdAt), (byDay.get(date(o.createdAt)) ?? 0) + o.total);
  doc.charts.push({ title: "Vendas por dia", kind: "bar", unit: "R$", labels: [...byDay.keys()], series: [{ name: "Vendas", values: [...byDay.values()].map((v) => Math.round(v * 100) / 100) }] });
  if (opts.byProduct) {
    const items = new Map<string, { q: number; v: number }>();
    for (const i of orders.flatMap((o) => o.items)) {
      const cur = items.get(i.name) ?? { q: 0, v: 0 };
      items.set(i.name, { q: cur.q + i.quantity, v: cur.v + i.price * i.quantity });
    }
    doc.tables.push({ title: "Por produto", columns: ["Produto", "Quantidade", "Vendas (R$)"], rows: [...items].sort((a, b) => b[1].v - a[1].v).map(([n, x]) => [n, String(x.q), num(Math.round(x.v * 100) / 100)]) });
  }
  doc.tables.push({ title: "Pedidos", columns: ["Data", "Pedido", "Situação", "Total (R$)", "A receber (R$)"], rows: orders.map((o) => [date(o.createdAt), String(o.orderNumber), o.status, num(o.total), num(o.partnerAmount)]) });
  return doc;
}

export async function buildDataDoc(p: Pick<OfferPurchase, "sku" | "userId" | "petId">, input: Record<string, string | number>): Promise<OfferDoc> {
  if (p.sku === "SOC-05") return socialReport(p.userId);
  if (p.sku === "ONG-07") return ongReport(p.userId);
  if (p.sku === "STU-04") {
    return { ...emptyDoc(String(input.title), String(input.body ?? "Álbum digital EccoPet")) };
  }
  const pet = await petBundle(p.userId, p.petId);
  if (p.sku === "DRE-06") {
    const weightKg = Number(input.weightKg);
    const r = energy({ species: pet.species, weightKg, lifeStage: String(input.lifeStage), foodKcalPer100g: input.foodKcalPer100g ? Number(input.foodKcalPer100g) : undefined });
    if (!r) throw new OfferError("SPECIES_UNSUPPORTED", "Este cálculo só vale para cães e gatos.");
    const doc = emptyDoc(`Necessidade energética de ${pet.name}`, `Estimativa para ${num(weightKg)} kg: ${num(r.mer)} kcal por dia.`);
    doc.sections.push({ heading: "Como foi calculado", paragraphs: ["RER é a energia em repouso. MER aplica um fator conforme a fase de vida."], bullets: [`RER = 70 x peso^0,75 = 70 x ${num(weightKg)}^0,75 = ${num(r.rer)} kcal/dia`, `MER = RER x fator = ${num(r.rer)} x ${num(r.factor)} = ${num(r.mer)} kcal/dia`, ...(r.gramsPerDay ? [`Quantidade = MER / energia do alimento x 100 = ${num(r.gramsPerDay)} g/dia (alimento com ${input.foodKcalPer100g} kcal por 100 g)`] : [])] });
    doc.tables.push({ title: "Parâmetros e resultado", columns: ["Item", "Valor", "Unidade"], rows: [["Peso", num(weightKg), "kg"], ["Fator MER", num(r.factor), ""], ["RER", num(r.rer), "kcal/dia"], ["MER", num(r.mer), "kcal/dia"], ...(r.gramsPerDay ? [["Alimento", num(r.gramsPerDay), "g/dia"]] : [])] });
    doc.limitations.push("Estimativa populacional: a necessidade real de cada animal pode variar bastante. Não é prescrição alimentar.", "Filhotes, gestantes, animais doentes ou em perda de peso precisam de plano definido pelo veterinário.");
    return doc;
  }
  const doc = emptyDoc(p.sku === "MPT-01" ? `Carteira digital de ${pet.name}` : p.sku === "MPT-05" ? `Dossiê documental de ${pet.name}` : `Histórico de ${pet.name}`, NOT_OFFICIAL);
  doc.tables.push({ title: "Identificação", columns: ["Campo", "Informação"], rows: identity(pet) });
  const allergies = [...pet.allergies.map((a) => a.allergen), pet.allergiesText ?? ""].filter(Boolean);
  if (allergies.length) doc.alerts.push(`Alergias informadas: ${allergies.join(", ")}`);
  const events = timeline(pet);
  if (p.sku === "MPT-01") {
    const v = events.filter((e) => e[1] === "Vacina");
    if (v.length) doc.tables.push({ title: "Vacinas registradas", columns: ["Data", "Vacina"], rows: v.map((e) => [e[0]!, e[2]!]) });
    else doc.missingData.push("Nenhuma vacina registrada no Meu Pet.");
    return doc;
  }
  if (p.sku === "MPT-05") {
    doc.tables.push({ title: "Índice de documentos", columns: ["Data", "Documento", "Tipo"], rows: pet.petDocuments.length ? pet.petDocuments.map((d) => [date(d.documentDate ?? d.createdAt), d.name, d.type]) : [["", "Nenhum documento no Meu Pet", ""]] });
    if (input.context) doc.sections.push({ heading: "Observações do tutor", paragraphs: [String(input.context)], bullets: [] });
  }
  if (events.length) doc.tables.push({ title: "Linha do tempo", columns: ["Data", "Tipo", "Registro", "Origem"], rows: events });
  else doc.missingData.push("Não há vacinas, exames, consultas ou pesos registrados no Meu Pet.");
  doc.charts.push(...weightChart(pet));
  return doc;
}
