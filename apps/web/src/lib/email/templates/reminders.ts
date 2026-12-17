/**
 * Lembretes automáticos ao cliente (vacina e carrinho), em pt-BR, en ou es.
 * Lógica pura: sem Prisma, sem envio.
 */
import type { EmailLocale } from "@/lib/email/templates/locale";
import {
  emailButton,
  emailHeader,
  emailMuted,
  emailParagraph,
  emailTitle,
} from "@/lib/email/templates/components/blocks";
import { emailLayout } from "@/lib/email/templates/components/layout";
import { escapeHtml } from "@/lib/email/templates/utils";
import type { EmailTemplateResult } from "@/lib/email/templates/types";

export type ReminderEmailParams =
  | {
      kind: "VACCINE_DUE";
      locale?: EmailLocale;
      appUrl: string;
      name: string;
      petName: string;
      vaccineName: string;
      dueDate: Date;
      actionUrl: string;
    }
  | {
      kind: "CART_ABANDONED";
      locale?: EmailLocale;
      appUrl: string;
      name: string;
      itemCount: number;
      actionUrl: string;
    };

type Copy = { subject: string; title: string; lines: string[]; cta: string; footer: string };

function fmtDate(d: Date, locale: EmailLocale): string {
  return d.toLocaleDateString(locale === "pt-BR" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function copyFor(p: ReminderEmailParams): Copy {
  const locale = p.locale ?? "pt-BR";
  if (p.kind === "VACCINE_DUE") {
    const date = fmtDate(p.dueDate, locale);
    if (locale === "en")
      return {
        subject: `${p.petName}'s ${p.vaccineName} vaccine is due on ${date}`,
        title: `Vaccine reminder for ${p.petName}`,
        lines: [
          `The ${p.vaccineName} vaccine you registered for ${p.petName} is due on ${date}.`,
          "Book a visit with a vet near you so the protection does not lapse.",
        ],
        cta: "Find a vet near me",
        footer: "You get this because you registered the next dose in My Pet. You can turn off reminders in your notification settings.",
      };
    if (locale === "es")
      return {
        subject: `La vacuna ${p.vaccineName} de ${p.petName} vence el ${date}`,
        title: `Recordatorio de vacuna de ${p.petName}`,
        lines: [
          `La vacuna ${p.vaccineName} que registraste para ${p.petName} vence el ${date}.`,
          "Agenda una visita con un veterinario cerca de ti para que la protección no se interrumpa.",
        ],
        cta: "Buscar veterinario cerca",
        footer: "Recibes este aviso porque registraste la próxima dosis en Mi Mascota. Puedes desactivar los recordatorios en tus notificaciones.",
      };
    return {
      subject: `A vacina ${p.vaccineName} de ${p.petName} vence em ${date}`,
      title: `Lembrete de vacina de ${p.petName}`,
      lines: [
        `A vacina ${p.vaccineName} que você cadastrou para ${p.petName} vence em ${date}.`,
        "Agende com um veterinário perto de você para a proteção não ficar em atraso.",
      ],
      cta: "Encontrar veterinário perto de mim",
      footer: "Você recebe este aviso porque cadastrou a próxima dose em Meu Pet. Dá para desligar os lembretes nas suas notificações.",
    };
  }
  const n = String(p.itemCount);
  if (locale === "en")
    return {
      subject: "You left items in your cart",
      title: "Your cart is waiting",
      lines: [`You have ${n} item(s) saved in your EccoPet cart.`, "Prices and stock can change, so finish whenever you are ready."],
      cta: "Go to my cart",
      footer: "You get this because you accepted EccoPet offers and reminders. You can turn them off in your notification settings.",
    };
  if (locale === "es")
    return {
      subject: "Dejaste productos en tu carrito",
      title: "Tu carrito te espera",
      lines: [`Tienes ${n} producto(s) guardado(s) en tu carrito de EccoPet.`, "Precios y stock pueden cambiar; termina cuando quieras."],
      cta: "Ir a mi carrito",
      footer: "Recibes esto porque aceptaste ofertas y recordatorios de EccoPet. Puedes desactivarlos en tus notificaciones.",
    };
  return {
    subject: "Você deixou itens no carrinho",
    title: "Seu carrinho está esperando",
    lines: [`Você tem ${n} item(ns) salvo(s) no seu carrinho da EccoPet.`, "Preço e estoque podem mudar, então finalize quando puder."],
    cta: "Ir para o carrinho",
    footer: "Você recebe isto porque aceitou ofertas e lembretes da EccoPet. Dá para desligar nas suas notificações.",
  };
}

const HELLO: Record<EmailLocale, (n: string) => string> = {
  "pt-BR": (n) => `Olá, ${n}!`,
  en: (n) => `Hi, ${n}!`,
  es: (n) => `¡Hola, ${n}!`,
};

export function renderReminderEmail(p: ReminderEmailParams): EmailTemplateResult {
  const locale = p.locale ?? "pt-BR";
  const c = copyFor(p);
  const subject = `${c.subject} — EccoPet`;
  const body = `
    ${emailTitle(c.title)}
    ${emailParagraph(escapeHtml(HELLO[locale](p.name)))}
    ${c.lines.map((l) => emailParagraph(escapeHtml(l))).join("\n")}
    ${emailButton(c.cta, p.actionUrl)}
    ${emailMuted(escapeHtml(c.footer))}`;
  const text = [c.title, "", HELLO[locale](p.name), ...c.lines, "", `${c.cta}: ${p.actionUrl}`, "", c.footer].join("\n");
  const html = emailLayout({ locale, previewText: c.title, appUrl: p.appUrl, content: `${emailHeader(p.appUrl)}${body}` });
  return { subject, html, text };
}

/** Texto curto para a notificação dentro do app. */
export function reminderInAppCopy(p: ReminderEmailParams): { title: string; message: string } {
  const c = copyFor(p);
  return { title: c.title, message: c.lines[0] };
}
