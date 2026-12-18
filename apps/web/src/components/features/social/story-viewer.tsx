"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

type StoryPayload = {
  id: string;
  author: { name: string; avatarUrl: string | null };
  content: string | null;
  mediaUrls: string[];
  createdAt: string;
};

export function StoryViewer({ storyId }: { storyId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [story, setStory] = useState<StoryPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/social/stories/${storyId}`, { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (!json.success) {
          setError(json.error?.message ?? t("cli2.storyViewer.storyIndisponivel"));
          return;
        }
        setStory(json.data.story);
      })
      .catch(() => {
        if (!cancelled) setError(t("cli2.storyViewer.naoFoiPossivelAbrirO"));
      });
    return () => {
      cancelled = true;
    };
  }, [storyId]);

  const media = story?.mediaUrls[0];
  const isVideo = Boolean(media && /\.(mp4|webm)(\?|$)/i.test(media));

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[var(--ep-bg)]/95 p-4">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-4 top-4 text-[var(--ep-fg)]"
        aria-label={t("cli.storyViewer.fechar")}
        onClick={() => router.back()}
      >
        <X className="h-5 w-5" />
      </Button>
      {error ? (
        <p className="max-w-sm text-center text-sm text-[var(--ep-fg-muted)]">{error}</p>
      ) : !story ? (
        <p className="text-sm text-[var(--ep-fg-muted)]">{t("cli.storyViewer.carregando")}</p>
      ) : (
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="text-sm font-semibold text-[var(--ep-fg)]">{story.author.name}</p>
          <div className="overflow-hidden rounded-2xl bg-[var(--ep-bg-elevated)]">
            {media && isVideo ? (
              <video src={media} controls autoPlay className="max-h-[80vh] w-full object-contain" />
            ) : media ? (
              <Image src={media} alt={t("a11y.storyBy", { name: story.author.name })} width={720} height={1280} className="max-h-[80vh] w-full object-contain" unoptimized />
            ) : null}
          </div>
          {story.content ? <p className="text-sm text-[var(--ep-fg)]">{story.content}</p> : null}
        </div>
      )}
    </div>
  );
}
