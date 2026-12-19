"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { Button } from "@/components/ui/button";
import { VoiceMicButton } from "@/components/features/voice/voice-mic-button";

type Props = {
  input: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  onUpload: (files: FileList | null, type: "vision" | "lab") => void;
};

function Field({
  id,
  label,
  value,
  onChange,
  textarea,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      {textarea ? (
        <span className="relative mt-1 block">
          <textarea
            id={id}
            className="min-h-24 w-full rounded-xl border bg-transparent p-3 pr-12"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="absolute bottom-2 right-2">
            <VoiceMicButton
              size="sm"
              module="dr-ecco-voice"
              onText={(text) => onChange(value.trim() ? `${value.trim()} ${text}` : text)}
            />
          </span>
        </span>
      ) : (
        <input
          id={id}
          className="mt-1 w-full rounded-xl border bg-transparent px-3 py-2"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

function Chips({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          className={`rounded-full border px-3 py-1 text-xs ${value === opt ? "border-ecopet-green bg-ecopet-green/10" : ""}`}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export function EccovetForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <Field id="complaint" label="Queixa principal" textarea value={String(input.complaint ?? "")} onChange={(v) => onChange({ ...input, complaint: v })} />
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["onset", t("aic2.workspaceForms.quandoComecou")],
          ["progress", t("aic2.workspaceForms.progressao")],
          ["frequency", t("aic2.workspaceForms.frequencia")],
          ["intensity", "Intensidade percebida"],
          ["appetite", "Apetite"],
          ["water", t("aic2.workspaceForms.agua")],
          ["urine", "Urina"],
          ["stool", "Fezes"],
          ["vomit", t("aic2.workspaceForms.vomitos")],
          ["activity", "Atividade"],
          ["sleep", "Sono"],
          ["breathing", t("aic2.workspaceForms.respiracao")],
          ["pain", "Dor aparente"],
          ["behavior", "Comportamento"],
          ["meds", "Medicamentos informados"],
          ["conditions", t("aic2.workspaceForms.condicoesConhecidas")],
        ].map(([id, label]) => (
          <Field key={id} id={id} label={label} value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">Anexos opcionais (foto ou PDF)</p>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={(e) => onUpload(e.target.files, "lab")} />
    </div>
  );
}

export function TriageForm({ input, onChange }: Props) {
  const { t } = useTranslation();
  const flags = [
    ["breathing", t("aic2.workspaceForms.respiracaoAlterada")],
    ["consciousness", t("aic2.workspaceForms.conscienciaAlterada")],
    ["trauma", "Trauma"],
    ["seizure", t("aic2.workspaceForms.convulsao")],
    ["bleeding", "Sangramento"],
    ["pain", "Dor intensa aparente"],
    ["toxin", t("aic2.workspaceForms.ingestaoDeSubstancia")],
    ["vomit", t("aic2.workspaceForms.vomitosPersistentes")],
    ["diarrhea", "Diarreia grave"],
    ["urine", t("aic2.workspaceForms.incapacidadeDeUrinar")],
    ["distension", t("aic2.workspaceForms.distensao")],
  ] as const;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("aic.workspaceForms.respondaSoOEssencialSinais")}</p>
      <Field id="complaint" label={t("aic.workspaceForms.oQueAconteceuAgora")} textarea value={String(input.complaint ?? "")} onChange={(v) => onChange({ ...input, complaint: v })} />
      <div className="grid gap-2 sm:grid-cols-2">
        {flags.map(([id, label]) => (
          <label key={id} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(input[id])}
              onChange={(e) => onChange({ ...input, [id]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
      <Field id="temperature" label="Temperatura informada (se houver)" value={String(input.temperature ?? "")} onChange={(v) => onChange({ ...input, temperature: v })} />
    </div>
  );
}

export function ReportForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  const types = [
    "Resumo geral de saúde",
    "Resumo para consulta",
    "Histórico de acompanhamento",
    "Relatório de evolução",
    "Relatório de exames",
    "Relatório de medicamentos",
    "Relatório de vacinação",
  ];
  const sources = ["avaliações anteriores", "exames", "vacinas", "medicamentos", "peso", "notas", "arquivos"];
  const selected = Array.isArray(input.sources) ? (input.sources as string[]) : [];
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{t("aic.workspaceForms.tipoDeRelatorio")}</p>
      <Chips options={types} value={String(input.reportType ?? "")} onChange={(v) => onChange({ ...input, reportType: v })} />
      <p className="text-sm font-medium">Fontes</p>
      <div className="flex flex-wrap gap-2">
        {sources.map((s) => (
          <button
            key={s}
            type="button"
            className={`rounded-full border px-3 py-1 text-xs ${selected.includes(s) ? "border-ecopet-green bg-ecopet-green/10" : ""}`}
            onClick={() =>
              onChange({
                ...input,
                sources: selected.includes(s) ? selected.filter((x) => x !== s) : [...selected, s],
              })
            }
          >
            {s}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={Boolean(input.technicalDraft)}
          onChange={(e) => onChange({ ...input, technicalDraft: e.target.checked })}
        />
        {t("aic.workspaceForms.gerarMinutaTecnicaSemAssinatura")}
      </label>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={(e) => onUpload(e.target.files, "lab")} />
    </div>
  );
}

export function ExamsForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <p className="text-sm">{t("aic.workspaceForms.envieOExameEmPdf")}</p>
      <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple onChange={(e) => onUpload(e.target.files, "lab")} />
      <Field id="notes" label={t("aic.workspaceForms.observacoesOpcional")} textarea value={String(input.notes ?? "")} onChange={(v) => onChange({ ...input, notes: v })} />
      {Array.isArray(input.extractedMarkers) && (
        <div className="rounded-xl border p-3 text-sm">
          <p className="font-medium">{t("aic.workspaceForms.confirmeOsDadosExtraidos")}</p>
          <p className="text-muted-foreground">{t("aic.workspaceForms.ajusteValoresIncertosAntesDa")}</p>
        </div>
      )}
    </div>
  );
}

export function VisionForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  const regions = ["pele", "pelagem", "olhos", "ouvidos", "boca", "dentes", "patas", "unhas", "feridas", "lesões aparentes", "condição corporal", "fezes", "outro"];
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{t("aic.workspaceForms.regiao")}</p>
      <Chips options={regions} value={String(input.region ?? "")} onChange={(v) => onChange({ ...input, region: v })} />
      <ul className="list-disc pl-5 text-sm text-muted-foreground">
        <li>{t("aic.workspaceForms.boaIluminacaoSemFiltro")}</li>
        <li>foco adequado</li>
        <li>{t("aic.workspaceForms.anguloGeralEDetalhe")}</li>
      </ul>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => onUpload(e.target.files, "vision")} />
    </div>
  );
}

export function DentalForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <p className="text-sm">{t("aic.workspaceForms.guiaDeCapturaNaoForce")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {["frontal", "lateral esquerda", "lateral direita"].map((slot) => (
          <div key={slot} className="rounded-xl border p-3 text-center text-sm">
            <p className="font-medium">{slot}</p>
            <input className="mt-2 w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onUpload(e.target.files, "vision")} />
          </div>
        ))}
      </div>
      <Field id="notes" label={t("aic.workspaceForms.oQueVoceObservou")} textarea value={String(input.notes ?? "")} onChange={(v) => onChange({ ...input, notes: v })} />
    </div>
  );
}

export function NutriForm({ input, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["diet", t("aic2.workspaceForms.alimentacaoAtual")],
          ["amount", t("aic2.workspaceForms.quantidade")],
          ["frequency", t("aic2.workspaceForms.frequencia")],
          ["treats", "Petiscos"],
          ["water", t("aic2.workspaceForms.agua")],
          ["activity", "Atividade"],
          ["goal", "Objetivo"],
          ["restrictions", t("aic2.workspaceForms.restricoesInformadas")],
        ].map(([id, label]) => (
          <Field key={id} id={id} label={label} value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
        ))}
      </div>
    </div>
  );
}

export function PesoForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="weight" label="Peso atual" value={String(input.weight ?? "")} onChange={(v) => onChange({ ...input, weight: v })} />
        <Field id="unit" label="Unidade" value={String(input.unit ?? "kg")} onChange={(v) => onChange({ ...input, unit: v })} />
        <Field id="goal" label="Meta" value={String(input.goal ?? "")} onChange={(v) => onChange({ ...input, goal: v })} />
        <Field id="activity" label="Atividade" value={String(input.activity ?? "")} onChange={(v) => onChange({ ...input, activity: v })} />
      </div>
      <p className="text-sm text-muted-foreground">{t("aic.workspaceForms.fotoLateralSuperiorOpcionalNao")}</p>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => onUpload(e.target.files, "vision")} />
    </div>
  );
}

