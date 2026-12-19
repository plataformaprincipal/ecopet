import { z } from "zod";

export const INTEGRATION_AREAS = ["AGRO", "ROBOTS", "DEVICES"] as const;
export type IntegrationArea = (typeof INTEGRATION_AREAS)[number];

const AREA_LABEL: Record<IntegrationArea, string> = { AGRO: "Agro", ROBOTS: "Robôs e automações", DEVICES: "Dispositivos" };

export const integrationRequestSchema = z.object({
  area: z.enum(INTEGRATION_AREAS),
  system: z.string().trim().min(2).max(120),
  goal: z.string().trim().min(10).max(2000),
  contact: z.string().trim().min(8).max(120),
  hasApi: z.enum(["YES", "NO", "UNKNOWN"]),
});
export type IntegrationRequest = z.infer<typeof integrationRequestSchema>;

/** Texto do chamado que a equipe recebe no Admin. */
export function integrationTicket(r: IntegrationRequest): { subject: string; description: string } {
  const api = { YES: "Sim", NO: "Não", UNKNOWN: "Não sabe" }[r.hasApi];
  return {
    subject: `Pedido de integração (${AREA_LABEL[r.area]}): ${r.system}`.slice(0, 160),
    description: [`Área: ${AREA_LABEL[r.area]}`, `Sistema ou aparelho: ${r.system}`, `Tem API: ${api}`, `Contato: ${r.contact}`, "", r.goal].join("\n"),
  };
}
