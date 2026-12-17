"use client";

import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, CheckCircle2, Clock, MessageSquare, Handshake, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { cn } from "@/lib/utils";

const STATUS_STEPS = [
  { key: "awaiting", label: "mkt3.custom.awaiting", icon: Clock },
  { key: "proposals", label: "mkt3.custom.proposals", icon: MessageSquare },
  { key: "negotiating", label: "mkt3.custom.negotiating", icon: Handshake },
  { key: "hired", label: "mkt3.custom.hired", icon: CheckCircle2 },
  { key: "completed", label: "mkt3.custom.completed", icon: Trophy },
] as const;

export function CustomServiceForm() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const partnerId = searchParams.get("partner");
  const { submitCustomRequest, customRequests } = useMarketplaceStore();
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [form, setForm] = useState({
    petName: "",
    species: "Cão",
    size: "Médio",
    age: "",
    need: "",
    description: "",
    location: "",
    urgency: "Média",
    desiredDate: "",
    desiredTime: "",
    budget: "",
    acceptProposals: true,
    notes: "",
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const id = submitCustomRequest({
      petName: form.petName,
      species: form.species,
      size: form.size,
      age: form.age,
      need: form.need,
      description: form.description,
      location: form.location,
      urgency: form.urgency,
      desiredDate: form.desiredDate,
      desiredTime: form.desiredTime,
      budget: form.budget ? parseFloat(form.budget) : undefined,
      acceptProposals: form.acceptProposals,
      notes: form.notes,
    });
    setSubmittedId(id);
    if (partnerId) {
      void fetch("/api/messages/conversations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantUserId: partnerId,
          contextType: "SERVICE",
          description: form.description || form.need,
          address: form.location,
          deadline: form.desiredDate,
          quantity: 1,
        }),
      }).catch(() => undefined);
    }
  }

  const latest = submittedId ? customRequests.find((r) => r.id === submittedId) : null;

  if (latest) {
    const currentIdx = STATUS_STEPS.findIndex((s) => s.key === latest.status);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="border-ecopet-green/30 bg-ecopet-green/5">
          <CardContent className="p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-ecopet-green" />
            <h2 className="mt-4 font-display text-xl font-bold">{t("mkt.customServiceForm.solicitacaoEnviada")}</h2>
            <p className="mt-2 text-sm text-ecopet-gray">
              {t("mkt.customServiceForm.suaDemandaFoiEnviadaPara")}
            </p>
            <Badge className="mt-4">ID: {latest.id}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("mkt.customServiceForm.statusDaSolicitacao")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {STATUS_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const active = idx <= currentIdx;
                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <div className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full",
                      active ? "bg-ecopet-green text-white" : "bg-ecopet-gray/10 text-ecopet-gray"
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className={cn("text-sm font-semibold", active && "text-ecopet-green")}>{t(step.label as TranslationKey)}</p>
                      {idx === currentIdx && (
                        <p className="text-xs text-ecopet-gray">{t("mkt.customServiceForm.statusAtualAguardandoRespostasDos")}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Button variant="outline" onClick={() => setSubmittedId(null)}>{t("mkt.customServiceForm.novaSolicitacao")}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-ecopet-green" />
            {t("mkt.customServiceForm.solicitarServicoPersonalizado")}
          </CardTitle>
          <p className="text-sm text-ecopet-gray">
            {t("mkt.customServiceForm.descrevaSuaNecessidadeSobMedida")}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium">{t("mkt.customServiceForm.nomeDoPet")}</label>
                <Input value={form.petName} onChange={(e) => setForm({ ...form, petName: e.target.value })} placeholder="Ex: Luna" required />
              </div>
              <div>
                <label className="text-sm font-medium">{t("mkt.customServiceForm.especie")}</label>
                <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm" value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value })}>
                  <option>{t("mkt.customServiceForm.cao")}</option><option>Gato</option><option>Ave</option><option>Outro</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-sm font-medium">Porte</label>
                <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}>
                  <option>Mini</option><option>Pequeno</option><option>{t("mkt.customServiceForm.medio")}</option><option>Grande</option><option>Gigante</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Idade</label>
                <Input value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="Ex: 3 anos" />
              </div>
              <div>
                <label className="text-sm font-medium">{t("mkt.customServiceForm.urgencia")}</label>
                <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm" value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}>
                  <option>Baixa</option><option>{t("mkt.customServiceForm.media")}</option><option>Alta</option><option>{t("mkt.customServiceForm.emergencia")}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Necessidade *</label>
              <Input value={form.need} onChange={(e) => setForm({ ...form, need: e.target.value })} placeholder="Ex: Transporte + consulta" required />
            </div>
            <div>
              <label className="text-sm font-medium">{t("mkt.customServiceForm.descricaoDetalhada")}</label>
              <textarea
                className="mt-1 flex min-h-[100px] w-full rounded-xl border border-ecopet-gray/20 px-4 py-3 text-sm focus:border-ecopet-green focus:outline-none dark:bg-white/5"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                minLength={10}
                placeholder={t("mkt.customServiceForm.descrevaComDetalhesOQue")}
              />
            </div>
            <div>
              <label className="text-sm font-medium">{t("mkt.customServiceForm.localizacao")}</label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Bairro, cidade" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Data desejada</label>
                <Input type="date" value={form.desiredDate} onChange={(e) => setForm({ ...form, desiredDate: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("mkt.customServiceForm.horarioDesejado")}</label>
                <Input type="time" value={form.desiredTime} onChange={(e) => setForm({ ...form, desiredTime: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">{t("mkt.customServiceForm.orcamentoEstimadoR")}</label>
              <Input type="number" min="0" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="Opcional" />
            </div>
            <div>
              <label className="text-sm font-medium">Anexar imagem/documento</label>
              <Input type="file" accept="image/*,.pdf" className="mt-1" />
              <p className="mt-1 text-xs text-ecopet-gray">Mock: upload simulado nesta etapa</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.acceptProposals} onChange={(e) => setForm({ ...form, acceptProposals: e.target.checked })} className="accent-ecopet-green" />
              {t("mkt.customServiceForm.aceitarReceberPropostasDeParceiros")}
            </label>
            <div>
              <label className="text-sm font-medium">{t("mkt.customServiceForm.observacoes")}</label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t("mkt.customServiceForm.informacoesAdicionais")} />
            </div>
            <Button type="submit" className="w-full" size="lg">{t("mkt.customServiceForm.enviarSolicitacao")}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
