import type { FaceAnalysis, Hairstyle } from "@/types";

export interface TryOnRequest {
  style: Hairstyle;
  analysis: FaceAnalysis | null;
  faceImageDataUrl?: string;
}

export interface TryOnResult {
  kind: "generated" | "reference";
  imageDataUrl?: string;
  /** Curated reference description shown when no generative API key is configured. */
  caption: string;
  provider: string;
}

/**
 * Phase 2 adapter contract. Implement this interface to plug in AR overlays
 * (MediaPipe + WebGL) or generative inpainting (e.g. Replicate / fal.ai).
 * The default implementation never leaves the device.
 */
export interface TryOnService {
  readonly name: string;
  isConfigured(): boolean;
  preview(request: TryOnRequest): Promise<TryOnResult>;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Locally drawn, style-aware cut silhouette used as an offline reference card. */
function buildReferenceIllustration(style: Hairstyle): string {
  const short = style.lengths.includes("short") && !style.lengths.includes("medium");
  const long = style.lengths.includes("long");
  const topPath = short
    ? "M 92 128 C 96 68, 138 44, 160 44 C 190 44, 224 68, 228 128 C 214 108, 188 100, 160 100 C 132 100, 106 108, 92 128 Z"
    : long
      ? "M 76 118 C 78 52, 122 34, 160 34 C 198 34, 242 52, 244 118 L 256 250 C 234 232, 220 200, 218 160 L 102 160 C 100 200, 86 232, 64 250 Z"
      : "M 80 124 C 82 58, 124 38, 160 38 C 196 38, 238 58, 240 124 L 246 214 C 224 204, 214 180, 214 150 L 106 150 C 106 180, 96 204, 74 214 Z";
  const fringe =
    style.category === "bangs" || style.category === "crop"
      ? `<path d="M 100 116 Q 160 138 220 116 L 218 148 Q 160 164 102 148 Z" fill="#2c3e50" opacity="0.95"/>`
      : "";

  return svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
  <rect width="320" height="320" rx="24" fill="#eef7f4"/>
  <ellipse cx="160" cy="286" rx="88" ry="14" fill="#d5eae4"/>
  <path d="M 128 234 L 128 292 L 192 292 L 192 234 Z" fill="#cbd5e1"/>
  <ellipse cx="160" cy="174" rx="52" ry="66" fill="#f2d3be"/>
  <path d="${topPath}" fill="#263445"/>
  ${fringe}
  <circle cx="140" cy="170" r="3" fill="#334155"/><circle cx="180" cy="170" r="3" fill="#334155"/>
  <path d="M 150 206 Q 160 212 170 206" stroke="#b47a68" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <text x="160" y="312" text-anchor="middle" fill="#475569" font-size="11" font-family="system-ui,sans-serif">${style.category.toUpperCase()} · REFERENCE SILHOUETTE</text>
</svg>`);
}

class LocalReferenceTryOnService implements TryOnService {
  readonly name = "Curated offline reference";

  isConfigured(): boolean {
    return false;
  }

  async preview(request: TryOnRequest): Promise<TryOnResult> {
    return {
      kind: "reference",
      imageDataUrl: buildReferenceIllustration(request.style),
      caption: request.style.visualPrompt,
      provider: this.name,
    };
  }
}

/**
 * Optional hosted inpainting adapter. Supply an endpoint that accepts
 * { image, prompt } and returns { imageDataUrl }. No key is bundled;
 * without config the service falls back to a curated local reference.
 */
class EndpointTryOnService implements TryOnService {
  readonly name = "Hosted inpainting endpoint";

  constructor(
    private readonly config: { endpoint: string; apiKey: string },
    private readonly fallback = new LocalReferenceTryOnService(),
  ) {}

  isConfigured(): boolean {
    return Boolean(this.config.endpoint && this.config.apiKey);
  }

  async preview(request: TryOnRequest): Promise<TryOnResult> {
    if (!request.faceImageDataUrl) return this.fallback.preview(request);
    try {
      const res = await fetch(this.config.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          image: request.faceImageDataUrl,
          prompt: request.style.visualPrompt,
          faceShape: request.analysis?.shape,
        }),
      });
      if (!res.ok) return this.fallback.preview(request);
      const data = (await res.json()) as { imageDataUrl?: string };
      if (!data.imageDataUrl) return this.fallback.preview(request);
      return {
        kind: "generated",
        imageDataUrl: data.imageDataUrl,
        caption: request.style.visualPrompt,
        provider: this.name,
      };
    } catch {
      return this.fallback.preview(request);
    }
  }
}

let activeService: TryOnService = new LocalReferenceTryOnService();

/** Configure an optional external try-on provider at runtime (client-side only). */
export function configureTryOn(config?: { endpoint?: string; apiKey?: string }): TryOnService {
  activeService =
    config?.endpoint && config?.apiKey
      ? new EndpointTryOnService({ endpoint: config.endpoint, apiKey: config.apiKey })
      : new LocalReferenceTryOnService();
  return activeService;
}

export function getTryOnService(): TryOnService {
  return activeService;
}

/** Stable facade referenced by the UI and by Phase 2 integrations. */
export const tryOnService: TryOnService = {
  get name() {
    return activeService.name;
  },
  isConfigured: () => activeService.isConfigured(),
  preview: (request) => activeService.preview(request),
};
