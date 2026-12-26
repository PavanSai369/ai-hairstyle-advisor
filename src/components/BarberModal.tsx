"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Download,
  FileImage,
  FileText,
  Share2,
  X,
} from "lucide-react";
import { recommendStyles } from "@/lib/recommend/engine";
import {
  buildBarberCardText,
  downloadBarberCardText,
  downloadShareCardPng,
  shareBarberCard,
} from "@/lib/export/barberCard";
import { useAppStore } from "@/store/useAppStore";

export function BarberModal() {
  const activeStyleId = useAppStore((s) => s.activeStyleId);
  const setActiveStyleId = useAppStore((s) => s.setActiveStyleId);
  const analysis = useAppStore((s) => s.analysis);
  const profile = useAppStore((s) => s.profile);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  if (!activeStyleId || !analysis) return null;
  const scored = recommendStyles(analysis, profile).find((s) => s.style.id === activeStyleId);
  if (!scored) return null;
  const { style, matchScore, whyItWorks } = scored;
  const b = style.barber;

  const copy = async () => {
    await navigator.clipboard.writeText(buildBarberCardText(scored, analysis, profile));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    const outcome = await shareBarberCard(scored, analysis, profile);
    if (outcome === "copied") {
      setToast("Card text copied to clipboard");
      setTimeout(() => setToast(null), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Barber card for ${style.name}`}
      onClick={() => setActiveStyleId(null)}
    >
      <div
        className="panel safe-top safe-bottom my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-ink-200 bg-white/95 px-5 py-4 backdrop-blur dark:border-ink-800 dark:bg-ink-900/95 sm:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-600 dark:text-accent-400">
              Copyable Barber / Stylist Card · {matchScore}% match
            </p>
            <h3 className="mt-0.5 text-xl font-bold">{style.name}</h3>
          </div>
          <button
            type="button"
            onClick={() => setActiveStyleId(null)}
            className="btn-ghost !px-2 !py-1.5"
            aria-label="Close barber card"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="rounded-xl bg-accent-50 p-4 dark:bg-accent-950/40">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-700 dark:text-accent-300">
              Why it works for your face shape
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-800 dark:text-ink-100">{whyItWorks}</p>
            <p className="mt-2 text-xs text-ink-600 dark:text-ink-400">{style.geometryNote}</p>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              ["Clipper guards", b.guardNumbers],
              ["Fade / taper", b.fadeOrTaper],
              ["Top length", b.topLength],
              ["Layering & texture", b.layering],
              ["Styling time", `~${style.stylingMinutes} minutes`],
              ["Recommended products", style.products.join(", ")],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-ink-200 p-3 dark:border-ink-800">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-500 dark:text-ink-400">
                  {label}
                </dt>
                <dd className="mt-1 text-sm font-medium leading-snug">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="rounded-xl border border-ink-200 bg-ink-50 p-4 dark:border-ink-800 dark:bg-ink-950/50">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500 dark:text-ink-400">
              Read this straight to your barber
            </p>
            <p className="mt-1.5 text-sm leading-relaxed">{b.stylingScript}</p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/30">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" /> Styles to Avoid with this cut
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-rose-900/85 dark:text-rose-200/85">
              {style.avoidStyles.map((a) => (
                <li key={a.name}>• <strong>{a.name}</strong> — {a.reason}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-ink-200 pt-4 dark:border-ink-800">
            <button type="button" onClick={copy} className="btn-primary text-xs">
              {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy card text"}
            </button>
            <button type="button" onClick={share} className="btn-ghost text-xs">
              <Share2 className="h-4 w-4" /> Share
            </button>
            <button
              type="button"
              onClick={() => downloadBarberCardText(scored, analysis, profile)}
              className="btn-ghost text-xs"
            >
              <FileText className="h-4 w-4" /> Download .txt
            </button>
            <button
              type="button"
              onClick={() => void downloadShareCardPng(scored, analysis)}
              className="btn-ghost text-xs"
            >
              <FileImage className="h-4 w-4" /> Download summary PNG
            </button>
          </div>
          {toast && <p className="text-xs font-medium text-accent-600 dark:text-accent-400">{toast}</p>}
          <p className="flex items-center gap-1 text-[11px] text-ink-400">
            <Download className="h-3 w-3" /> Exports stay local — no account, no upload.
          </p>
        </div>
      </div>
    </div>
  );
}
