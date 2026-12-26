"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  FaceAnalysis,
  FaceShape,
  HairProfile,
  HistoryEntry,
  Theme,
} from "@/types";
import { assembleAnalysis, createReferenceAnalysis } from "@/lib/vision/geometry";
import { EMPTY_FILTERS, type RecommendationFilters } from "@/lib/recommend/engine";

export const DEFAULT_PROFILE: HairProfile = {
  hairType: "wavy",
  density: "medium",
  hairline: "balanced",
  beardPairing: false,
  maintenance: "medium",
};

export interface AppState {
  theme: Theme;
  analysis: FaceAnalysis | null;
  profile: HairProfile;
  filters: RecommendationFilters;
  favorites: string[];
  compareIds: string[];
  history: HistoryEntry[];
  manualShape: FaceShape | "auto";
  showLandmarks: boolean;
  activeStyleId: string | null;
  activeDrawer: "favorites" | "compare" | "history" | null;

  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setAnalysis: (analysis: FaceAnalysis | null, profile?: HairProfile) => void;
  setProfile: (profile: Partial<HairProfile>) => void;
  setFilters: (filters: Partial<RecommendationFilters>) => void;
  resetFilters: () => void;
  toggleFavorite: (id: string) => void;
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  setManualShape: (shape: FaceShape | "auto") => void;
  setShowLandmarks: (show: boolean) => void;
  setActiveStyleId: (id: string | null) => void;
  setActiveDrawer: (drawer: "favorites" | "compare" | "history" | null) => void;
  restoreHistory: (id: string) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      theme: "light",
      analysis: null,
      profile: DEFAULT_PROFILE,
      filters: EMPTY_FILTERS,
      favorites: [],
      compareIds: [],
      history: [],
      manualShape: "auto",
      showLandmarks: true,
      activeStyleId: null,
      activeDrawer: null,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "light" ? "dark" : "light" })),

      setAnalysis: (analysis, profile) =>
        set((s) => {
          if (!analysis) return { analysis: null, manualShape: "auto" };
          const effectiveProfile = profile ?? s.profile;
          const entry: HistoryEntry = {
            id: `${analysis.timestamp}-${Math.random().toString(36).slice(2, 7)}`,
            analysis,
            profile: effectiveProfile,
            previewDataUrl: analysis.imageDataUrl,
          };
          return {
            analysis,
            profile: effectiveProfile,
            manualShape: "auto",
            history: [entry, ...s.history].slice(0, 5),
          };
        }),

      setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),

      setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
      resetFilters: () => set({ filters: EMPTY_FILTERS }),

      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((f) => f !== id)
            : [...s.favorites, id],
          compareIds: s.favorites.includes(id)
            ? s.compareIds.filter((c) => c !== id)
            : s.compareIds,
        })),

      toggleCompare: (id) =>
        set((s) => {
          if (s.compareIds.includes(id)) {
            return { compareIds: s.compareIds.filter((c) => c !== id) };
          }
          if (s.compareIds.length >= 2) return { compareIds: [s.compareIds[1], id] };
          return { compareIds: [...s.compareIds, id] };
        }),

      clearCompare: () => set({ compareIds: [] }),

      setManualShape: (shape) => {
        const { analysis } = get();
        if (!analysis) {
          set({
            manualShape: shape === "auto" ? "auto" : shape,
            analysis: shape === "auto" ? null : createReferenceAnalysis(shape),
          });
          return;
        }
        if (shape === "auto") {
          const base = analysis.manualOverride
            ? assembleAnalysis(analysis.landmarks, {
                imageDataUrl: analysis.imageDataUrl,
                lighting: analysis.lighting,
              })
            : analysis;
          set({ manualShape: "auto", analysis: base });
          return;
        }
        const rebuilt = assembleAnalysis(analysis.landmarks, {
          imageDataUrl: analysis.imageDataUrl,
          lighting: analysis.lighting,
          manualShape: shape,
        });
        set({ manualShape: shape, analysis: rebuilt });
      },

      setShowLandmarks: (showLandmarks) => set({ showLandmarks }),
      setActiveStyleId: (activeStyleId) => set({ activeStyleId }),
      setActiveDrawer: (activeDrawer) => set({ activeDrawer }),

      restoreHistory: (id) => {
        const entry = get().history.find((h) => h.id === id);
        if (!entry) return;
        set({
          analysis: entry.analysis,
          profile: entry.profile,
          manualShape: entry.analysis.manualOverride ? entry.analysis.shape : "auto",
          activeDrawer: null,
        });
      },
      removeHistory: (id) =>
        set((s) => ({ history: s.history.filter((h) => h.id !== id) })),
      clearHistory: () => set({ history: [] }),
    }),
    {
      name: "ai-hairstyle-advisor-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        theme: s.theme,
        analysis: s.analysis,
        profile: s.profile,
        favorites: s.favorites,
        compareIds: s.compareIds,
        history: s.history,
        manualShape: s.manualShape,
        showLandmarks: s.showLandmarks,
      }),
    },
  ),
);
