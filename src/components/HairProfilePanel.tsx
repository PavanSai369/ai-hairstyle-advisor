"use client";

import { Scissors, SlidersHorizontal } from "lucide-react";
import type { HairDensity, Hairline, HairType, MaintenanceLevel } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import { SectionTitle, Segmented } from "./ui";

export function HairProfilePanel() {
  const profile = useAppStore((s) => s.profile);
  const setProfile = useAppStore((s) => s.setProfile);

  return (
    <section className="panel panel-pad" aria-label="Hair profile inputs">
      <SectionTitle
        eyebrow="Step 3 · Hair profile"
        title="Fine-tune your recommendations"
        right={<SlidersHorizontal className="h-4 w-4 text-ink-400" />}
      />

      <div className="space-y-4">
        <div>
          <span className="field-label">Hair type</span>
          <Segmented<HairType>
            columns={4}
            value={profile.hairType}
            onChange={(hairType) => setProfile({ hairType })}
            options={[
              { value: "straight", label: "Straight" },
              { value: "wavy", label: "Wavy" },
              { value: "curly", label: "Curly" },
              { value: "coily", label: "Coily" },
            ]}
          />
        </div>

        <div>
          <span className="field-label">Density / volume</span>
          <Segmented<HairDensity>
            columns={3}
            value={profile.density}
            onChange={(density) => setProfile({ density })}
            options={[
              { value: "thin", label: "Thin" },
              { value: "medium", label: "Medium" },
              { value: "thick", label: "Thick" },
            ]}
          />
        </div>

        <div>
          <span className="field-label">Hairline / forehead</span>
          <Segmented<Hairline>
            columns={4}
            value={profile.hairline}
            onChange={(hairline) => setProfile({ hairline })}
            options={[
              { value: "receding", label: "Receding" },
              { value: "high", label: "High" },
              { value: "low", label: "Low" },
              { value: "balanced", label: "Balanced" },
            ]}
          />
        </div>

        <div>
          <span className="field-label">Maintenance level</span>
          <Segmented<MaintenanceLevel>
            columns={3}
            value={profile.maintenance}
            onChange={(maintenance) => setProfile({ maintenance })}
            options={[
              { value: "low", label: "Low · wash & go" },
              { value: "medium", label: "Medium · 5–10 min" },
              { value: "high", label: "High · daily" },
            ]}
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50/70 px-3.5 py-3 dark:border-ink-800 dark:bg-ink-950/50">
          <span className="flex items-center gap-2 text-xs font-medium text-ink-700 dark:text-ink-200">
            <Scissors className="h-4 w-4 text-accent-600 dark:text-accent-400" />
            Include beard / facial hair pairing
            <span className="hidden text-ink-400 sm:inline">(men&apos;s styles)</span>
          </span>
          <input
            type="checkbox"
            checked={profile.beardPairing}
            onChange={(e) => setProfile({ beardPairing: e.target.checked })}
            className="h-4 w-4 accent-accent-600"
          />
        </label>
      </div>
    </section>
  );
}
