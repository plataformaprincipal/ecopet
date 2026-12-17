"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messagesApi } from "@/lib/messages/client-api";

export function MessageReportModal({
  messageId,
  open,
  onClose,
}: {
  messageId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!open || !messageId) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await messagesApi.reportMessage(messageId!, reason, description);
      setDone(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-ecopet-gray/12 bg-white p-6 dark:border-white/10 dark:bg-zinc-900/95">
        <h2 className="font-bold text-ecopet-dark dark:text-white">Denunciar mensagem</h2>
        {done ? (
          <p className="mt-4 text-sm text-green-700">{t("fnd.messageReportModal.denunciaEnviadaNossaEquipeIra")}</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <Input placeholder="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} required />
            <Input placeholder={t("fnd.messageReportModal.descricaoOpcional")} value={description} onChange={(e) => setDescription(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>{t("fnd.messageReportModal.cancelar")}</Button>
              <Button type="submit" disabled={loading}>{t("fnd.messageReportModal.enviar")}</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
