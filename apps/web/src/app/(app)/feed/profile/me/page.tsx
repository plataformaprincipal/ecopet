"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layouts/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fetchMyProfile, updateMyProfile } from "@/lib/social/client-api";
import { useFoundationSession } from "@/hooks/use-foundation-session";

export default function MyProfilePage() {
  const { t } = useTranslation();
  const { user } = useFoundationSession();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchMyProfile().then((d) => {
      setDisplayName(d.profile.displayName);
      setBio(d.profile.bio ?? "");
    });
  }, []);

  async function save() {
    setSaving(true);
    try {
      await updateMyProfile({ displayName, bio });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AppHeader title={t("etc.page.meuPerfilPublico")} />
      <main className="mx-auto max-w-lg flex-1 space-y-4 p-4">
        <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={t("etc.page.nomePublico")} />
        <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Bio" rows={4} />
        <Button onClick={save} disabled={saving}>
          {t("etc.page.salvar")}
        </Button>
        {user && (
          <p className="text-xs text-muted-foreground">
            {t("etc.page.seuPerfilPublicoNaoExibe")}
          </p>
        )}
      </main>
    </>
  );
}
