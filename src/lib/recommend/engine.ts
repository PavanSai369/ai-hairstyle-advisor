import { hairstyles as rawStyles } from "@/data/hairstyles";
import type {
  FaceAnalysis,
  FaceShape,
  HairLength,
  HairProfile,
  Hairstyle,
  MaintenanceLevel,
  ScoredStyle,
  StyleCategory,
} from "@/types";

export const STYLES = rawStyles as Hairstyle[];

/**
 * Rule-based scoring matrix. Shape geometry dominates, followed by hair type,
 * then practical constraints (density, maintenance, hairline, beard pairing).
 */
export const SCORE_WEIGHTS = {
  faceShape: 0.42,
  hairType: 0.21,
  density: 0.11,
  maintenance: 0.11,
  hairline: 0.08,
  beard: 0.07,
} as const;

/** Cuts that work against each shape's measured proportions. */
export const AVOID_FOR_SHAPE: Record<FaceShape, { name: string; reason: string }[]> = {
  oval: [
    {
      name: "Heavy straight-across bowl fringe",
      reason: "Hides the forehead and flattens a balanced ~1.16 L:W ratio into a shorter, heavier block.",
    },
    {
      name: "Extreme vertical quiff with shaved sides",
      reason: "Pushes L:W past 1.24 and turns an even oval contour into an oblong one.",
    },
    {
      name: "Wide cheek-level horizontal flare",
      reason: "Adds bulk at the cheekbone band (FCR ≈ 0.97) and reduces jaw taper visibility.",
    },
  ],
  round: [
    {
      name: "Cheek-length blunt bob with center part",
      reason: "Adds width across the widest band of a ~1.09 L:W face, reinforcing circularity.",
    },
    {
      name: "Flat, slicked-down sides with no crown lift",
      reason: "Removes the vertical height needed to lengthen a compact face index.",
    },
    {
      name: "Full, rounded Afro shape with no height graduation",
      reason: "Mirrors the round jaw outline instead of creating an elongated oval silhouette.",
    },
  ],
  square: [
    {
      name: "Sharp razor line-up with uniform buzz",
      reason: "Draws a hard horizontal border that emphasizes a ~123° gonion and wide bigonial line.",
    },
    {
      name: "Blunt, horizontal chin-level ends",
      reason: "Echoes the flat ~135° chin angle and makes the jaw look broader.",
    },
    {
      name: "Heavy, straight-across sculpted fringe with flared sides",
      reason: "Builds width at the temples that competes with an already strong jaw.",
    },
  ],
  diamond: [
    {
      name: "Tight slick-back or pulled-back high ponytail",
      reason: "Exposes a narrow FCR (<0.90) while cheekbones remain the widest feature (CJR >1.30).",
    },
    {
      name: "Skin-faded sides with pinpoint narrow top",
      reason: "Shrinks the forehead further and sharpens the V-shaped chin angle (~108°).",
    },
    {
      name: "Very short, feathered temple cut",
      reason: "Removes the only area that can add width above the cheekbones.",
    },
  ],
  heart: [
    {
      name: "Sleek center-part pulled fully back",
      reason: "Spotlights the wide forehead (FCR >1.00) and the narrow, pointed chin (CJR >1.30).",
    },
    {
      name: "High, tight pixie with exposed temples",
      reason: "Narrows the upper face and accentuates the V-taper toward the chin.",
    },
    {
      name: "Long, heavy, straight one-length layers ending above the jaw",
      reason: "Leaves the pointed chin uncovered without adding lower-face width.",
    },
  ],
  oblong: [
    {
      name: "Long sleek center part with zero fringe",
      reason: "Extends an already high L:W ratio (>1.24) into an even taller vertical line.",
    },
    {
      name: "Tall pompadour or high-top fade",
      reason: "Adds crown height instead of side width — the opposite of what an elongated face needs.",
    },
    {
      name: "Long face-framing strands ending below the chin",
      reason: "Drawn vertical lines further elongate the face rather than breaking it horizontally.",
    },
  ],
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function blendShapeWeight(style: Hairstyle, analysis: FaceAnalysis): number {
  const primary = style.faceShapeWeights[analysis.shape] ?? 0.7;
  if (!analysis.secondary) return primary;
  // A close secondary shape tempers the primary weight by up to 22%.
  const secondaryWeight = analysis.secondary.confidence / 100;
  return clamp(
    primary * (1 - 0.22 * secondaryWeight) +
      (style.faceShapeWeights[analysis.secondary.shape] ?? 0.7) * 0.22 * secondaryWeight,
    0,
    1,
  );
}

/** Score and rank the entire style database against a face analysis + hair profile. */
export function recommendStyles(analysis: FaceAnalysis, profile: HairProfile): ScoredStyle[] {
  const scored = STYLES.map((style) => {
    const faceShape = blendShapeWeight(style, analysis);
    const hairType = style.hairTypeWeights[profile.hairType];
    const density = style.densityWeights[profile.density];
    const maintenance = style.maintenanceWeights[profile.maintenance];
    const hairline = style.hairlineWeights[profile.hairline];
    // Rule: beard pairing boosts beard-friendly cuts and penalizes styles without
    // a clean jaw/sideburn transition; when disabled all styles are neutral.
    const beard = !profile.beardPairing
      ? 0.85
      : style.beardFriendly
        ? 1.0
        : 0.55;

    const raw =
      SCORE_WEIGHTS.faceShape * faceShape +
      SCORE_WEIGHTS.hairType * hairType +
      SCORE_WEIGHTS.density * density +
      SCORE_WEIGHTS.maintenance * maintenance +
      SCORE_WEIGHTS.hairline * hairline +
      SCORE_WEIGHTS.beard * beard;

    // Rule: a receding hairline combined with a fringe-heavy category is penalised
    // beyond its static hairline weight.
    const fringePenalty =
      profile.hairline === "receding" &&
      (style.category === "bangs" || style.id === "french-crop-fringe")
        ? 0.05
        : 0;

    const matchScore = Math.round(clamp((raw - fringePenalty) * 100, 35, 99));
    const whyItWorks =
      style.whyItWorks[analysis.shape] ??
      `${style.geometryNote} For ${analysis.shape} proportions (L:W ${analysis.ratios.lengthToWidth.toFixed(2)}, cheek-to-jaw ${analysis.ratios.cheekToJaw.toFixed(2)}), this cut keeps volume where your geometry needs it.`;

    return {
      style,
      matchScore,
      breakdown: { faceShape, hairType, density, maintenance, hairline, beard },
      whyItWorks,
    };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore || a.style.name.localeCompare(b.style.name));
}

export interface RecommendationFilters {
  length: HairLength | "all";
  maintenance: MaintenanceLevel | "all";
  category: StyleCategory | "all";
  query: string;
}

export const EMPTY_FILTERS: RecommendationFilters = {
  length: "all",
  maintenance: "all",
  category: "all",
  query: "",
};

export function filterRecommendations(
  items: ScoredStyle[],
  filters: RecommendationFilters,
): ScoredStyle[] {
  const q = filters.query.trim().toLowerCase();
  return items.filter(({ style }) => {
    if (filters.length !== "all" && !style.lengths.includes(filters.length)) return false;
    if (
      filters.maintenance !== "all" &&
      style.maintenanceWeights[filters.maintenance] < 0.75
    ) {
      return false;
    }
    if (filters.category !== "all" && style.category !== filters.category) return false;
    if (q) {
      const haystack = [
        style.name,
        style.category,
        style.geometryNote,
        ...style.products,
        ...style.lengths,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/** Geometry-backed "Styles to Avoid" for the detected face shape. */
export function getStylesToAvoid(shape: FaceShape, style?: Hairstyle) {
  const shapeSpecific = AVOID_FOR_SHAPE[shape];
  const styleSpecific = style?.avoidStyles ?? [];
  const seen = new Set<string>();
  return [...styleSpecific, ...shapeSpecific].filter((item) => {
    const key = item.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
