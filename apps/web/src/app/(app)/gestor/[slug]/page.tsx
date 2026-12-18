"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useParams } from "next/navigation";
import { GESTOR_MODULES } from "@/lib/gestor/config";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { GestorModuleView } from "@/components/features/gestor/gestor-module-view";

const DESCRIPTIONS: Record<string, string> = {
  financeiro: "Fluxo de caixa, Saldo EccoPet, reembolsos, comissões, DRE e projeções.",
  contabil: "Obrigações fiscais, categorias contábeis e exportações.",
  marketing: "Campanhas, CRM, leads, funis e automações.",
  vendas: "Pipeline comercial, metas, conversão e propostas.",
  qualidade: "Auditorias, reclamações, SLA e ranking de parceiros.",
  design: "Biblioteca visual, assets e identidade EccoPet.",
  projetos: "Roadmap, cronogramas e novos módulos.",
  empresa: "Setores internos da EccoPet — financeiro, TI, RH, jurídico e mais.",
  administrativo: "Processos internos, tarefas e protocolos.",
  ti: "APIs, integrações, logs, performance e segurança.",
  inovacao: "Laboratório experimental — IA, IoT, robôs e AgroPet.",
  juridico: "Contratos, LGPD, compliance e auditoria jurídica.",
  rh: "Equipe EccoPet, cargos, permissões e onboarding.",
  marketplace: "Produtos, serviços, orçamentos e pedidos.",
  robos: "Central de robôs operacionais 24h.",
  notificacoes: "Central global — push, e-mail, WhatsApp e segmentação.",
  documentos: "Central documental — parceiros, ONGs, clientes e gestor.",
  denuncias: "Triagem, classificação de risco e moderação com IA.",
  parceiros: "Gestão de parceiros — aprovação, documentação e desempenho.",
  chats: "Conversas integradas — clientes, parceiros, ONGs e equipe.",
  iot: "Monitoramento de dispositivos, sensores e alertas.",
  bi: "Business Intelligence — métricas internas e externas.",
  configuracoes: "Usuários internos, permissões, segurança e LGPD.",
  sistema: "Health check, backups, status de API e erros críticos.",
};

export default function GestorModulePage() {
  const { t } = useTranslation();
  const params = useParams();
  const slug = String(params.slug ?? "");
  const mod = GESTOR_MODULES.find((m) => m.id === slug);
  if (!mod) {
    return <GestorPageHeader title={t("etc.page.moduloNaoEncontrado")} />;
  }

  return (
    <>
      <GestorPageHeader title={mod.label} description={DESCRIPTIONS[slug]} />
      <GestorModuleView moduleId={slug} title={mod.label} description={DESCRIPTIONS[slug]} />
    </>
  );
}
