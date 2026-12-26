import type { FaceAnalysis, HairProfile, ScoredStyle } from "@/types";
import { SHAPE_LABELS } from "@/lib/vision/geometry";
import { downloadDataUrl, downloadText } from "@/lib/utils/image";

export function buildBarberCardText(
  scored: ScoredStyle,
  analysis: FaceAnalysis | null,
  profile: HairProfile,
): string {
  const { style, matchScore, whyItWorks } = scored;
  const b = style.barber;
  const shape = analysis ? SHAPE_LABELS[analysis.shape] : "Not scanned";
  return [
    `AI HAIRSTYLE ADVISOR — BARBER / STYLIST CARD`,
    `Style: ${style.name} (${style.category}) — ${matchScore}% match`,
    analysis
      ? `Face shape: ${shape}${analysis.confidence < 100 ? ` (${analysis.confidence}% match)` : " (manual)"}`
      : `Face shape: ${shape}`,
    `Profile: ${profile.hairType} · ${profile.density} density · ${profile.hairline} hairline · ${profile.maintenance} maintenance`,
    ``,
    `CLIPPERS / GUARDS: ${b.guardNumbers}`,
    `FADE / TAPER: ${b.fadeOrTaper}`,
    `TOP LENGTH: ${b.topLength}`,
    `LAYERING & TEXTURE: ${b.layering}`,
    ``,
    `WHAT TO SAY:`,
    b.stylingScript,
    ``,
    `WHY IT WORKS:`,
    whyItWorks,
    `Styling time: ~${style.stylingMinutes} min`,
    `Products: ${style.products.join(", ")}`,
    ``,
    `Generated on-device by AI Hairstyle Advisor.`,
  ].join("\n");
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Self-contained SVG summary card — no external fonts or images, works offline. */
export function buildShareCardSvg(scored: ScoredStyle, analysis: FaceAnalysis | null): string {
  const { style, matchScore } = scored;
  const shape = analysis ? SHAPE_LABELS[analysis.shape] : "Custom profile";
  const lines = wrapLines(style.barber.stylingScript, 62).slice(0, 5);
  const textLines = lines
    .map(
      (line, i) =>
        `<text x="56" y="${540 + i * 30}" fill="#334155" font-size="18" font-family="system-ui,sans-serif">${escapeXml(line)}</text>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="800" viewBox="0 0 900 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#134e4a"/>
    </linearGradient>
  </defs>
  <rect width="900" height="800" fill="url(#bg)"/>
  <rect x="24" y="24" width="852" height="752" rx="28" fill="#ffffff"/>
  <rect x="24" y="24" width="852" height="150" rx="28" fill="#0f172a"/>
  <rect x="24" y="130" width="852" height="44" fill="#0f172a"/>
  <text x="56" y="76" fill="#5eead4" font-size="16" letter-spacing="3" font-family="system-ui,sans-serif">AI HAIRSTYLE ADVISOR · BARBER CARD</text>
  <text x="56" y="128" fill="#ffffff" font-size="40" font-weight="700" font-family="system-ui,sans-serif">${escapeXml(style.name)}</text>
  <rect x="690" y="62" width="146" height="64" rx="16" fill="#14b8a6"/>
  <text x="763" y="104" text-anchor="middle" fill="#ffffff" font-size="26" font-weight="700" font-family="system-ui,sans-serif">${matchScore}%</text>
  <text x="56" y="220" fill="#64748b" font-size="17" font-family="system-ui,sans-serif">DETECTED FACE SHAPE</text>
  <text x="56" y="256" fill="#0f172a" font-size="28" font-weight="700" font-family="system-ui,sans-serif">${escapeXml(shape)}</text>
  <text x="56" y="306" fill="#64748b" font-size="17" font-family="system-ui,sans-serif">GUARDS &amp; FADE</text>
  <text x="56" y="340" fill="#0f172a" font-size="20" font-weight="600" font-family="system-ui,sans-serif">${escapeXml(style.barber.guardNumbers)}</text>
  <text x="56" y="374" fill="#334155" font-size="18" font-family="system-ui,sans-serif">${escapeXml(style.barber.fadeOrTaper)}</text>
  <text x="56" y="424" fill="#64748b" font-size="17" font-family="system-ui,sans-serif">TOP LENGTH &amp; LAYERING</text>
  <text x="56" y="458" fill="#334155" font-size="18" font-family="system-ui,sans-serif">${escapeXml(style.barber.topLength)} · ${escapeXml(style.barber.layering)}</text>
  <text x="56" y="512" fill="#64748b" font-size="17" font-family="system-ui,sans-serif">WHAT TO TELL YOUR BARBER</text>
  ${textLines}
  <text x="56" y="718" fill="#0f766e" font-size="16" font-weight="600" font-family="system-ui,sans-serif">~${style.stylingMinutes} min styling · ${escapeXml(style.products.slice(0, 3).join(", "))}</text>
  <text x="56" y="748" fill="#94a3b8" font-size="13" font-family="system-ui,sans-serif">Analyzed 100% on-device · No photos uploaded</text>
</svg>`;
}

export async function downloadShareCardPng(
  scored: ScoredStyle,
  analysis: FaceAnalysis | null,
): Promise<void> {
  const svg = buildShareCardSvg(scored, analysis);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 800;
    canvas.getContext("2d")?.drawImage(img, 0, 0);
    downloadDataUrl(`${scored.style.id}-barber-card.png`, canvas.toDataURL("image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBarberCardText(
  scored: ScoredStyle,
  analysis: FaceAnalysis | null,
  profile: HairProfile,
): void {
  downloadText(
    `${scored.style.id}-barber-card.txt`,
    buildBarberCardText(scored, analysis, profile),
  );
}

export async function shareBarberCard(
  scored: ScoredStyle,
  analysis: FaceAnalysis | null,
  profile: HairProfile,
): Promise<"shared" | "copied" | "unsupported"> {
  const text = buildBarberCardText(scored, analysis, profile);
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: `${scored.style.name} — Barber Card`, text });
      return "shared";
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return "copied";
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}
