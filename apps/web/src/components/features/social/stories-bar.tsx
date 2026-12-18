"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SocialStory } from "@/lib/social/types";
import { useAuthGate } from "@/providers/auth-gate-provider";
import { StoryComposer } from "@/components/features/social/story-composer";

interface StoriesBarProps {
  stories: SocialStory[];
}

export function StoriesBar({ stories }: StoriesBarProps) {
  const { t } = useTranslation();
  const { requireAuth } = useAuthGate();
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-4 flex gap-3 overflow-x-auto pb-2 scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <button
        type="button"
        onClick={() => requireAuth(() => setOpen(true))}
        className="flex shrink-0 flex-col items-center gap-1"
      >
        <div className="relative flex h-[68px] w-[68px] items-center justify-center rounded-full bg-gradient-to-br from-ecopet-green to-ecopet-yellow p-[2px]">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-[var(--ep-bg-elevated)]">
            <Plus className="h-6 w-6 text-ecopet-green" />
          </div>
        </div>
        <span className="max-w-[64px] truncate text-[10px] font-medium">{t("cli.storiesBar.seuStory")}</span>
      </button>
      {stories.map((story) => (
        <Link
          key={story.id}
          href={`/social/stories/${story.id}`}
          className="flex shrink-0 flex-col items-center gap-1"
        >
          <div
            className={cn(
              "rounded-full p-[2px]",
              story.viewed
                ? "bg-ecopet-gray/30"
                : story.isAdoption
                  ? "bg-gradient-to-br from-rose-500 to-pink-500"
                  : story.isSponsored
                    ? "bg-gradient-to-br from-ecopet-yellow to-amber-500"
                    : "bg-gradient-to-br from-ecopet-green to-ecopet-yellow"
            )}
          >
            <div className="rounded-full bg-[var(--ep-bg-elevated)] p-[2px]">
              <div className="relative h-14 w-14 overflow-hidden rounded-full">
                <Image src={story.profile.avatar} alt={story.profile.name} fill className="object-cover" />
              </div>
            </div>
          </div>
          <span className="max-w-[64px] truncate text-[10px] font-medium">
            {story.label ?? story.profile.name.split(" ")[0]}
          </span>
        </Link>
      ))}
      <StoryComposer open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
