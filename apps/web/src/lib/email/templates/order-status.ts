/**
 * E-mail de atualização de pedido (cliente). Texto em PT-BR, padrão do site.
 * Lógica pura: sem Prisma, sem envio — testável isoladamente.
 */
import type { EmailLocale } from "@/lib/email/templates/locale";
import {
  emailButton,
  emailHeader,
  emailInfoRow,
  emailMuted,
  emailParagraph,
  emailTitle,
} from "@/lib/email/templates/components/blocks";
import { emailLayout } from "@/lib/email/templates/components/layout";
import { escapeHtml } from "@/lib/email/templates/utils";
import type { EmailTemplateResult } from "@/lib/email/templates/types";

/** Eventos que geram e-mail ao cliente. */
export type OrderEmailKind =
  | "PAYMENT_APPROVED"
  | "PAYMENT_FAILED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

/** Status do pedido (enum OrderStatus) → tipo de e-mail. null = não envia. */
export function orderEmailKindForStatus(status: string): OrderEmailKind | null {
  switch (status) {
    case "PAID":
      return "PAYMENT_APPROVED";
    case "CONFIRMED":
      return "ACCEPTED";
    case "PREPARING":
    case "PROCESSING":
      return "PREPARING";
    case "READY_PICKUP":
    case "READY_FOR_PICKUP":
      return "READY_FOR_PICKUP";
    case "SHIPPED":
      return "SHIPPED";
    case "OUT_FOR_DELIVERY":
      return "OUT_FOR_DELIVERY";
    case "DELIVERED":
    case "PICKED_UP":
      return "DELIVERED";
    case "COMPLETED":
      return "COMPLETED";
    case "CANCELLED":
      return "CANCELLED";
    case "REFUNDED":
      return "REFUNDED";
    case "PARTIALLY_REFUNDED":
      return "PARTIALLY_REFUNDED";
    default:
      return null;
  }
}

/** Financeiros sempre são enviados; os demais respeitam a preferência "atualizações de pedido". */
export function isFinancialOrderEmail(kind: OrderEmailKind): boolean {
  return (
    kind === "PAYMENT_APPROVED" ||
    kind === "PAYMENT_FAILED" ||
    kind === "CANCELLED" ||
    kind === "REFUNDED" ||
    kind === "PARTIALLY_REFUNDED"
  );
}

export function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export type OrderStatusEmailParams = {
  kind: OrderEmailKind;
  locale?: EmailLocale;
  appUrl: string;
  name: string;
  orderNumber: number | string;
  orderUrl: string;
  total?: number | null;
  refundAmount?: number | null;
  /** Pedido já estava pago quando foi cancelado (haverá reembolso). */
  wasPaid?: boolean;
  trackingCode?: string | null;
  reason?: string | null;
};

type Copy = { subject: string; title: string; lines: string[]; cta: string };

function copyFor(p: OrderStatusEmailParams): Copy {
  const n = `#${p.orderNumber}`;
  const total = p.total != null ? formatBrl(p.total) : null;
  const refund = p.refundAmount != null ? formatBrl(p.refundAmount) : total;
  const refundTimeline =
    "O valor volta pelo mesmo meio de pagamento: Pix em geral em até 2 dias úteis; no cartão de crédito, o estorno aparece em até 2 faturas, conforme o seu banco.";
  switch (p.kind) {
    case "PAYMENT_APPROVED":
      return {
        subject: `Pagamento confirmado — pedido ${n}`,
        title: "Pagamento confirmado",
        lines: [
          `Recebemos o pagamento do seu pedido ${n}${total ? ` no valor de ${total}` : ""}.`,
          "Agora o parceiro vai confirmar e preparar o pedido. Avisamos você por e-mail a cada etapa.",
        ],
        cta: "Ver pedido",
      };
    case "PAYMENT_FAILED":
      return {
        subject: `Pagamento não aprovado — pedido ${n}`,
        title: "Pagamento não aprovado",
        lines: [
          `O pagamento do pedido ${n} não foi aprovado${p.reason ? ` (${p.reason})` : ""}. Nada foi cobrado.`,
          "Você pode tentar de novo com outro cartão ou pagar com Pix.",
        ],
        cta: "Tentar novamente",
      };
    case "ACCEPTED":
      return {
        subject: `Pedido ${n} confirmado pelo parceiro`,
        title: "Pedido confirmado",
        lines: [`O parceiro confirmou o seu pedido ${n} e já vai começar a preparar.`],
        cta: "Acompanhar pedido",
      };
    case "PREPARING":
      return {
        subject: `Pedido ${n} em preparação`,
        title: "Pedido em preparação",
        lines: [`Seu pedido ${n} está sendo preparado. Avisamos quando sair para entrega.`],
        cta: "Acompanhar pedido",
      };
    case "READY_FOR_PICKUP":
      return {
        subject: `Pedido ${n} pronto para retirada`,
        title: "Pronto para retirada",
        lines: [`Seu pedido ${n} já pode ser retirado. Veja o endereço e o horário no pedido.`],
        cta: "Ver detalhes da retirada",
      };
    case "SHIPPED":
      return {
        subject: `Pedido ${n} enviado`,
        title: "Pedido enviado",
        lines: [`Seu pedido ${n} está a caminho.`],
        cta: "Acompanhar entrega",
      };
    case "OUT_FOR_DELIVERY":
      return {
        subject: `Pedido ${n} saiu para entrega`,
        title: "Saiu para entrega",
        lines: [`Seu pedido ${n} saiu para entrega e deve chegar hoje.`],
        cta: "Acompanhar entrega",
      };
    case "DELIVERED":
      return {
        subject: `Pedido ${n} entregue`,
        title: "Pedido entregue",
        lines: [
          `Seu pedido ${n} foi entregue. Esperamos que seu pet goste!`,
          "Se algo veio errado ou com defeito, fale com a gente pelo pedido. Você também pode desistir da compra em até 7 dias após o recebimento.",
        ],
        cta: "Avaliar pedido",
      };
    case "COMPLETED":
      return {
        subject: `Pedido ${n} concluído`,
        title: "Pedido concluído",
        lines: [`Seu pedido ${n} foi concluído. Obrigado por comprar na EccoPet!`],
        cta: "Ver pedido",
      };
    case "CANCELLED":
      return {
        subject: `Pedido ${n} cancelado`,
        title: "Pedido cancelado",
        lines: [
          `Seu pedido ${n} foi cancelado${p.reason ? `: ${p.reason}` : "."}`,
          p.wasPaid
            ? `Como o pagamento já tinha sido aprovado, vamos devolver ${refund ?? "o valor pago"}. Você recebe outro e-mail quando o reembolso for processado. ${refundTimeline}`
            : "Nenhum valor foi cobrado.",
        ],
        cta: "Ver pedido",
      };
    case "REFUNDED":
      return {
        subject: `Reembolso do pedido ${n} processado`,
        title: "Reembolso processado",
        lines: [`Devolvemos ${refund ?? "o valor"} referente ao pedido ${n}.`, refundTimeline],
        cta: "Ver pedido",
      };
    case "PARTIALLY_REFUNDED":
      return {
        subject: `Reembolso parcial do pedido ${n}`,
        title: "Reembolso parcial processado",
        lines: [
          `Devolvemos ${p.refundAmount != null ? formatBrl(p.refundAmount) : "parte do valor"} referente ao pedido ${n}. Os demais itens seguem normalmente.`,
          refundTimeline,
        ],
        cta: "Ver pedido",
      };
  }
}

