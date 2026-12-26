"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Heart,
  History,
  RotateCcw,
  Scale,
  Trash2,
  X,
} from "lucide-react";
import { recommendStyles } from "@/lib/recommend/engine";
import { SHAPE_LABELS } from "@/lib/vision/geometry";
import { useAppStore } from "@/store/useAppStore";

export function FavoritesCompareDrawer() {
  const drawer = useAppStore((s) => s.activeDrawer);
  const setDrawer = useAppStore((s) => s.setActiveDrawer);
  const favorites = useAppStore((s) => s.favorites);
  const compareIds = useAppStore((s) => s.compareIds);
  const history = useAppStore((s) => s.history);
  const analysis = useAppStore((s) => s.analysis);
  const profile = useAppStore((s) => s.profile);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const toggleCompare = useAppStore((s) => s.toggleCompare);
  const clearCompare = useAppStore((s) => s.clearCompare);
  const setActiveStyleId = useAppStore((s) => s.setActiveStyleId);
  const restoreHistory = useAppStore((s) => s.restoreHistory);
  const removeHistory = useAppStore((s) => s.removeHistory);
  const clearHistory = useAppStore((s) => s.clearHistory);

  const [tab, setTab] = useState<"favorites" | "compare" | "history">("favorites");

  useEffect(() => {
    if (drawer) setTab(drawer);
  }, [drawer]);

  if (!drawer) return null;

  const ranked = analysis ? recommendStyles(analysis, profile) : [];
  const favScored = ranked.filter((s) => favorites.includes(s.style.id));
  const compareScored = compareIds
    .map((id) => ranked.find((s) => s.style.id === id))
    .filter((item): item is (typeof ranked)[number] => Boolean(item));

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Saved styles, comparison and history"
      onClick={() => setDrawer(null)}
    >
      <div
        className="safe-top safe-bottom flex h-full w-full max-w-lg flex-col bg-white shadow-2xl dark:bg-ink-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800">
          <h2 className="text-lg font-bold">Your toolkit</h2>
          <button
            type="button"
            onClick={() => setDrawer(null)}
            className="btn-ghost !min-h-[40px] !px-2 !py-1.5"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 border-b border-ink-200 p-2 dark:border-ink-800">
          {[
            { id: "favorites", label: "Favorites", icon: Heart, count: favorites.length },
            { id: "compare", label: "Compare", icon: Scale, count: compareIds.length },
            { id: "history", label: "History", icon: History, count: history.length },
          ].map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                tab === id
                  ? "bg-accent-600 text-white dark:bg-accent-500 dark:text-ink-950"
                  : "text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label} ({count})
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === "favorites" && (
            <div className="space-y-3">
              {favScored.length === 0 ? (
                <Empty text="Tap the heart on any hairstyle to save it here for later." />
              ) : (
                favScored.map(({ style, matchScore }) => (
                  <div key={style.id} className="flex items-center gap-3 rounded-xl border border-ink-200 p-3 dark:border-ink-800">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">{style.name}</p>
                      <p className="text-xs text-ink-500 dark:text-ink-400">
                        {matchScore}% match · ~{style.stylingMinutes} min · {style.category}
                      </p>
                    </div>
                    <button type="button" onClick={() => toggleCompare(style.id)} className="btn-ghost !min-h-[40px] !px-2 !py-1.5 text-xs" aria-label={`Compare ${style.name}`}>
                      <Scale className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawer(null);
                        setActiveStyleId(style.id);
                      }}
                      className="btn-primary !min-h-[40px] !px-2.5 !py-1.5 text-xs"
                    >
                      Card
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(style.id)}
                      className="min-h-[40px] min-w-[40px] text-rose-500 hover:opacity-70"
                      aria-label={`Remove ${style.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "compare" && (
            <div className="space-y-4">
              {compareIds.length > 0 && (
                <div className="flex justify-end">
                  <button type="button" onClick={clearCompare} className="btn-ghost !min-h-[40px] !py-1.5 text-xs">
                    <X className="h-3.5 w-3.5" /> Clear Compare
                  </button>
                </div>
              )}
              {compareScored.length < 2 ? (
                <Empty text={`Select ${2 - compareScored.length} more style(s) with the Compare button to see them side by side.`} />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    {compareScored.map(({ style, matchScore }) => (
                      <div key={style.id} className="rounded-xl border border-ink-200 p-3 dark:border-ink-800">
                        <p className="text-xs font-bold leading-snug">{style.name}</p>
                        <p className="mt-1 text-2xl font-extrabold text-accent-600 dark:text-accent-400">
                          {matchScore}%
                        </p>
                        <div className="mt-2 space-y-1.5 text-[11px]">
                          <p className="flex items-center gap-1 text-ink-600 dark:text-ink-300">
                            <Clock className="h-3 w-3" /> ~{style.stylingMinutes} min
                          </p>
                          <p className="text-ink-600 dark:text-ink-300">
                            Upkeep: {Object.entries(style.maintenanceWeights)
                              .sort((a, b) => b[1] - a[1])[0][0]}
                          </p>
                          <p className="text-ink-600 dark:text-ink-300">{style.barber.guardNumbers}</p>
                          <p className="text-ink-600 dark:text-ink-300">{style.barber.fadeOrTaper}</p>
                          <p className="text-ink-600 dark:text-ink-300">Top: {style.barber.topLength}</p>
                          <p className="text-ink-600 dark:text-ink-300">{style.barber.layering}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDrawer(null);
                            setActiveStyleId(style.id);
                          }}
                          className="btn-primary mt-3 w-full !min-h-[40px] !py-1.5 text-[11px]"
                        >
                          Full barber card
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl bg-ink-50 p-3 text-xs dark:bg-ink-950">
                    <p className="font-semibold">Barber instructions, side by side</p>
                    <p className="mt-1.5 text-ink-600 dark:text-ink-300">
                      {compareScored[0].style.name}: {compareScored[0].style.barber.stylingScript}
                    </p>
                    <p className="mt-2 text-ink-600 dark:text-ink-300">
                      {compareScored[1].style.name}: {compareScored[1].style.barber.stylingScript}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "history" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-ink-500 dark:text-ink-400">Last 5 scans kept locally · tap to restore</p>
                {history.length > 0 && (
                  <button type="button" onClick={clearHistory} className="min-h-[40px] px-2 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400">
                    Clear all
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <Empty text="Your last 5 scans will appear here so you can compare lighting and angles." />
              ) : (
                history.map((entry) => (
                  <div key={entry.id} className="flex items-center gap-2 rounded-xl border border-ink-200 p-2 dark:border-ink-800">
                    <button
                      type="button"
                      onClick={() => restoreHistory(entry.id)}
                      className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left transition hover:bg-ink-50 dark:hover:bg-ink-800/70"
                      aria-label={`Restore ${SHAPE_LABELS[entry.analysis.shape]} scan from ${new Date(entry.analysis.timestamp).toLocaleString()}`}
                    >
                      {entry.previewDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.previewDataUrl}
                          alt={`Scan from ${new Date(entry.analysis.timestamp).toLocaleString()}`}
                          className="h-14 w-12 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg bg-ink-100 dark:bg-ink-800">
                          <History className="h-4 w-4 text-ink-400" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-bold">
                          {SHAPE_LABELS[entry.analysis.shape]}
                          {entry.analysis.confidence < 100 && (
                            <span className="text-xs font-medium text-accent-600 dark:text-accent-400">
                              {entry.analysis.confidence}%
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-ink-500 dark:text-ink-400">
                          L:W {entry.analysis.ratios.lengthToWidth.toFixed(2)} · cheek:jaw{" "}
                          {entry.analysis.ratios.cheekToJaw.toFixed(2)} · forehead{" "}
                          {entry.analysis.ratios.foreheadToCheek.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-ink-400">
                          {new Date(entry.analysis.timestamp).toLocaleString()}
                        </p>
                      </div>
                      <RotateCcw className="h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHistory(entry.id)}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center text-ink-400 hover:text-rose-500"
                      aria-label="Delete scan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-300 p-8 text-center text-xs text-ink-500 dark:border-ink-700 dark:text-ink-400">
      {text}
    </div>
  );
}
