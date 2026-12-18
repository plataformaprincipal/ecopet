"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import { PenSquare, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SocialFeed } from "@/components/features/social/feed/social-feed";
import { PostComposer } from "@/components/features/social/feed/post-composer";
import { OngPageHeader } from "../ong-page-header";
import { OngPendingBanner } from "../ong-pending-banner";
import type { OngAccessLevel } from "@/lib/ong/access";

type OngCommunityPageProps = {
  ongId: string;
  accessLevel: OngAccessLevel;
};

export function OngCommunityPage({ ongId, accessLevel }: OngCommunityPageProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"ecosystem" | "mine">("ecosystem");
  const [refreshKey, setRefreshKey] = useState(0);
  const canPublish = accessLevel === "full";

  return (
    <div className="space-y-6">
      <OngPageHeader
        title={t("pnl.ongCommunityPage.comunidadeEDivulgacao")}
        description={t("pnl.ongCommunityPage.feedDaOngPubliqueAnimais")}
        actions={
          canPublish ? (
            <Button
              size="sm"
              className="gap-2"
              onClick={() =>
                document.getElementById("ong-post-composer")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <PenSquare className="h-4 w-4" />
              {t("pnl.ongCommunityPage.criarPublicacao")}
            </Button>
          ) : null
        }
      />

      {accessLevel === "limited" ? <OngPendingBanner accessLevel={accessLevel} /> : null}

      <div className="inline-flex rounded-xl border border-zinc-200/80 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-card">
        <button
          type="button"
          onClick={() => setTab("ecosystem")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "ecosystem"
              ? "bg-emerald-700 text-white dark:bg-emerald-600"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <UsersRound className="h-4 w-4" />
            Ecossistema
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "mine"
              ? "bg-emerald-700 text-white dark:bg-emerald-600"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400"
          }`}
        >
          {t("pnl.ongCommunityPage.publicacoesDaOng")}
        </button>
      </div>

      {canPublish ? (
        <div id="ong-post-composer">
          <PostComposer onPublished={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white/60 p-4 text-sm text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
          {t("pnl.ongCommunityPage.publicacoesEstaraoDisponiveisAposA")}
        </div>
      )}

      <SocialFeed key={`${tab}-${refreshKey}`} authorId={tab === "mine" ? ongId : undefined} />
    </div>
  );
}
