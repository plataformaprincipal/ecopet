/**
 * E-mail de atualização de pedido (cliente), em pt-BR, en ou es conforme a preferência do usuário.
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
  if (p.locale === "en") return copyEn(p);
  if (p.locale === "es") return copyEs(p);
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


type Frame = {
  hello: (name: string) => string;
  policies: string;
  tracking: string;
  refunded: string;
  totalPaid: string;
};

const FRAME: Record<EmailLocale, Frame> = {
  "pt-BR": {
    hello: (name) => `Olá, ${name}!`,
    policies: "Políticas",
    tracking: "Rastreio",
    refunded: "Valor reembolsado",
    totalPaid: "Total pago",
  },
  en: {
    hello: (name) => `Hi ${name},`,
    policies: "Policies",
    tracking: "Tracking",
    refunded: "Amount refunded",
    totalPaid: "Total paid",
  },
  es: {
    hello: (name) => `¡Hola, ${name}!`,
    policies: "Políticas",
    tracking: "Seguimiento",
    refunded: "Importe reembolsado",
    totalPaid: "Total pagado",
  },
};

function copyEn(p: OrderStatusEmailParams): Copy {
  const n = `#${p.orderNumber}`;
  const total = p.total != null ? formatBrl(p.total) : null;
  const refund = p.refundAmount != null ? formatBrl(p.refundAmount) : total;
  const refundTimeline =
    "The money goes back to the same payment method: Pix usually within 2 business days; on a credit card, the refund shows up within 2 statements, depending on your bank.";
  switch (p.kind) {
    case "PAYMENT_APPROVED":
      return {
        subject: `Payment confirmed for order ${n}`,
        title: "Payment confirmed",
        lines: [
          `We received the payment for your order ${n}${total ? ` (${total})` : ""}.`,
          "The partner will now confirm and prepare your order. We'll email you at every step.",
        ],
        cta: "View order",
      };
    case "PAYMENT_FAILED":
      return {
        subject: `Payment not approved for order ${n}`,
        title: "Payment not approved",
        lines: [
          `The payment for order ${n} wasn't approved${p.reason ? ` (${p.reason})` : ""}. You haven't been charged.`,
          "You can try again with another card or pay with Pix.",
        ],
        cta: "Try again",
      };
    case "ACCEPTED":
      return {
        subject: `Order ${n} confirmed by the partner`,
        title: "Order confirmed",
        lines: [`The partner confirmed your order ${n} and will start preparing it.`],
        cta: "Track order",
      };
    case "PREPARING":
      return {
        subject: `Order ${n} is being prepared`,
        title: "Order being prepared",
        lines: [`Your order ${n} is being prepared. We'll let you know when it's on its way.`],
        cta: "Track order",
      };
    case "READY_FOR_PICKUP":
      return {
        subject: `Order ${n} is ready for pickup`,
        title: "Ready for pickup",
        lines: [`Your order ${n} is ready for pickup. See the address and hours in the order.`],
        cta: "View pickup details",
      };
    case "SHIPPED":
      return {
        subject: `Order ${n} shipped`,
        title: "Order shipped",
        lines: [`Your order ${n} is on its way.`],
        cta: "Track delivery",
      };
    case "OUT_FOR_DELIVERY":
      return {
        subject: `Order ${n} is out for delivery`,
        title: "Out for delivery",
        lines: [`Your order ${n} is out for delivery and should arrive today.`],
        cta: "Track delivery",
      };
    case "DELIVERED":
      return {
        subject: `Order ${n} delivered`,
        title: "Order delivered",
        lines: [
          `Your order ${n} was delivered. We hope your pet enjoys it!`,
          "If something is wrong or defective, contact us through the order. You can also cancel the purchase within 7 days of delivery.",
        ],
        cta: "Review order",
      };
    case "COMPLETED":
      return {
        subject: `Order ${n} completed`,
        title: "Order completed",
        lines: [`Your order ${n} is complete. Thanks for shopping at EccoPet!`],
        cta: "View order",
      };
    case "CANCELLED":
      return {
        subject: `Order ${n} cancelled`,
        title: "Order cancelled",
        lines: [
          `Your order ${n} was cancelled${p.reason ? `: ${p.reason}` : "."}`,
          p.wasPaid
            ? `Since the payment had already been approved, we'll refund ${refund ?? "the amount paid"}. You'll get another email when the refund is processed. ${refundTimeline}`
            : "You haven't been charged.",
        ],
        cta: "View order",
      };
    case "REFUNDED":
      return {
        subject: `Refund for order ${n} processed`,
        title: "Refund processed",
        lines: [`We refunded ${refund ?? "the amount"} for order ${n}.`, refundTimeline],
        cta: "View order",
      };
    case "PARTIALLY_REFUNDED":
      return {
        subject: `Partial refund for order ${n}`,
        title: "Partial refund processed",
        lines: [
          `We refunded ${p.refundAmount != null ? formatBrl(p.refundAmount) : "part of the amount"} for order ${n}. The other items continue as usual.`,
          refundTimeline,
        ],
        cta: "View order",
      };
  }
}

function copyEs(p: OrderStatusEmailParams): Copy {
  const n = `#${p.orderNumber}`;
  const total = p.total != null ? formatBrl(p.total) : null;
  const refund = p.refundAmount != null ? formatBrl(p.refundAmount) : total;
  const refundTimeline =
    "El dinero vuelve al mismo medio de pago: con Pix, en general en hasta 2 días hábiles; con tarjeta de crédito, el reembolso aparece en hasta 2 resúmenes, según tu banco.";
  switch (p.kind) {
    case "PAYMENT_APPROVED":
      return {
        subject: `Pago confirmado del pedido ${n}`,
        title: "Pago confirmado",
        lines: [
          `Recibimos el pago de tu pedido ${n}${total ? ` por ${total}` : ""}.`,
          "Ahora el socio confirmará y preparará el pedido. Te avisamos por correo en cada paso.",
        ],
        cta: "Ver pedido",
      };
    case "PAYMENT_FAILED":
      return {
        subject: `Pago no aprobado del pedido ${n}`,
        title: "Pago no aprobado",
        lines: [
          `El pago del pedido ${n} no fue aprobado${p.reason ? ` (${p.reason})` : ""}. No se cobró nada.`,
          "Puedes intentarlo de nuevo con otra tarjeta o pagar con Pix.",
        ],
        cta: "Intentar de nuevo",
      };
    case "ACCEPTED":
      return {
        subject: `Pedido ${n} confirmado por el socio`,
        title: "Pedido confirmado",
        lines: [`El socio confirmó tu pedido ${n} y empezará a prepararlo.`],
        cta: "Seguir pedido",
      };
    case "PREPARING":
      return {
        subject: `Pedido ${n} en preparación`,
        title: "Pedido en preparación",
        lines: [`Tu pedido ${n} se está preparando. Te avisamos cuando salga.`],
        cta: "Seguir pedido",
      };
    case "READY_FOR_PICKUP":
      return {
        subject: `Pedido ${n} listo para retirar`,
        title: "Listo para retirar",
        lines: [`Tu pedido ${n} ya se puede retirar. Mira la dirección y el horario en el pedido.`],
        cta: "Ver detalles del retiro",
      };
    case "SHIPPED":
      return {
        subject: `Pedido ${n} enviado`,
        title: "Pedido enviado",
        lines: [`Tu pedido ${n} está en camino.`],
        cta: "Seguir entrega",
      };
    case "OUT_FOR_DELIVERY":
      return {
        subject: `Pedido ${n} en reparto`,
        title: "En reparto",
        lines: [`Tu pedido ${n} salió para entrega y debería llegar hoy.`],
        cta: "Seguir entrega",
      };
    case "DELIVERED":
      return {
        subject: `Pedido ${n} entregado`,
        title: "Pedido entregado",
        lines: [
          `Tu pedido ${n} fue entregado. ¡Esperamos que a tu mascota le guste!`,
          "Si algo llegó mal o con defectos, contáctanos desde el pedido. También puedes desistir de la compra hasta 7 días después de recibirla.",
        ],
        cta: "Valorar pedido",
      };
    case "COMPLETED":
      return {
        subject: `Pedido ${n} completado`,
        title: "Pedido completado",
        lines: [`Tu pedido ${n} se completó. ¡Gracias por comprar en EccoPet!`],
        cta: "Ver pedido",
      };
    case "CANCELLED":
      return {
        subject: `Pedido ${n} cancelado`,
        title: "Pedido cancelado",
        lines: [
          `Tu pedido ${n} fue cancelado${p.reason ? `: ${p.reason}` : "."}`,
          p.wasPaid
            ? `Como el pago ya estaba aprobado, te devolveremos ${refund ?? "el importe pagado"}. Recibirás otro correo cuando se procese el reembolso. ${refundTimeline}`
            : "No se cobró nada.",
        ],
        cta: "Ver pedido",
      };
    case "REFUNDED":
      return {
        subject: `Reembolso del pedido ${n} procesado`,
        title: "Reembolso procesado",
        lines: [`Te devolvimos ${refund ?? "el importe"} del pedido ${n}.`, refundTimeline],
        cta: "Ver pedido",
      };
    case "PARTIALLY_REFUNDED":
      return {
        subject: `Reembolso parcial del pedido ${n}`,
        title: "Reembolso parcial procesado",
        lines: [
          `Te devolvimos ${p.refundAmount != null ? formatBrl(p.refundAmount) : "parte del importe"} del pedido ${n}. Los demás productos siguen normalmente.`,
          refundTimeline,
        ],
        cta: "Ver pedido",
      };
  }
}

const POLICY_KINDS: OrderEmailKind[] = ["CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED", "DELIVERED"];

export function renderOrderStatusEmail(p: OrderStatusEmailParams): EmailTemplateResult {
  const c = copyFor(p);
  const f = FRAME[p.locale ?? "pt-BR"];
  const subject = `${c.subject} — EccoPet`;
  const base = p.appUrl.replace(/\/$/, "");
  const policies = POLICY_KINDS.includes(p.kind)
    ? `${f.policies}: ${base}/legal/cliente/trocas · ${base}/legal/cliente/reembolso`
    : null;
  const tracking = p.trackingCode ? emailInfoRow(f.tracking, p.trackingCode) : "";
  const amountRow =
    (p.kind === "REFUNDED" || p.kind === "PARTIALLY_REFUNDED") && (p.refundAmount ?? p.total) != null
      ? emailInfoRow(f.refunded, formatBrl((p.refundAmount ?? p.total) as number))
      : p.kind === "PAYMENT_APPROVED" && p.total != null
        ? emailInfoRow(f.totalPaid, formatBrl(p.total))
        : "";

  const body = `
    ${emailTitle(c.title)}
    ${emailParagraph(escapeHtml(f.hello(p.name)))}
    ${c.lines.map((l) => emailParagraph(escapeHtml(l))).join("\n")}
    ${amountRow}
    ${tracking}
    ${emailButton(c.cta, p.orderUrl)}
    ${policies ? emailMuted(policies) : ""}`;

  const text = [
    c.title,
    "",
    f.hello(p.name),
    ...c.lines,
    p.trackingCode ? `${f.tracking}: ${p.trackingCode}` : null,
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
