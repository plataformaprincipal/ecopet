import { emailButton, emailHeader, emailOtpBlock } from "@/lib/email/templates/components/blocks";
import { emailLayout } from "@/lib/email/templates/components/layout";
import type { EmailLocale } from "@/lib/email/templates/locale";
import { escapeHtml } from "@/lib/email/templates/utils";

const COPY = {
  "pt-BR": {
    mfaSubject: "Seu código de acesso ao Admin EccoPet",
    mfaTitle: "Verificação em duas etapas",
    mfaBody: "Use o código abaixo para entrar no Admin. Ele vale por 10 minutos. Se não foi você, troque sua senha agora.",
    mfaLabel: "Código de acesso",
    inviteSubject: "Convite para a equipe do Admin EccoPet",
    inviteTitle: "Você foi convidado para o Admin",
    inviteBody: (profile: string) =>
      `Você recebeu acesso ao Admin da EccoPet com o perfil ${profile}. Entre com a sua conta (ou crie uma com este e-mail) e aceite o convite. O convite vale por 7 dias e cada acesso pede um código enviado para este e-mail.`,
    inviteButton: "Aceitar convite",
  },
  en: {
    mfaSubject: "Your EccoPet Admin access code",
    mfaTitle: "Two-step verification",
    mfaBody: "Use the code below to enter the Admin. It is valid for 10 minutes. If this wasn't you, change your password now.",
    mfaLabel: "Access code",
    inviteSubject: "Invitation to the EccoPet Admin team",
    inviteTitle: "You were invited to the Admin",
    inviteBody: (profile: string) =>
      `You were granted access to the EccoPet Admin with the ${profile} profile. Sign in (or create an account with this email) and accept the invitation. It is valid for 7 days, and every sign-in asks for a code sent to this email.`,
    inviteButton: "Accept invitation",
  },
  es: {
    mfaSubject: "Tu código de acceso al Admin de EccoPet",
    mfaTitle: "Verificación en dos pasos",
    mfaBody: "Usa el código de abajo para entrar al Admin. Vale por 10 minutos. Si no fuiste tú, cambia tu contraseña ahora.",
    mfaLabel: "Código de acceso",
    inviteSubject: "Invitación al equipo del Admin de EccoPet",
    inviteTitle: "Te invitaron al Admin",
    inviteBody: (profile: string) =>
      `Recibiste acceso al Admin de EccoPet con el perfil ${profile}. Inicia sesión (o crea una cuenta con este correo) y acepta la invitación. Vale por 7 días y cada acceso pide un código enviado a este correo.`,
    inviteButton: "Aceptar invitación",
  },
} as const;

function block(appUrl: string, title: string, body: string, extra: string) {
  return `${emailHeader(appUrl)}
<h1 style="font-family:Arial,Helvetica,sans-serif;font-size:20px;margin:24px 0 12px;">${escapeHtml(title)}</h1>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;margin:0;">${escapeHtml(body)}</p>
${extra}`;
}

export function adminMfaEmail(locale: EmailLocale, appUrl: string, code: string) {
  const c = COPY[locale] ?? COPY["pt-BR"];
  const html = emailLayout({ locale, appUrl, previewText: c.mfaSubject, content: block(appUrl, c.mfaTitle, c.mfaBody, emailOtpBlock(code, c.mfaLabel)) });
  return { subject: c.mfaSubject, html, text: `${c.mfaTitle}\n\n${c.mfaBody}\n\n${c.mfaLabel}: ${code}` };
}

export function adminInviteEmail(locale: EmailLocale, appUrl: string, link: string, profileLabel: string) {
  const c = COPY[locale] ?? COPY["pt-BR"];
  const body = c.inviteBody(profileLabel);
  const html = emailLayout({ locale, appUrl, previewText: c.inviteSubject, content: block(appUrl, c.inviteTitle, body, emailButton(c.inviteButton, link)) });
  return { subject: c.inviteSubject, html, text: `${c.inviteTitle}\n\n${body}\n\n${c.inviteButton}: ${link}` };
}
