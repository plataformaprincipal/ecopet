"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Robot24h } from "@/lib/integrations/types";
import { AUTONOMY_LABELS } from "@/lib/integrations/config";

interface RobotConfigPanelProps {
  robot: Robot24h;
  onClose: () => void;
}

export function RobotConfigPanel({ robot, onClose }: RobotConfigPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onClose}>
      <div className="w-full max-w-lg rounded-[16px] bg-white p-6 shadow-2xl dark:bg-ecopet-dark-card max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="heading-3">Configurar — {robot.name}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="space-y-4">
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.area")}</label><Input defaultValue={robot.area} className="mt-1" readOnly /></div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.nivelDeAutonomia")}</label>
            <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm dark:bg-ecopet-dark-card" defaultValue={robot.autonomy}>
              {Object.entries(AUTONOMY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.frequencia")}</label><Input defaultValue={robot.frequency} className="mt-1" /></div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.canaisDeAlerta")}</label>
            <div className="mt-2 space-y-2">
              {["Push", "E-mail", "WhatsApp", "Dashboard"].map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked className="accent-ecopet-green" /> {c}</label>
              ))}
            </div>
          </div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.acoesPermitidas")}</label>
            <div className="mt-2 space-y-2">
              {["Monitorar", "Sugerir", "Notificar", "Executar com aprovação", "Executar automático"].map((a) => (
                <label key={a} className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked={a !== "Executar automático"} className="accent-ecopet-green" /> {a}</label>
              ))}
            </div>
          </div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.horarioDeAtuacao")}</label>
            <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm dark:bg-ecopet-dark-card">
              <option>24 horas</option><option>{t("pnl.robotConfigPanel.horarioComercial")}</option><option>Personalizado</option>
            </select>
          </div>
          <div><label className="text-sm font-semibold">{t("pnl.robotConfigPanel.limiteDeRisco")}</label>
            <select className="mt-1 flex h-11 w-full rounded-xl border px-4 text-sm dark:bg-ecopet-dark-card" defaultValue={robot.operationalRisk}>
              <option value="low">Baixo — apenas alertas</option>
              <option value="medium">{t("pnl.robotConfigPanel.medioAcoesComAprovacao")}</option>
              <option value="high">{t("pnl.robotConfigPanel.altoAutomacaoCompleta")}</option>
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1">{t("pnl.robotConfigPanel.salvarConfiguracao")}</Button>
            <Button variant="outline" onClick={onClose}>{t("pnl.robotConfigPanel.cancelar")}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