export function BehaviorForm({ input, onChange }: Props) {
  const { t } = useTranslation();
  const cats = ["ansiedade", "separação", "medo", "agressividade relatada", "latidos", "destruição", "eliminação inadequada", "socialização", "filhote", "adaptação", "mudança de ambiente", "outro"];
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">Categoria</p>
      <Chips options={cats} value={String(input.category ?? "")} onChange={(v) => onChange({ ...input, category: v })} />
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["when", "Quando acontece"],
          ["trigger", "Gatilho"],
          ["frequency", t("aic2.workspaceForms.frequencia")],
          ["duration", t("aic2.workspaceForms.duracao")],
          ["intensity", "Intensidade"],
          ["people", "Pessoas presentes"],
          ["animals", "Animais presentes"],
          ["environment", "Ambiente"],
          ["routine", "Rotina"],
        ].map(([id, label]) => (
          <Field key={id} id={id} label={label} value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
        ))}
      </div>
    </div>
  );
}

export function VaccineForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <p className="text-sm">Carteira digital. Nunca inventamos dose aplicada.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["name", "Vacina"],
          ["manufacturer", "Fabricante (opcional)"],
          ["batch", "Lote (opcional)"],
          ["date", "Data"],
          ["dose", "Dose"],
          ["place", "Estabelecimento"],
          ["nextDue", t("aic2.workspaceForms.proximaDose")],
        ].map(([id, label]) => (
          <Field key={id} id={id} label={label} value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
        ))}
      </div>
      <p className="text-sm">{t("aic.workspaceForms.fotoDoComprovanteOcrVoce")}</p>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => onUpload(e.target.files, "lab")} />
    </div>
  );
}

