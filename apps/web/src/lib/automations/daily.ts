import "server-only";

import { EmailStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/lib/mail/config";
import { sendPlatformEmail } from "@/lib/email/provider";
import { getUserEmailLocale } from "@/lib/email/templates";
import { renderReminderEmail, reminderInAppCopy, type ReminderEmailParams } from "@/lib/email/templates/reminders";
import { createNotification } from "@/lib/notifications/notification-service";
import { notifyOwner } from "@/lib/alerts/owner-alerts";
import { runMercadoPagoReconciliation } from "@/lib/mercado-pago/reconciliation";
import { cartAbandonWindow, vaccineDueWindow } from "@/lib/automations/windows";

const MAX_PER_RUN = 200;

async function alreadyNotified(userId: string, dedupeKey: string): Promise<boolean> {
  const hit = await prisma.notification
    .findFirst({ where: { userId, metadata: { path: ["dedupeKey"], equals: dedupeKey } }, select: { id: true } })
    .catch(() => null);
  return Boolean(hit);
}

async function emailSentRecently(to: string, subject: string, sinceDays: number): Promise<boolean> {
  const hit = await prisma.emailLog
    .findFirst({
      where: {
        recipient: to,
        subject,
        status: EmailStatus.SENT,
        createdAt: { gte: new Date(Date.now() - sinceDays * 86_400_000) },
      },
      select: { id: true },
    })
    .catch(() => null);
  return Boolean(hit);
}

async function deliver(params: {
  userId: string;
  email: string | null;
  sendEmail: boolean;
  dedupeKey: string;
  emailDedupeDays: number;
  type: "APPOINTMENT" | "PRODUCT";
  template: ReminderEmailParams;
}): Promise<{ inApp: boolean; email: boolean }> {
  const out = { inApp: false, email: false };
  if (!(await alreadyNotified(params.userId, params.dedupeKey))) {
    const copy = reminderInAppCopy(params.template);
    const n = await createNotification({
      userId: params.userId,
      type: params.type,
      title: copy.title,
      message: copy.message,
      actionUrl: params.template.actionUrl,
      metadata: { dedupeKey: params.dedupeKey, automation: params.template.kind },
    }).catch(() => null);
    out.inApp = Boolean(n);
  }
  if (params.sendEmail && params.email) {
    const tpl = renderReminderEmail(params.template);
    if (!(await emailSentRecently(params.email, tpl.subject, params.emailDedupeDays))) {
      const res = await sendPlatformEmail({
        event: params.template.kind === "VACCINE_DUE" ? "VACCINE_REMINDER" : "CART_REMINDER",
        to: params.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      }).catch(() => ({ sent: false }));
      out.email = Boolean(res.sent);
    }
  }
  return out;
}

/** Vacinas com próxima dose nos próximos 7 dias: aviso no app e por e-mail. */
export async function runVaccineReminders(now = new Date()) {
  const { from, to } = vaccineDueWindow(now);
  const appUrl = getAppUrl().replace(/\/$/, "");
  const rows = await prisma.vaccination.findMany({
    where: { nextDue: { gte: from, lte: to }, pet: { deletedAt: null } },
    select: {
      id: true,
      name: true,
      nextDue: true,
      pet: {
        select: {
          id: true,
          name: true,
          owner: {
            select: {
              id: true,
              email: true,
              name: true,
              preferences: true,
              notificationPreference: { select: { appointmentUpdates: true } },
            },
          },
        },
      },
    },
    take: MAX_PER_RUN,
  });

  let inApp = 0;
  let email = 0;
  for (const v of rows) {
    const owner = v.pet.owner;
    if (!owner || !v.nextDue) continue;
    const day = v.nextDue.toISOString().slice(0, 10);
    const res = await deliver({
      userId: owner.id,
      email: owner.email,
      sendEmail: owner.notificationPreference?.appointmentUpdates !== false,
      dedupeKey: `vaccine:${v.id}:${day}`,
      emailDedupeDays: 30,
      type: "APPOINTMENT",
      template: {
        kind: "VACCINE_DUE",
        locale: getUserEmailLocale(owner.preferences),
        appUrl,
        name: owner.name?.split(" ")[0] || "tutor(a)",
        petName: v.pet.name,
        vaccineName: v.name,
        dueDate: v.nextDue,
        actionUrl: `${appUrl}/veterinarios`,
      },
    });
    if (res.inApp) inApp += 1;
    if (res.email) email += 1;
  }
  return { checked: rows.length, inApp, email };
}

/**
 * Carrinho com itens parado entre 24 h e 7 dias, sem pedido depois disso.
 * No app sempre (respeitando a preferência de produtos); e-mail só com marketing aceito (LGPD).
 */
export async function runAbandonedCartReminders(now = new Date()) {
  const { from, to } = cartAbandonWindow(now);
  const appUrl = getAppUrl().replace(/\/$/, "");
  const carts = await prisma.cart.findMany({
    where: { userId: { not: null }, updatedAt: { gte: from, lte: to }, items: { some: {} } },
    select: {
      id: true,
      updatedAt: true,
      _count: { select: { items: true } },
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          preferences: true,
          notificationPreference: { select: { marketingEnabled: true } },
        },
      },
    },
    take: MAX_PER_RUN,
  });

  let inApp = 0;
  let email = 0;
  for (const cart of carts) {
    const user = cart.user;
    if (!user) continue;
    const ordered = await prisma.order.findFirst({
      where: { userId: user.id, createdAt: { gte: cart.updatedAt } },
      select: { id: true },
    });
    if (ordered) continue;
    const res = await deliver({
      userId: user.id,
      email: user.email,
      sendEmail: user.notificationPreference?.marketingEnabled === true,
      dedupeKey: `cart:${cart.id}:${cart.updatedAt.toISOString().slice(0, 10)}`,
      emailDedupeDays: 7,
      type: "PRODUCT",
      template: {
        kind: "CART_ABANDONED",
        locale: getUserEmailLocale(user.preferences),
        appUrl,
        name: user.name?.split(" ")[0] || "tutor(a)",
        itemCount: cart._count.items,
        actionUrl: `${appUrl}/carrinho`,
      },
    });
    if (res.inApp) inApp += 1;
    if (res.email) email += 1;
  }
  return { checked: carts.length, inApp, email };
}

/** Conciliação diária com o Mercado Pago; avisa o dono se houver divergência nova. */
export async function runDailyReconciliation() {
  const report = await runMercadoPagoReconciliation({ limit: 200 });
  if (report.issuesCreated > 0 || report.deadLetters > 0) {
    await notifyOwner({
      severity: report.issuesCreated > 0 ? "P1" : "P2",
      title: "Conciliação Mercado Pago com pendências",
      message: `Novas divergências: ${report.issuesCreated}. Webhooks sem processar (dead letter): ${report.deadLetters}. Falhas/retry nos últimos 7 dias: ${report.failedOrRetry}.`,
      dedupeKey: `mp-reconcile:${report.checkedAt.slice(0, 10)}`,
      actionPath: "/admin/mercado-pago",
    }).catch(() => null);
  }
  return report;
}

/** Roda todas as automações diárias; uma falha não impede as outras. */
export async function runDailyAutomations(now = new Date()) {
  const settle = async <T,>(fn: () => Promise<T>) => {
    try {
      return { ok: true as const, result: await fn() };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message.slice(0, 200) };
    }
  };
  const [vaccines, carts, reconciliation] = [
    await settle(() => runVaccineReminders(now)),
    await settle(() => runAbandonedCartReminders(now)),
    await settle(() => runDailyReconciliation()),
  ];
  return { vaccines, carts, reconciliation };
}
