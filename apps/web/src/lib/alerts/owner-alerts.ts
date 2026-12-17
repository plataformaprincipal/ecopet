import "server-only";

import { getAppUrl } from "@/lib/mail/config";
import { renderAdminNotificationEmail } from "@/lib/email/templates";
import { sendPlatformEmail } from "@/lib/email/provider";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { logStructured } from "@/lib/observability/logger";

/**
 * Alertas operacionais para o dono da plataforma (dinheiro real em jogo).
 *
 * Canais (configure pelo menos um no Vercel):
 * - E-mail via Resend: OWNER_ALERT_EMAIL (aceita vários, separados por vírgula)
 * - Telegram: TELEGRAM_BOT_TOKEN + TELEGRAM_ALERT_CHAT_ID
 *
 * Cada `dedupeKey` dispara no máximo 1 alerta a cada 30 minutos, para não
 * inundar a caixa de entrada quando um problema se repete.
 */
export type OwnerAlertSeverity = "P0" | "P1" | "P2";

export type OwnerAlert = {
  severity: OwnerAlertSeverity;
  title: string;
  message: string;
  /** Mesma chave = mesmo problema (agrupa repetições). */
  dedupeKey: string;
  /** Caminho no site para resolver (ex.: /admin/mercado-pago/orders). */
  actionPath?: string;
};

const DEDUPE_WINDOW_MS = 30 * 60_000;

export function ownerAlertEmails(env: Record<string, string | undefined> = process.env): string[] {
  return (env.OWNER_ALERT_EMAIL ?? "")
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
}

export function telegramAlertConfig(env: Record<string, string | undefined> = process.env) {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_ALERT_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

export function formatOwnerAlertText(alert: OwnerAlert, appUrl: string): string {
  const icon = alert.severity === "P0" ? "🚨" : alert.severity === "P1" ? "⚠️" : "ℹ️";
  const link = alert.actionPath ? `\n${appUrl.replace(/\/$/, "")}${alert.actionPath}` : "";
  return `${icon} [${alert.severity}] ${alert.title}\n\n${alert.message}${link}`.slice(0, 3800);
}

async function sendTelegram(text: string): Promise<boolean> {
  const cfg = telegramAlertConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cfg.chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Envia o alerta. Nunca lança: falha de alerta não pode quebrar pagamento. */
export async function notifyOwner(alert: OwnerAlert): Promise<{ sent: boolean; skipped?: string }> {
  try {
    const emails = ownerAlertEmails();
    const telegram = telegramAlertConfig();
    if (!emails.length && !telegram) {
      logStructured("warn", "owner.alert.unconfigured", {
        module: "alerts",
        title: alert.title,
        dedupeKey: alert.dedupeKey,
      });
      return { sent: false, skipped: "NO_CHANNEL" };
    }

    const allowed = await checkDistributedRateLimit(
      `owner-alert:${alert.dedupeKey}`,
      1,
      DEDUPE_WINDOW_MS
    ).catch(() => true);
    if (!allowed) return { sent: false, skipped: "DEDUPED" };

    const appUrl = getAppUrl();
    const text = formatOwnerAlertText(alert, appUrl);
    let sent = false;

    if (telegram) sent = (await sendTelegram(text)) || sent;

    if (emails.length) {
      const tpl = renderAdminNotificationEmail({
        locale: "pt-BR",
        appUrl,
        title: `[${alert.severity}] ${alert.title}`,
        message: alert.message,
        actionUrl: alert.actionPath ? `${appUrl.replace(/\/$/, "")}${alert.actionPath}` : undefined,
      });
      for (const to of emails) {
        const res = await sendPlatformEmail({
          event: "OWNER_ALERT",
          to,
          subject: tpl.subject,
          html: tpl.html,
          text: tpl.text,
        }).catch(() => ({ sent: false }));
        sent = Boolean(res?.sent) || sent;
      }
    }

    logStructured(sent ? "info" : "warn", "owner.alert.dispatch", {
      module: "alerts",
      severity: alert.severity,
      dedupeKey: alert.dedupeKey,
      sent,
    });
    return { sent };
  } catch {
    return { sent: false, skipped: "ERROR" };
  }
}
