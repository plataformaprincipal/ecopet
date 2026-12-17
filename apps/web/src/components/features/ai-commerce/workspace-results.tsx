"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { URGENCY_LABELS, getProductDefBySku } from "@/lib/ai-commerce/catalog";
import { analyticsService } from "@/lib/analytics/service";
import { AiEvents } from "@/lib/analytics/events";
import { Sparkline } from "./sparkline";

type Hit = {
  id: string;
  name: string;
  priceInCents: number;
  available: boolean;
  sellerName: string;
  href: string;
};

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : value == null ? [] : [String(value)];
}

function Block({ title, body, items }: { title: string; body?: string; items?: string[] }) {
  return (
    <section className="rounded-2xl border border-black/5 p-4 dark:border-white/10">
      <h3 className="font-semibold">{title}</h3>
      {body && <p className="mt-2 text-sm leading-relaxed">{body}</p>}
      {items && items.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Downloads({ executionId, sku }: { executionId: string; sku: string }) {
  const { t } = useTranslation();
  const def = getProductDefBySku(sku);
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild>
        <a href={`/api/ai-commerce/executions/${executionId}/report`} onClick={() => analyticsService.track(AiEvents.REPORT_DOWNLOADED, { screen: "eccopet_workspace", label: executionId })}>
          Baixar PDF
        </a>
      </Button>
      {def?.hasWorkbook ? (
        <Button asChild variant="outline">
          <a href={`/api/ai-commerce/executions/${executionId}/workbook`}>Baixar planilha</a>
        </Button>
      ) : null}
      <Button asChild variant="outline">
        <Link href={def?.href ?? "/eccopet"} onClick={() => analyticsService.track(AiEvents.REPURCHASE, { screen: "eccopet_workspace" })}>
          {def?.billingType === "SUBSCRIPTION" ? "Renovar plano" : t("aic2.workspaceResults.novaAnalise")}
        </Link>
      </Button>
    </div>
  );
}

function Feedback({ executionId }: { executionId: string }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  if (done) return <p className="text-sm text-muted-foreground">Obrigado pelo retorno.</p>;
  return (
    <div className="text-sm">
      <p className="font-medium">{t("aic.workspaceResults.esteResultadoFoiUtil")}</p>
      <div className="mt-2 flex gap-2">
        {["Sim", "Não"].map((label) => (
          <Button
            key={label}
            size="sm"
            variant="outline"
            onClick={() => {
              fetch(`/api/ai-commerce/executions/${executionId}/feedback`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ helpful: label === "Sim" }),
              }).finally(() => setDone(true));
            }}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function SpecializedResult({
  kind,
  output,
  executionId,
  sku,
  extras,
}: {
  kind: string;
  output: Record<string, unknown>;
  executionId: string;
  sku: string;
  extras?: {
    marketplaceProducts?: Hit[];
    weightSeries?: Array<{ label: string; value: number }>;
    examSeries?: Array<{ name: string; points: Array<{ label: string; value: number; unit?: string }> }>;
    previousCheckup?: Record<string, unknown> | null;
  };
}) {
  const { t } = useTranslation();
  const urgency = URGENCY_LABELS[String(output.urgencyLevel ?? "")] ?? String(output.urgencyLevel ?? "");

  return (
    <div className="mt-10 space-y-4">
      {kind === "triage" && (
        <div className="rounded-2xl border-2 border-ecopet-green p-6 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("aic.workspaceResults.resultadoDeTriagem")}</p>
          <p className="mt-2 text-2xl font-semibold">{urgency || "Acompanhamento"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{String(output.summary ?? "")}</p>
          <Button asChild className="mt-4">
            <Link href="/servicos">Encontrar atendimento</Link>
          </Button>
        </div>
      )}

      {kind !== "triage" && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Resultado</h2>
          {urgency && <span className="rounded-full border px-3 py-1 text-sm">{urgency}</span>}
        </div>
      )}

      {kind === "assessment" && (
        <>
          <Block title={t("aic.workspaceResults.resumoDoCaso")} body={String(output.summary ?? "")} />
          <Block title={t("aic.workspaceResults.historicoConsiderado")} body={String(output.relevantHistory ?? "")} />
          <Block title="Queixa principal" body={String(output.complaint ?? "")} />
          <Block title="Sinais informados" items={list(output.observations)} />
          <Block title={t("aic.workspaceResults.pontosDeAtencao")} items={list(output.attentionSigns)} />
          <Block title={t("aic.workspaceResults.possibilidadesAConsiderar")} items={list(output.possibleConsiderations)} />
          <Block title={t("aic.workspaceResults.proximosPassos")} items={list(output.recommendedNextSteps)} />
          <Block title={t("aic.workspaceResults.oQueObservar")} items={list(output.watchFor)} />
          <Block title={t("aic.workspaceResults.perguntasParaOVeterinario")} items={list(output.vetQuestions)} />
        </>
      )}

      {kind === "vision" && (
        <>
          <Block title={t("aic.workspaceResults.qualidadeDaImagem")} body={String(output.imageQuality ?? "")} />
          <Block title={t("aic.workspaceResults.areaVisivel")} body={String(output.visibleRegion ?? output.bodyArea ?? "")} />
          <Block title="Achados visuais" items={list(output.visibleObservations ?? output.visibleFindings)} />
          <Block title={t("aic.workspaceResults.alteracoesAparentes")} items={list(output.apparentChanges)} />
          <Block title={t("aic.workspaceResults.sinaisDeAtencao")} items={list(output.attentionSigns)} />
          <Block title={t("aic.workspaceResults.proximosPassos")} items={list(output.recommendedNextSteps)} />
        </>
      )}

      {kind === "dental" && (
        <>
          <Block title="Resumo visual" body={String(output.summary ?? output.imageQuality ?? "")} />
          <Block title="Achados aparentes" items={list(output.visibleObservations ?? output.visibleFindings)} />
          <Block title={t("aic.workspaceResults.areasParaObservar")} items={list(output.apparentChanges)} />
          <p className="text-xs text-muted-foreground">{t("aic.workspaceResults.mapaVisualSimplificadoNaoE")}</p>
        </>
      )}

      {kind === "exams" && (
        <ExamTable output={output} series={extras?.examSeries ?? []} />
      )}

      {kind === "nutri" && (
        <>
          <Block title="Resumo nutricional" body={String(output.overview ?? output.summary ?? "")} />
          <Block title="Rotina atual" body={String(output.routine ?? "")} />
          <Block title={t("aic.workspaceResults.pontosDeAtencao")} items={list(output.followUpPoints ?? output.attentionSigns)} />
          <Block title="Metas" items={list(output.priorities)} />
          <MarketplaceCards products={extras?.marketplaceProducts ?? []} />
        </>
      )}

      {kind === "peso" && (
        <PesoDashboard output={output} series={extras?.weightSeries ?? []} />
      )}

      {kind === "behavior" && (
        <>
          <Block title={t("aic.workspaceResults.perfilInformado")} body={String(output.overview ?? output.summary ?? "")} />
          <Block title={t("aic.workspaceResults.padroesIdentificados")} items={list(output.followUpPoints ?? output.observations)} />
          <Block title={t("aic.workspaceResults.possiveisGatilhos")} items={list(output.priorities)} />
          <Block title="Plano orientativo" items={list(output.nextSteps)} />
          <Sparkline title={t("aic.workspaceResults.frequenciaIntensidadeRelatada")} points={(extras?.weightSeries ?? []).map((p) => ({ ...p, unit: "" }))} empty="O check-in semanal alimenta este gráfico." />
        </>
      )}

      {kind === "vaccine" && (
        <>
          <Block title="Carteira" body={String(output.summary ?? output.overview ?? "")} />
          <Block title={t("aic.workspaceResults.aplicadasProximasPendentes")} items={list(output.observations ?? output.followUpPoints)} />
          <p className="text-xs text-muted-foreground">{t("aic.workspaceResults.naoECertificacaoOficialNao")}</p>
        </>
      )}

      {kind === "med" && (
        <>
          <Block title={t("aic.workspaceResults.planoDeMedicamentos")} body={String(output.summary ?? "")} />
          <div className="rounded-2xl border p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Hoje</p>
            <p className="mt-2 text-sm">{String(output.routine ?? "Horários organizados a partir do que você informou.")}</p>
          </div>
          <Block title={t("aic.workspaceResults.observacoes")} items={list(output.watchFor ?? output.recommendedNextSteps)} />
        </>
      )}

      {kind === "checkup" && (
        <>
          <Block title={t("aic.workspaceResults.visaoGeral")} body={String(output.overview ?? "")} />
          <Block title="Rotina" body={String(output.routine ?? "")} />
          <Block title={t("aic.workspaceResults.alimentacao")} body={String(output.feeding ?? "")} />
          <Block title={t("aic.workspaceResults.prevencao")} body={String(output.prevention ?? "")} />
          <Block title="Prioridades" items={list(output.priorities)} />
          {extras?.previousCheckup && (
            <section className="rounded-2xl border p-4 text-sm">
              <h3 className="font-semibold">Check-up atual versus anterior</h3>
              <p className="mt-1 text-muted-foreground">{t("aic.workspaceResults.comparacaoDeAcompanhamentoNaoE")}</p>
              {["feeding", "activity", "prevention"].map((key) => (
                <p key={key} className="mt-2">
                  <span className="font-medium capitalize">{key}: </span>
                  {String(output[key] ?? "—")} → anterior: {String(extras.previousCheckup?.[key] ?? "—")}
                </p>
              ))}
            </section>
          )}
        </>
      )}

      {kind === "report" && (
        <>
          <Block title="Objetivo" body={String(output.summary ?? "")} />
          <Block title="Fontes utilizadas" items={list(output.observations)} />
          <Block title={t("aic.workspaceResults.pontosParaAcompanhamento")} items={list(output.watchFor)} />
          <p className="text-xs text-muted-foreground">{t("aic.workspaceResults.minutaAutomatizadaSemAssinaturaDe")}</p>
        </>
      )}

      {kind === "profile" && (
        <>
          <Block title={t("aic.workspaceResults.dossie")} body={String(output.overview ?? output.summary ?? "")} />
          <Block title={t("aic.workspaceResults.oQueAcompanhar")} items={list(output.followUpPoints ?? output.watchFor)} />
        </>
      )}

      {kind === "triage" && (
        <>
          <Block title="Justificativa" body={String(output.summary ?? "")} />
          <Block title="Sinais observados" items={list(output.observations)} />
          <Block title={t("aic.workspaceResults.sinaisDeAlarme")} items={list(output.attentionSigns)} />
          <Block title={t("aic.workspaceResults.acaoRecomendada")} items={list(output.recommendedNextSteps)} />
        </>
      )}

      <Block title={t("aic.workspaceResults.limitacoes")} items={list(output.limitations)} />
      <p className="text-xs text-muted-foreground">
        {t("aic.workspaceResults.resultadosAutomatizadosEOrientativosNao")}
      </p>
      <Downloads executionId={executionId} sku={sku} />
      <Feedback executionId={executionId} />
    </div>
  );
}

function ExamTable({
  output,
  series,
}: {
  output: Record<string, unknown>;
  series: Array<{ name: string; points: Array<{ label: string; value: number; unit?: string }> }>;
}) {
  const { t } = useTranslation();
  const markers = Array.isArray(output.markers) ? (output.markers as Array<Record<string, unknown>>) : [];
  return (
    <>
      <Block title="Resumo" body={String(output.summary ?? "")} />
      <div className="overflow-x-auto rounded-2xl border">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="p-3">Marcador</th>
              <th className="p-3">Atual</th>
              <th className="p-3">{t("aic.workspaceResults.referencia")}</th>
              <th className="p-3">{t("aic.workspaceResults.situacao")}</th>
            </tr>
          </thead>
          <tbody>
            {markers.map((m) => (
              <tr key={String(m.name)} className="border-b last:border-0">
                <td className="p-3">{String(m.name)}</td>
                <td className="p-3">
                  {String(m.value)} {String(m.unit ?? "")}
                </td>
                <td className="p-3">{String(m.reference ?? "indisponível")}</td>
                <td className="p-3">{String(m.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {series.slice(0, 4).map((s) => (
        <Sparkline key={s.name} title={s.name} points={s.points} unit={s.points[0]?.unit ?? ""} />
      ))}
    </>
  );
}

function PesoDashboard({
  output,
  series,
}: {
  output: Record<string, unknown>;
  series: Array<{ label: string; value: number }>;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border p-4">
          <p className="text-xs text-muted-foreground">Peso atual</p>
          <p className="text-xl font-semibold">{String(output.summary ?? series.at(-1)?.value ?? "—")}</p>
        </div>
        <div className="rounded-2xl border p-4">
          <p className="text-xs text-muted-foreground">{t("aic.workspaceResults.tendencia")}</p>
          <p className="text-xl font-semibold">{String(output.routine ?? "—")}</p>
        </div>
        <div className="rounded-2xl border p-4">
          <p className="text-xs text-muted-foreground">Meta</p>
          <p className="text-xl font-semibold">{String(output.prevention ?? "—")}</p>
        </div>
      </div>
      <Sparkline title="Peso (kg)" points={series} unit="kg" empty="Registre ao menos dois pesos para o gráfico." />
    </>
  );
}

function MarketplaceCards({ products }: { products: Hit[] }) {
  const { t } = useTranslation();
  if (!products.length) {
    return <p className="text-sm text-muted-foreground">{t("aic.workspaceResults.nenhumProdutoDoMarketplaceEncontrado")}</p>;
  }
  return (
    <section>
      <h3 className="font-semibold">{t("aic.workspaceResults.produtosEccopetCompativeis")}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {products.map((p) => (
          <article key={p.id} className="rounded-2xl border p-4">
            <p className="font-medium">{p.name}</p>
            <p className="text-sm">{(p.priceInCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            <p className="text-xs text-muted-foreground">{p.sellerName} · {p.available ? "Disponível" : "Sem estoque"}</p>
            <div className="mt-3 flex gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={p.href}>{t("aic.workspaceResults.verProduto")}</Link>
              </Button>
              <Button
                size="sm"
                disabled={!p.available}
                onClick={() => {
                  fetch("/api/cart/items", {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ productId: p.id, quantity: 1 }),
                  });
                }}
              >
                {t("aic.workspaceResults.adicionarAoCarrinho")}
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
