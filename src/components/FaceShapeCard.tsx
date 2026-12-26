"use client";

import { useState } from "react";
import { Eye, EyeOff, GitCompareArrows, Ruler, Sparkles, UserRound } from "lucide-react";
import type { FaceShape, MeasurementLine } from "@/types";
import { ALL_SHAPES, SHAPE_LABELS } from "@/lib/vision/geometry";
import { useAppStore } from "@/store/useAppStore";
import { SectionTitle } from "./ui";

const LINE_COLORS: Record<MeasurementLine["id"], string> = {
  forehead: "#38bdf8",
  cheekbone: "#2dd4bf",
  jawline: "#fbbf24",
  length: "#c084fc",
};

export function FaceShapeCard() {
  const analysis = useAppStore((s) => s.analysis);
  const showLandmarks = useAppStore((s) => s.showLandmarks);
  const setShowLandmarks = useAppStore((s) => s.setShowLandmarks);
  const manualShape = useAppStore((s) => s.manualShape);
  const setManualShape = useAppStore((s) => s.setManualShape);
  const [aspect, setAspect] = useState<number>(0.75);

  const shape = analysis?.shape;
  const secondary = analysis?.secondary;
  const ratios = analysis?.ratios;

  const ratioRows = ratios
    ? [
        { label: "Forehead ÷ cheekbone", value: ratios.foreheadToCheek, ideal: "0.90 – 1.02", note: "Upper-face width" },
        { label: "Cheekbone ÷ jawline", value: ratios.cheekToJaw, ideal: "1.15 – 1.38", note: "Jaw taper" },
        { label: "Face length ÷ width", value: ratios.lengthToWidth, ideal: "1.05 – 1.28", note: "Face index" },
        { label: "Jawline angle", value: ratios.jawAngleDeg, ideal: "124° – 140°", note: "Mandibular angle", suffix: "°" },
        { label: "Chin sharpness", value: ratios.chinSharpnessDeg, ideal: "110° – 136°", note: "Mental angle", suffix: "°" },
      ]
    : [];

  return (
    <section className="panel panel-pad" aria-label="Face shape results">
      <SectionTitle
        eyebrow="Step 2 · Geometry"
        title="Face shape breakdown"
        right={
          analysis && analysis.landmarks.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowLandmarks(!showLandmarks)}
              className="btn-ghost !min-h-[40px] !py-1.5 text-xs"
              aria-pressed={showLandmarks}
            >
              {showLandmarks ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {showLandmarks ? "Hide Ratios" : "Show Ratios"}
            </button>
          ) : undefined
        }
      />

      {/* Headline result */}
      <div className="rounded-2xl bg-gradient-to-br from-accent-50 to-teal-50/40 p-4 dark:from-accent-950/50 dark:to-ink-950">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-600 px-3 py-1 text-xs font-bold text-white dark:bg-accent-500 dark:text-ink-950">
            <Sparkles className="h-3.5 w-3.5" />
            {analysis ? `${analysis.confidence}% match` : "Awaiting scan"}
          </span>
          {analysis?.manualOverride && (
            <span className="chip !border-amber-300 !bg-amber-50 !text-amber-800 dark:!border-amber-800 dark:!bg-amber-950/50 dark:!text-amber-200">
              Manual override
            </span>
          )}
          {analysis && !analysis.manualOverride && analysis.lighting && !analysis.lighting.adequate && (
            <span className="chip !border-amber-300 !bg-amber-50 !text-amber-800 dark:!border-amber-800 dark:!bg-amber-950/50 dark:!text-amber-200">
              Low-light estimate
            </span>
          )}
        </div>
        <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 dark:text-white">
          {shape ? SHAPE_LABELS[shape] : "Your face shape"}
        </h3>
        {secondary && (
          <p className="mt-1 text-sm font-medium text-accent-700 dark:text-accent-300">
            with slight {SHAPE_LABELS[secondary.shape]} traits
          </p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-600 dark:text-ink-300">
          {analysis
            ? analysis.summary
            : "Capture a front-facing photo or choose a shape below. All 468 landmarks and ratios are computed locally."}
        </p>
      </div>

      {/* Visual measurement overlay */}
      <div className="mt-4 overflow-hidden rounded-xl border border-ink-200 bg-ink-100/60 dark:border-ink-800 dark:bg-ink-950/60">
        <div className="relative mx-auto w-full max-w-[300px]" style={{ aspectRatio: `${aspect}` }}>
          {analysis?.imageDataUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={analysis.imageDataUrl}
                alt="Analyzed face with landmark measurements"
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth && img.naturalHeight) {
                    setAspect(img.naturalWidth / img.naturalHeight);
                  }
                }}
                className="absolute inset-0 h-full w-full"
              />
              {showLandmarks && analysis.landmarks.length > 0 && (
                <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-label="Post-capture SVG landmark overlay showing measured facial ratios">
                  {analysis.contour.length > 1 && (
                    <polyline
                      points={analysis.contour.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="0.006"
                      strokeOpacity="0.65"
                      strokeDasharray="0.012 0.008"
                    />
                  )}
                  {analysis.lines.map((line) => (
                    <g key={line.id}>
                      <line
                        x1={line.from.x}
                        y1={line.from.y}
                        x2={line.to.x}
                        y2={line.to.y}
                        stroke={LINE_COLORS[line.id]}
                        strokeWidth="0.008"
                        strokeLinecap="round"
                      />
                      <circle cx={line.from.x} cy={line.from.y} r="0.009" fill={LINE_COLORS[line.id]} stroke="#fff" strokeWidth="0.003" />
                      <circle cx={line.to.x} cy={line.to.y} r="0.009" fill={LINE_COLORS[line.id]} stroke="#fff" strokeWidth="0.003" />
                    </g>
                  ))}
                </svg>
              )}
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
              <UserRound className="h-10 w-10 text-ink-400" />
              <p className="text-xs text-ink-500 dark:text-ink-400">
                Landmark overlay appears after your scan
              </p>
            </div>
          )}
        </div>
        {analysis?.imageDataUrl && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-ink-200 px-3 py-2 dark:border-ink-800">
            {analysis.lines.map((line) => (
              <span key={line.id} className="inline-flex items-center gap-1.5 text-[10px] font-medium text-ink-600 dark:text-ink-300">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LINE_COLORS[line.id] }} />
                {line.label} · {line.value}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Highlight chips */}
      {analysis && analysis.highlights.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {analysis.highlights.map((h) => (
            <span key={h} className="chip">{h}</span>
          ))}
        </div>
      )}

      {/* Ratio table */}
      {ratioRows.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500 dark:text-ink-400">
            <Ruler className="h-3.5 w-3.5" /> Measured proportions
          </div>
          {ratioRows.map((row) => (
            <div key={row.label}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-ink-700 dark:text-ink-200">{row.label}</span>
                <span className="font-mono font-semibold text-ink-900 dark:text-white">
                  {row.value.toFixed(row.suffix ? 0 : 2)}{row.suffix ?? ""}
                  <span className="ml-1.5 font-sans text-[10px] font-normal text-ink-400">
                    typical {row.ideal}
                  </span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent-400 to-accent-600"
                  style={{
                    width: `${Math.min(100, Math.max(6, (row.value / (row.suffix ? 160 : 1.5)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Shape confidence distribution */}
      {analysis && !analysis.manualOverride && (
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer font-medium text-ink-600 hover:text-accent-600 dark:text-ink-300 dark:hover:text-accent-400">
            See geometric fit across all 6 shapes
          </summary>
          <div className="mt-2.5 space-y-1.5">
            {analysis.memberships.map((m) => (
              <div key={m.shape} className="flex items-center gap-2">
                <span className="w-32 shrink-0 text-ink-600 dark:text-ink-300">{SHAPE_LABELS[m.shape]}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                  <div
                    className={`h-full rounded-full ${m.shape === analysis.shape ? "bg-accent-500" : "bg-ink-300 dark:bg-ink-600"}`}
                    style={{ width: `${Math.round(m.fit * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-ink-500">{Math.round(m.fit * 100)}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Manual override */}
      <div className="mt-5 border-t border-ink-200 pt-4 dark:border-ink-800">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500 dark:text-ink-400">
          <GitCompareArrows className="h-3.5 w-3.5" /> Test another face shape (manual override)
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setManualShape("auto")}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              manualShape === "auto"
                ? "bg-ink-900 text-white dark:bg-white dark:text-ink-900"
                : "bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300"
            }`}
          >
            Auto
          </button>
          {ALL_SHAPES.map((s: FaceShape) => (
            <button
              key={s}
              type="button"
              onClick={() => setManualShape(s)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                manualShape === s
                  ? "bg-accent-600 text-white dark:bg-accent-500 dark:text-ink-950"
                  : "bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300"
              }`}
            >
              {SHAPE_LABELS[s]}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
