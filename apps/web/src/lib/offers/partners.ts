import "server-only";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { isValidCnpj, normalizeCnpj } from "@/schemas/validation/documents-shared";
import { OfferError } from "./errors";
import { isPartnerOffer, requiresRegulatoryId, safeHttps } from "./specs";

export type PartnerInput = {
  skus: string[]; partnerName: string; legalName: string; cnpj: string; regulatoryId?: string | null;
  redirectUrl: string; description?: string | null; disclaimer?: string | null; supportContact?: string | null;
};

function validate(input: PartnerInput) {
  const skus = [...new Set(input.skus)];
  if (!skus.length || !skus.every(isPartnerOffer)) throw new OfferError("INVALID_SKUS", "Escolha ao menos uma oferta de parceiro.");
  const redirectUrl = safeHttps(input.redirectUrl);
  if (!redirectUrl) throw new OfferError("INVALID_URL", "O link do parceiro precisa começar com https://.");
  if (!isValidCnpj(input.cnpj)) throw new OfferError("INVALID_CNPJ", "CNPJ inválido.");
  return {
    skus, redirectUrl, cnpj: normalizeCnpj(input.cnpj), partnerName: input.partnerName.trim(), legalName: input.legalName.trim(),
    regulatoryId: input.regulatoryId?.trim() || null, description: input.description?.trim() || null,
    disclaimer: input.disclaimer?.trim() || null, supportContact: input.supportContact?.trim() || null,
  };
}

const audit = (actorId: string, action: "CREATE" | "UPDATE" | "DELETE", id: string, metadata: Record<string, unknown>) =>
  writeAuditLog({ actorId, action, module: "commercial_partners", resource: "CommercialPartnerChannel", resourceId: id, metadata }).catch(() => undefined);

export async function savePartner(params: { id?: string; input: PartnerInput; actorId: string }) {
  const data = validate(params.input);
  if (!params.id) {
    const row = await prisma.commercialPartnerChannel.create({ data: { ...data, createdById: params.actorId } });
    await audit(params.actorId, "CREATE", row.id, { partnerName: row.partnerName, skus: row.skus });
    return row;
  }
  const before = await prisma.commercialPartnerChannel.findUnique({ where: { id: params.id } });
  if (!before) throw new OfferError("NOT_FOUND", "Parceiro não encontrado.", 404);
  // Mudou quem é o parceiro, para onde leva ou o que vende: exige nova confirmação do contrato.
  const sensitive = before.cnpj !== data.cnpj || new URL(before.redirectUrl).host !== new URL(data.redirectUrl).host || data.skus.some((s) => !before.skus.includes(s)) || before.regulatoryId !== data.regulatoryId;
  const row = await prisma.commercialPartnerChannel.update({
    where: { id: params.id },
    data: { ...data, ...(sensitive ? { active: false, contractConfirmedAt: null, activatedAt: null, activatedById: null } : {}) },
  });
  await audit(params.actorId, "UPDATE", row.id, { partnerName: row.partnerName, skus: row.skus, deactivated: sensitive && before.active });
  return row;
}

export async function setPartnerActive(params: { id: string; active: boolean; contractConfirmed?: boolean; note?: string | null; actorId: string }) {
  const row = await prisma.commercialPartnerChannel.findUnique({ where: { id: params.id } });
  if (!row) throw new OfferError("NOT_FOUND", "Parceiro não encontrado.", 404);
  if (params.active) {
    if (!params.contractConfirmed || (params.note?.trim().length ?? 0) < 10) throw new OfferError("CONTRACT_REQUIRED", "Confirme que o contrato está assinado e descreva-o (número, data ou vigência).");
    if (row.skus.some(requiresRegulatoryId) && !row.regulatoryId) throw new OfferError("REGULATORY_REQUIRED", "Informe o registro do parceiro (SUSEP, CRMV ou equivalente) antes de ativar.");
  }
  const now = new Date();
  const updated = await prisma.commercialPartnerChannel.update({
    where: { id: row.id },
    data: params.active ? { active: true, contractConfirmedAt: now, contractNote: params.note!.trim(), activatedAt: now, activatedById: params.actorId } : { active: false },
  });
  await audit(params.actorId, "UPDATE", row.id, { active: params.active, note: params.note ?? null });
  return updated;
}

export async function activePartnersBySku(skus?: string[]) {
  const rows = await prisma.commercialPartnerChannel.findMany({ where: { active: true, ...(skus ? { skus: { hasSome: skus } } : {}) }, orderBy: { activatedAt: "asc" } });
  const out = new Map<string, Array<{ id: string; partnerName: string; legalName: string; regulatoryId: string | null; description: string | null; disclaimer: string | null; supportContact: string | null }>>();
  for (const r of rows) {
    for (const sku of r.skus) {
      const list = out.get(sku) ?? [];
      list.push({ id: r.id, partnerName: r.partnerName, legalName: r.legalName, regulatoryId: r.regulatoryId, description: r.description, disclaimer: r.disclaimer, supportContact: r.supportContact });
      out.set(sku, list);
    }
  }
  return out;
}

/** Destino do clique. Só parceiro ativo e só para oferta que ele atende. */
export async function partnerRedirect(params: { channelId: string; sku: string; userId: string | null }): Promise<string | null> {
  const row = await prisma.commercialPartnerChannel.findFirst({ where: { id: params.channelId, active: true, skus: { has: params.sku } } });
  const url = row && safeHttps(row.redirectUrl);
  if (!row || !url) return null;
  const referral = await prisma.partnerReferral.create({ data: { channelId: row.id, sku: params.sku, userId: params.userId } });
  const out = new URL(url);
  // Código da indicação para o parceiro informar a conversão. Sem dado pessoal.
  out.searchParams.set("utm_source", "eccopet");
  out.searchParams.set("ref", referral.id);
  return out.toString();
}
