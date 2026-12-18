"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supportApi, type SupportTicketItem } from "@/lib/messages/client-api";

export function SupportHub({ admin = false }: { admin?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const path = admin ? `/api/admin/support/tickets${q ? `?q=${encodeURIComponent(q)}` : ""}` : `/api/support/tickets${q ? `?q=${encodeURIComponent(q)}` : ""}`;
      const res = await fetch(path, { credentials: "include" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setTickets(json.data.items);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    } finally {
      setLoading(false);
    }
  }, [admin, q]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{admin ? "Suporte — Admin" : "Meu Suporte"}</h1>
        {!admin && (
          <Button asChild><Link href="/dashboard/support/new">{t("fnd.supportHub.novoChamado")}</Link></Button>
        )}
      </div>
      <Input placeholder={t("fnd.supportHub.buscarPorAssunto")} value={q} onChange={(e) => setQ(e.target.value)} />
      {loading && <p className="text-sm text-muted-foreground">{t("fnd.supportHub.carregando")}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && tickets.length === 0 && <p className="text-sm text-muted-foreground">{t("fnd.supportHub.nenhumChamadoEncontrado")}</p>}
      <div className="space-y-2">
        {tickets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => router.push(admin ? `/dashboard/admin/support/${t.id}` : `/dashboard/support/${t.id}`)}
            className="w-full rounded-xl border p-4 text-left hover:bg-muted/40"
          >
            <p className="font-semibold">#{t.number} — {t.subject}</p>
            <p className="text-xs text-muted-foreground">{t.status} · {t.priority} · {t.category}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SupportTicketForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { ticket } = await supportApi.createTicket({ subject, description, category: "OTHER" });
      router.push(`/dashboard/support/${ticket.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-xl font-bold">{t("fnd.supportHub.novoChamadoDeSuporte")}</h1>
      <Input placeholder="Assunto" value={subject} onChange={(e) => setSubject(e.target.value)} required />
      <textarea
        className="min-h-32 w-full rounded-md border p-3 text-sm"
        placeholder={t("fnd.supportHub.descrevaSeuProblema")}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        required
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading}>{loading ? "Enviando..." : "Abrir chamado"}</Button>
    </form>
  );
}

export function SupportTicketView({ ticketId, admin = false }: { ticketId: string; admin?: boolean }) {
  const { t } = useTranslation();
  const [ticket, setTicket] = useState<SupportTicketItem | null>(null);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const path = admin ? `/api/admin/support/tickets/${ticketId}` : `/api/support/tickets/${ticketId}`;
    const res = await fetch(path, { credentials: "include" });
    const json = await res.json();
    if (json.success) setTicket(json.data.ticket);
  }, [admin, ticketId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    try {
      await supportApi.sendTicketMessage(ticketId, content);
      setContent("");
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro");
    }
  }

  if (!ticket) return <p className="p-6 text-sm">{t("fnd.supportHub.carregandoTicket")}</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-xl font-bold">#{ticket.number} — {ticket.subject}</h1>
      <p className="text-sm text-muted-foreground">{ticket.description}</p>
      {admin && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => supportApi.updateTicket(ticketId, { action: "assign" })}>Assumir</Button>
          <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "IN_PROGRESS" })}>{t("fnd.supportHub.emAnalise")}</Button>
          <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "WAITING_USER" })}>{t("fnd.supportHub.aguardandoUsuario")}</Button>
          <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "RESOLVED" })}>Resolver</Button>
          <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "CLOSED" })}>{t("fnd.supportHub.fechar")}</Button>
          <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "OPEN" })}>Reabrir</Button>
          <select
            className="rounded-md border px-2 text-sm"
            defaultValue={ticket.priority}
            onChange={(e) => void supportApi.updateTicket(ticketId, { priority: e.target.value })}
            aria-label="Prioridade"
          >
            <option value="LOW">Baixa</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">Alta</option>
            <option value="URGENT">Urgente</option>
          </select>
        </div>
      )}
      {!admin && (
        <Button size="sm" variant="outline" onClick={() => supportApi.updateTicket(ticketId, { status: "CLOSED" })}>{t("fnd.supportHub.fecharChamado")}</Button>
      )}
      {ticket.conversation?.id && (
        <Link href={`/dashboard/messages/${ticket.conversation.id}`} className="text-sm text-ecopet-green hover:underline">
          {t("fnd.supportHub.abrirConversaDoChamado")}
        </Link>
      )}
      <form onSubmit={send} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Input value={content} onChange={(e) => setContent(e.target.value)} placeholder={admin ? "Responder ou nota interna..." : "Responder..."} />
          <Button type="submit">{t("fnd.supportHub.enviar")}</Button>
        </div>
        {admin ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (!content.trim()) return;
              try {
                await supportApi.sendTicketMessage(ticketId, content, { internal: true });
                setContent("");
                void load();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Erro");
              }
            }}
          >
            {t("fnd.supportHub.adicionarNotaInternaNaoAparece")}
          </Button>
        ) : null}
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
