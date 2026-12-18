"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect, useState } from "react";
import { PostCard } from "./post-card";
import { fetchSavedPosts, type ApiSocialPost } from "@/lib/social/client-api";
import { EmptyState } from "@/components/ui/empty-state";
import { Bookmark } from "lucide-react";

export function SavedPostsPanel() {
  const { t } = useTranslation();
  const [posts, setPosts] = useState<ApiSocialPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSavedPosts()
      .then((d) => setPosts(d.posts))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">{t("cli.savedPostsPanel.carregando")}</p>;
  if (!posts.length) return <EmptyState icon={Bookmark} title={t("cli.savedPostsPanel.nenhumSalvo")} description={t("cli.savedPostsPanel.salvePublicacoesParaVerAqui")} />;

  return (
    <div className="space-y-4">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}