const POLICY_KINDS: OrderEmailKind[] = ["CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED", "DELIVERED"];

export function renderOrderStatusEmail(p: OrderStatusEmailParams): EmailTemplateResult {
  const c = copyFor(p);
  const subject = `${c.subject} — EccoPet`;
  const base = p.appUrl.replace(/\/$/, "");
  const policies = POLICY_KINDS.includes(p.kind)
    ? `Políticas: ${base}/legal/cliente/trocas · ${base}/legal/cliente/reembolso`
    : null;
  const tracking = p.trackingCode ? emailInfoRow("Rastreio", p.trackingCode) : "";
  const amountRow =
    (p.kind === "REFUNDED" || p.kind === "PARTIALLY_REFUNDED") && (p.refundAmount ?? p.total) != null
      ? emailInfoRow("Valor reembolsado", formatBrl((p.refundAmount ?? p.total) as number))
      : p.kind === "PAYMENT_APPROVED" && p.total != null
        ? emailInfoRow("Total pago", formatBrl(p.total))
        : "";

  const body = `
    ${emailTitle(c.title)}
    ${emailParagraph(escapeHtml(`Olá, ${p.name}!`))}
    ${c.lines.map((l) => emailParagraph(escapeHtml(l))).join("\n")}
    ${amountRow}
    ${tracking}
    ${emailButton(c.cta, p.orderUrl)}
    ${policies ? emailMuted(policies) : ""}`;

  const text = [
    c.title,
    "",
    `Olá, ${p.name}!`,
    ...c.lines,
    p.trackingCode ? `Rastreio: ${p.trackingCode}` : null,
    "",
    `${c.cta}: ${p.orderUrl}`,
    policies,
  ]
    .filter((l): l is string => l != null)
    .join("\n");

  const html = emailLayout({
    locale: p.locale ?? "pt-BR",
    previewText: c.title,
    appUrl: p.appUrl,
    content: `${emailHeader(p.appUrl)}${body}`,
  });
  return { subject, html, text };
}

const STATUS_LABEL_PT: Record<string, string> = {
  PENDING: "aguardando pagamento",
  PENDING_CONFIRMATION: "aguardando confirmação",
  PAID: "pago",
  CONFIRMED: "confirmado",
  PREPARING: "em preparação",
  PROCESSING: "em preparação",
  READY_PICKUP: "pronto para retirada",
  READY_FOR_PICKUP: "pronto para retirada",
  SHIPPED: "enviado",
  OUT_FOR_DELIVERY: "saiu para entrega",
  DELIVERED: "entregue",
  PICKED_UP: "retirado",
  COMPLETED: "concluído",
  CANCELLED: "cancelado",
  REFUNDED: "reembolsado",
  PARTIALLY_REFUNDED: "reembolsado parcialmente",
};

/** Rótulo em PT-BR para mostrar ao cliente (nunca o nome do enum). */
export function orderStatusLabelPt(status: string): string {
  return STATUS_LABEL_PT[status] ?? "atualizado";
}
