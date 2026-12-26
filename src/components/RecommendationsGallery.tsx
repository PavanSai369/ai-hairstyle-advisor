"use client";

import { useMemo } from "react";
import { AlertCircle, Filter, Search, X } from "lucide-react";
import type { HairLength, MaintenanceLevel, StyleCategory } from "@/types";
import {
  filterRecommendations,
  getStylesToAvoid,
  recommendStyles,
} from "@/lib/recommend/engine";
import { SHAPE_LABELS } from "@/lib/vision/geometry";
import { useAppStore } from "@/store/useAppStore";
import { StyleCard } from "./StyleCard";

const LENGTHS: (HairLength | "all")[] = ["all", "short", "medium", "long"];
const MAINTENANCE: (MaintenanceLevel | "all")[] = ["all", "low", "medium", "high"];
const CATEGORIES: (StyleCategory | "all")[] = [
  "all", "crop", "fade", "part", "bangs", "bob", "layers", "textured", "updo", "long",
];

export function RecommendationsGallery() {
  const analysis = useAppStore((s) => s.analysis);
  const profile = useAppStore((s) => s.profile);
  const filters = useAppStore((s) => s.filters);
  const setFilters = useAppStore((s) => s.setFilters);
  const resetFilters = useAppStore((s) => s.resetFilters);

  const allScored = useMemo(
    () => (analysis ? recommendStyles(analysis, profile) : []),
    [analysis, profile],
  );
  const visible = useMemo(() => filterRecommendations(allScored, filters), [allScored, filters]);
  const avoid = useMemo(
    () => (analysis ? getStylesToAvoid(analysis.shape, allScored[0]?.style) : []),
    [analysis, allScored],
  );

  const filtersActive =
    filters.length !== "all" ||
    filters.maintenance !== "all" ||
    filters.category !== "all" ||
    filters.query.trim() !== "";

  return (
    <section id="recommendations" aria-label="Hairstyle recommendations">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-600 dark:text-accent-400">
            Step 4 · Matched cuts
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            Recommended hairstyles
          </h2>
        </div>
        {analysis && (
          <span className="chip">
            {SHAPE_LABELS[analysis.shape]} · {profile.hairType} · {profile.maintenance} upkeep
          </span>
        )}
      </div>

      {!analysis ? (
        <div className="panel panel-pad flex flex-col items-center justify-center py-14 text-center">
          <Filter className="mb-3 h-8 w-8 text-accent-500" />
          <h3 className="text-base font-bold">Your matches will appear here</h3>
          <p className="mt-1 max-w-sm text-sm text-ink-500 dark:text-ink-400">
            Scan a photo — or pick a face shape manually — and your hair profile will be scored against all 22 curated styles.
          </p>
        </div>
      ) : (
        <>
          {/* Search & filters */}
          <div className="panel mb-4 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input
                  type="search"
                  value={filters.query}
                  onChange={(e) => setFilters({ query: e.target.value })}
                  placeholder="Search styles, products, terms…"
                  className="w-full rounded-xl border border-ink-200 bg-ink-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-accent-500 dark:border-ink-700 dark:bg-ink-950"
                  aria-label="Search hairstyles"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={filters.length}
                  onChange={(e) => setFilters({ length: e.target.value as HairLength | "all" })}
                  className="rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 text-xs font-medium outline-none focus:border-accent-500 dark:border-ink-700 dark:bg-ink-950"
                  aria-label="Filter by length"
                >
                  {LENGTHS.map((l) => (
                    <option key={l} value={l}>{l === "all" ? "Any length" : `${l[0].toUpperCase()}${l.slice(1)}`}</option>
                  ))}
                </select>
                <select
                  value={filters.maintenance}
                  onChange={(e) => setFilters({ maintenance: e.target.value as MaintenanceLevel | "all" })}
                  className="rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 text-xs font-medium outline-none focus:border-accent-500 dark:border-ink-700 dark:bg-ink-950"
                  aria-label="Filter by maintenance"
                >
                  {MAINTENANCE.map((m) => (
                    <option key={m} value={m}>
                      {m === "all" ? "Any upkeep" : `${m[0].toUpperCase()}${m.slice(1)} upkeep`}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.category}
                  onChange={(e) => setFilters({ category: e.target.value as StyleCategory | "all" })}
                  className="rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 text-xs font-medium outline-none focus:border-accent-500 dark:border-ink-700 dark:bg-ink-950"
                  aria-label="Filter by category"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c === "all" ? "All categories" : `${c[0].toUpperCase()}${c.slice(1)}`}
                    </option>
                  ))}
                </select>
                {filtersActive && (
                  <button
                    type="button"
                    onClick={() => resetFilters()}
                    className="btn-ghost !px-2.5 !py-2 text-xs"
                    title="Reset filters"
                  >
                    <X className="h-3.5 w-3.5" /> Reset
                  </button>
                )}
              </div>
            </div>
            {/* Quick category chips alongside Short / Medium / Long filter */}
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quick category filter">
              {CATEGORIES.map((c) => {
                const active = filters.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFilters({ category: c })}
                    aria-pressed={active}
                    className={`min-h-[36px] rounded-full px-3 text-[11px] font-semibold capitalize transition ${
                      active
                        ? "bg-rose-600 text-white dark:bg-rose-500 dark:text-white"
                        : "bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700"
                    }`}
                  >
                    {c === "all" ? "All categories" : c}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-[11px] text-ink-500 dark:text-ink-400">
              Showing {visible.length} of {allScored.length} styles · ranked by face geometry, hair type, density &amp; upkeep
            </p>
          </div>

          {/* Styles to avoid — geometry-backed warnings */}
          <div
            role="alert"
            className="mb-4 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 dark:border-rose-900 dark:bg-rose-950/40"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-[0.06em] text-rose-800 dark:text-rose-200">
                  Styles to Avoid · {SHAPE_LABELS[analysis.shape]}
                </h3>
                <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                  These cuts work against your measured proportions.
                </p>
              </div>
            </div>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {avoid.map((item) => (
                <li
                  key={item.name}
                  className="rounded-xl border border-rose-200/80 bg-white/60 p-2.5 text-xs leading-relaxed text-rose-900/90 dark:border-rose-900/60 dark:bg-ink-950/40 dark:text-rose-100/90"
                >
                  <strong className="block text-rose-800 dark:text-rose-200">✕ {item.name}</strong>
                  <span className="mt-0.5 block">{item.reason}</span>
                </li>
              ))}
            </ul>
          </div>

          {visible.length === 0 ? (
            <div className="panel panel-pad text-center text-sm text-ink-500 dark:text-ink-400">
              No styles match these filters. Try widening your search.
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {visible.map((scored) => (
                <StyleCard key={scored.style.id} scored={scored} analysis={analysis} />
              ))}
            </div>
          )}

        </>
      )}
    </section>
  );
}