export function MedForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <p className="text-sm">{t("aic.workspaceForms.organizaOQueJaFoi")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["name", "Medicamento informado"],
          ["presentation", t("aic2.workspaceForms.apresentacao")],
          ["dose", "Dose prescrita informada"],
          ["frequency", t("aic2.workspaceForms.frequencia")],
          ["time", t("aic2.workspaceForms.horario")],
          ["start", t("aic2.workspaceForms.inicio")],
          ["end", "Fim"],
          ["prescriber", "Prescritor informado"],
        ].map(([id, label]) => (
          <Field key={id} id={id} label={label} value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
        ))}
      </div>
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => onUpload(e.target.files, "lab")} />
    </div>
  );
}

export function CheckupForm({ input, onChange }: Props) {
  const { t } = useTranslation();
  const sections = [
    ["feeding", t("aic2.workspaceForms.alimentacao")],
    ["weight", "Peso"],
    ["water", t("aic2.workspaceForms.agua")],
    ["urine", "Urina"],
    ["stool", "Fezes"],
    ["activity", "Atividade"],
    ["sleep", "Sono"],
    ["breathing", t("aic2.workspaceForms.respiracao")],
    ["skin", t("aic2.workspaceForms.peleEPelagem")],
    ["eyes", t("aic2.workspaceForms.olhosEOuvidos")],
    ["teeth", "Dentes"],
    ["behavior", "Comportamento"],
    ["pain", "Dor aparente"],
    ["mobility", "Mobilidade"],
    ["vaccines", "Vacinas"],
    ["meds", "Medicamentos"],
    ["prevention", t("aic2.workspaceForms.prevencao")],
  ];
  const current = Number(input.section ?? 0);
  const [id, label] = sections[Math.min(current, sections.length - 1)]!;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <p className="text-xs text-muted-foreground">
        {current + 1} / {sections.length}
      </p>
      <Field id={id} label={label} textarea value={String(input[id] ?? "")} onChange={(v) => onChange({ ...input, [id]: v })} />
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={current === 0} onClick={() => onChange({ ...input, section: current - 1 })}>
          Anterior
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={current >= sections.length - 1}
          onClick={() => onChange({ ...input, section: current + 1 })}
        >
          {t("aic.workspaceForms.proximo")}
        </Button>
      </div>
    </div>
  );
}

export function ProfileForm({ input, onChange, onUpload }: Props) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <p className="text-sm">{t("aic.workspaceForms.organizeODossieComO")}</p>
      <Field id="notes" label={t("aic.workspaceForms.oQueDeveEntrarNeste")} textarea value={String(input.notes ?? "")} onChange={(v) => onChange({ ...input, notes: v })} />
      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={(e) => onUpload(e.target.files, "lab")} />
    </div>
  );
}

export function SpecializedForm({
  kind,
  ...props
}: Props & { kind: string }) {
  if (kind === "triage") return <TriageForm {...props} />;
  if (kind === "report") return <ReportForm {...props} />;
  if (kind === "exams") return <ExamsForm {...props} />;
  if (kind === "vision") return <VisionForm {...props} />;
  if (kind === "dental") return <DentalForm {...props} />;
  if (kind === "nutri") return <NutriForm {...props} />;
  if (kind === "peso") return <PesoForm {...props} />;
  if (kind === "behavior") return <BehaviorForm {...props} />;
  if (kind === "vaccine") return <VaccineForm {...props} />;
  if (kind === "med") return <MedForm {...props} />;
  if (kind === "checkup") return <CheckupForm {...props} />;
  if (kind === "profile") return <ProfileForm {...props} />;
  return <EccovetForm {...props} />;
}
