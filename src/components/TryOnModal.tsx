"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import type { FaceAnalysis, Hairstyle } from "@/types";
import { useTryOn } from "@/lib/tryOn/useTryOn";

export function TryOnModal({
  style,
  analysis,
  onClose,
}: {
  style: Hairstyle;
  analysis: FaceAnalysis | null;
  onClose: () => void;
}) {
  const { result, loading, service } = useTryOn(style, analysis);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Visual preview for ${style.name}`}
      onClick={onClose}
    >
      <div
        className="panel safe-top safe-bottom w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-600 dark:text-accent-400">
              Visual preview · Phase 2
            </p>
            <h3 className="text-base font-bold">{style.name}</h3>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost !px-2 !py-1.5" aria-label="Close preview">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-ink-100 dark:bg-ink-800">
            {loading || !result?.imageDataUrl ? (
              <Loader2 className="h-7 w-7 animate-spin text-accent-500" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={result.imageDataUrl} alt={`${style.name} reference illustration`} className="h-full w-full object-contain" />
            )}
          </div>
          <p className="mt-4 text-sm font-medium text-ink-800 dark:text-ink-100">{result?.caption}</p>
          <p className="mt-2 rounded-xl bg-ink-50 p-3 text-xs leading-relaxed text-ink-500 dark:bg-ink-950 dark:text-ink-400">
            <Sparkles className="mr-1 inline h-3.5 w-3.5 text-accent-500" />
            Provider: <strong>{result?.provider ?? service.name}</strong>.{" "}
            {result?.kind === "reference"
              ? "No generative API key is configured, so a curated local silhouette is shown. Configure tryOnService with an endpoint + key to enable AR or inpainting previews. All reference assets work offline."
              : "Generated preview returned by your configured try-on endpoint."}
          </p>
        </div>
      </div>
    </div>
  );
}
