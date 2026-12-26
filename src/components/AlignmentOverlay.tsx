"use client";

import type { CaptureGuidance } from "@/types";

/** Camera alignment oval + live status badge; purely visual guide. */
export function AlignmentOverlay({ guidance, latencyMs }: { guidance: CaptureGuidance; latencyMs: number | null }) {
  const color =
    guidance.status === "ok" ? "#2dd4bf" : guidance.status === "error" ? "#f87171" : "#fbbf24";
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full max-w-[300px]"
        aria-hidden="true"
      >
        <defs>
          <mask id="oval-cutout">
            <rect width="300" height="400" fill="white" />
            <ellipse cx="150" cy="200" rx="96" ry="150" fill="black" />
          </mask>
        </defs>
        <rect width="300" height="400" fill="rgba(6,12,20,0.42)" mask="url(#oval-cutout)" />
        <ellipse
          cx="150"
          cy="200"
          rx="96"
          ry="150"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeDasharray={guidance.status === "ok" ? undefined : "8 6"}
          opacity="0.95"
        />
        {/* Forehead / chin alignment ticks */}
        <line x1="134" y1="50" x2="166" y2="50" stroke={color} strokeWidth="2" />
        <line x1="134" y1="350" x2="166" y2="350" stroke={color} strokeWidth="2" />
        <line x1="54" y1="200" x2="74" y2="200" stroke={color} strokeWidth="2" />
        <line x1="226" y1="200" x2="246" y2="200" stroke={color} strokeWidth="2" />
      </svg>
      <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/65 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-sm">
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        {guidance.message}
      </div>
      {latencyMs !== null && (
        <div className="absolute bottom-3 right-3 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-mono text-teal-200 backdrop-blur-sm">
          on-device · {Math.round(latencyMs)} ms
        </div>
      )}
    </div>
  );
}
