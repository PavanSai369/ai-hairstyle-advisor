"use client";

import { useState } from "react";
import {
  Clock,
  FileText,
  Heart,
  Image as ImageIcon,
  Scale,
  Sparkles,
} from "lucide-react";
import type { FaceAnalysis, ScoredStyle } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import { ScoreRing } from "./ui";
import { TryOnModal } from "./TryOnModal";

export function StyleCard({ scored, analysis }: { scored: ScoredStyle; analysis: FaceAnalysis | null }) {
  const { style, matchScore, whyItWorks } = scored;
  const favorites = useAppStore((s) => s.favorites);
  const compareIds = useAppStore((s) => s.compareIds);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const setActiveStyleId = useAppStore((s) => s.setActiveStyleId);
  const [previewOpen, setPreviewOpen] = useState(false);

  const saved = favorites.includes(style.id);
  const comparing = compareIds.includes(style.id);

  return (
    <>
      <article className="panel flex flex-col p-4 transition hover:border-accent-300 dark:hover:border-accent-700 sm:p-5">
        <div className="flex items-start gap-3">
          <ScoreRing score={matchScore} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold leading-snug">{style.name}</h3>
              <button
                type="button"
                onClick={() => toggleFavorite(style.id)}
                className={`shrink-0 rounded-lg p-1.5 transition ${
                  saved
                    ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    : "text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800"
                }`}
                aria-label={saved ? `Remove ${style.name} from favorites` : `Save ${style.name} to favorites`}
                aria-pressed={saved}
              >
                <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
              </button>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="chip !py-0.5 !text-[10px] capitalize">{style.category}</span>
              {style.lengths.map((l) => (
                <span key={l} className="chip !py-0.5 !text-[10px] capitalize">{l}</span>
              ))}
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-500 dark:text-ink-400">
                <Clock className="h-3 w-3" /> {style.stylingMinutes} min
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-600 dark:text-ink-300">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-500" />
          <span>{whyItWorks}</span>
        </p>

        <div className="mt-3 flex flex-wrap gap-1">
          {style.products.slice(0, 3).map((p) => (
            <span key={p} className="rounded-md bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              {p}
            </span>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3 dark:border-ink-800">
          <button
            type="button"
            onClick={() => setActiveStyleId(style.id)}
            className="btn-primary !px-3 !py-1.5 text-xs"
          >
            <FileText className="h-3.5 w-3.5" /> Barber card
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(style.id)}
            className={`btn-ghost !px-2.5 !py-1.5 text-xs ${comparing ? "!border-accent-500 !text-accent-700 dark:!text-accent-300" : ""}`}
            aria-pressed={comparing}
          >
            <Scale className="h-3.5 w-3.5" /> {comparing ? "In compare" : "Compare"}
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="btn-ghost !px-2.5 !py-1.5 text-xs"
          >
            <ImageIcon className="h-3.5 w-3.5" /> Preview
          </button>
        </div>
      </article>
      {previewOpen && (
        <TryOnModal style={style} analysis={analysis} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  );
}
