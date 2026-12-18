"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import {
  User, Shield, Bell, Eye, Plug,
} from "lucide-react";
import { AppHeader } from "@/components/layouts/app-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeusDadosPanel } from "@/components/features/profile/seus-dados-panel";
import { EcopetWatermark } from "@/components/shared/brand/ecopet-symbol";
import { PersonaTabs } from "@/components/features/profile/shared/persona-tabs";
import { NotificationPreferencesPanel } from "@/components/features/notifications/notification-preferences-panel";
import { LogoutButton } from "@/components/shared/auth/logout-button";
import { AccessMethodsPanel } from "@/components/features/settings/access-methods-panel";
import type { ProfileModule } from "@/lib/profile/types";

const SETTINGS_MODULES: ProfileModule[] = [
  { id: "conta", label: "Seus Dados", icon: User, group: "Principal" },
  { id: "seguranca", label: "Segurança", icon: Shield, group: "Principal" },
  { id: "privacidade", label: "Privacidade", icon: Eye, group: "Principal" },
  { id: "notificacoes", label: "Notificações", icon: Bell, group: "Preferências" },
  { id: "integracoes", label: "Integrações", icon: Plug, group: "Avançado" },
];

function SettingRow({ label, value, action }: { label: string; value?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-ecopet-gray/10 py-3 last:border-0 dark:border-white/10">
      <span className="text-sm text-ecopet-gray">{label}</span>
      {action ?? <span className="text-sm font-medium">{value}</span>}
    </div>
  );
}

function Toggle({ defaultChecked }: { defaultChecked?: boolean }) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
      <div className="h-6 w-11 rounded-full bg-ecopet-gray/20 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:bg-ecopet-green peer-checked:after:translate-x-5" />
    </label>
  );
}

export function SettingsHub() {
  const { t } = useTranslation();
  const [active, setActive] = useState("conta");

  return (
    <>
      <AppHeader title={t("fnd.settingsHub.seusDados")} />
      <main className="relative mx-auto max-w-5xl flex-1 p-4 lg:p-6">
        <EcopetWatermark className="fixed" />

        <div className="relative lg:grid lg:grid-cols-[220px_1fr] lg:gap-6">
          <aside className="hidden lg:block">
            <PersonaTabs modules={SETTINGS_MODULES} activeId={active} onChange={setActive} />
          </aside>

          <div className="min-w-0 space-y-4">
            <PersonaTabs modules={SETTINGS_MODULES} activeId={active} onChange={setActive} className="lg:hidden" />

            {active === "conta" && <SeusDadosPanel />}

            {active === "seguranca" && (
              <Card className="card-premium">
                <CardContent className="p-6">
                  <h2 className="heading-3 mb-4">{t("fnd.settingsHub.seguranca")}</h2>
                  <AccessMethodsPanel />
                  <div className="mt-6 border-t border-ecopet-gray/10 pt-4 dark:border-white/10" />
                  <SettingRow
                    label={t("fnd.settingsHub.autenticacaoEmDoisFatores2fa")}
                    value="Em preparação"
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                  <p className="mb-3 text-xs text-ecopet-gray">
                    {t("fnd.settingsHub.o2faAindaNaoEsta")}
                  </p>
                  <SettingRow
                    label={t("fnd.settingsHub.sessoesAtivas")}
                    value="Em preparação"
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                  <SettingRow label={t("fnd.settingsHub.dispositivosConfiaveis")} value="Em preparação" />
                  <SettingRow
                    label={t("fnd.settingsHub.historicoDeAcessos")}
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                  <div className="mt-6 border-t border-ecopet-gray/10 pt-4 dark:border-white/10">
                    <h3 className="mb-2 text-sm font-semibold text-ecopet-dark dark:text-white">{t("fnd.settingsHub.sessao")}</h3>
                    <p className="mb-3 text-sm text-ecopet-gray">{t("fnd.settingsHub.encerreSuaSessaoNesteDispositivo")}</p>
                    <LogoutButton />
                  </div>
                </CardContent>
              </Card>
            )}

            {active === "privacidade" && (
              <Card className="card-premium">
                <CardContent className="p-6">
                  <h2 className="heading-3 mb-4">Privacidade & LGPD</h2>
                  <SettingRow label={t("fnd.settingsHub.visibilidadeDoPerfil")} value="Amigos e seguidores" />
                  <SettingRow label={t("fnd.settingsHub.permissoesDeDados")} action={<Toggle defaultChecked />} />
                  <SettingRow label="Consentimentos LGPD" value="Atualizados" action={<Button variant="outline" size="sm">Revisar</Button>} />
                  <SettingRow label="Exportar meus dados" action={<Button variant="outline" size="sm">Solicitar</Button>} />
                </CardContent>
              </Card>
            )}

            {active === "notificacoes" && <NotificationPreferencesPanel />}

            {active === "integracoes" && (
              <Card className="card-premium">
                <CardContent className="p-6">
                  <h2 className="heading-3 mb-4">{t("fnd.settingsHub.integracoes")}</h2>
                  <p className="mb-4 text-sm text-ecopet-gray">
                    {t("fnd.settingsHub.conexoesComRedesExternasAinda")}
                  </p>
                  <SettingRow
                    label="Instagram"
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                  <SettingRow
                    label="Google Calendar"
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                  <SettingRow
                    label="Apple Health"
                    action={
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                        {t("fnd.settingsHub.emPreparacao")}
                      </span>
                    }
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
