"use client";

import { Heart, History, Scale, ShieldCheck, Sparkles } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { ThemeSync, ThemeToggle, ServiceWorkerRegistrar } from "./ThemeToggle";
import { CameraCapture } from "./CameraCapture";
import { FaceShapeCard } from "./FaceShapeCard";
import { HairProfilePanel } from "./HairProfilePanel";
import { RecommendationsGallery } from "./RecommendationsGallery";
import { BarberModal } from "./BarberModal";
import { FavoritesCompareDrawer } from "./FavoritesCompareDrawer";

export function AppShell() {
  const favorites = useAppStore((s) => s.favorites);
  const compareIds = useAppStore((s) => s.compareIds);
  const history = useAppStore((s) => s.history);
  const setActiveDrawer = useAppStore((s) => s.setActiveDrawer);

  return (
    <div className="min-h-screen">
      <ThemeSync />
      <ServiceWorkerRegistrar />

      <header className="safe-top safe-x sticky top-0 z-30 border-b border-ink-200/80 bg-white/85 backdrop-blur-lg dark:border-ink-800 dark:bg-[#0b0f17]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-teal-700 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight sm:text-base">
                AI Hairstyle Advisor
              </h1>
              <p className="hidden text-[10px] font-medium text-ink-500 dark:text-ink-400 sm:block">
                Facial geometry · curated styles · barber-ready instructions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="chip hidden !py-1 md:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" />
              On-device · offline-first
            </span>
            <button
              type="button"
              onClick={() => setActiveDrawer("history")}
              className="btn-ghost !px-2.5 !py-2 text-xs"
              title="Scan history"
              aria-label={`History (${history.length})`}
            >
              <History className="h-4 w-4" />
              <span className="hidden sm:inline">History</span>
              {history.length > 0 && (
                <span className="rounded-full bg-ink-200 px-1.5 text-[10px] font-bold dark:bg-ink-700">
                  {history.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer("compare")}
              className="btn-ghost !px-2.5 !py-2 text-xs"
              title="Compare hairstyles"
              aria-label={`Compare (${compareIds.length})`}
            >
              <Scale className="h-4 w-4" />
              <span className="hidden lg:inline">Compare</span>
              {compareIds.length > 0 && (
                <span className="rounded-full bg-accent-100 px-1.5 text-[10px] font-bold text-accent-700 dark:bg-accent-900 dark:text-accent-200">
                  {compareIds.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer("favorites")}
              className="btn-ghost !px-2.5 !py-2 text-xs"
              title="Saved favorites"
              aria-label={`Favorites (${favorites.length})`}
            >
              <Heart className="h-4 w-4" />
              <span className="hidden sm:inline">Saved</span>
              {favorites.length > 0 && (
                <span className="rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                  {favorites.length}
                </span>
              )}
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="safe-x mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(340px,430px)_1fr] lg:items-start lg:py-8">
        <div className="space-y-6">
          <CameraCapture />
          <FaceShapeCard />
          <HairProfilePanel />
        </div>
        <RecommendationsGallery />
      </main>

      <footer className="safe-x safe-bottom mx-auto max-w-7xl px-4 pb-10 text-center text-[11px] leading-relaxed text-ink-400 sm:px-6">
        <p>
          Privacy-first: MediaPipe Face Mesh runs 468-point landmark extraction locally in your browser.
          Photos, measurements, favorites and scan history stay in your device&apos;s localStorage — nothing is uploaded.
        </p>
      </footer>

      <BarberModal />
      <FavoritesCompareDrawer />
    </div>
  );
}
