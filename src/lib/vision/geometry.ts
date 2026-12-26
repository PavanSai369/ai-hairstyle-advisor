import type {
  FaceAnalysis,
  FaceShape,
  FacialRatios,
  Landmark,
  MeasurementLine,
  ShapeMembership,
} from "@/types";

/**
 * Canonical MediaPipe Face Mesh (468-point) landmark indices.
 * Names follow standard soft-tissue anthropometry:
 * 21/251 frontotemporale (forehead width), 234/454 zygion (cheekbone width),
 * 172/397 gonion (jaw corners), 152 gnathion/menton (chin), 168 nasion, 10 upper mesh border.
 */
export const LM = {
  FOREHEAD_TOP: 10,
  NASION: 168,
  GLABELLA: 9,
  FOREHEAD_LEFT: 21, // right frontotemporale in subject space
  FOREHEAD_RIGHT: 251,
  CHEEK_LEFT: 234, // zygion / bizygomatic edge
  CHEEK_RIGHT: 454,
  JAW_LEFT: 172, // gonion / bigonial edge
  JAW_RIGHT: 397,
  CHIN: 152, // menton
  NOSE_TIP: 1,
  EYE_INNER_LEFT: 133,
  EYE_INNER_RIGHT: 362,
  EYE_OUTER_LEFT: 33,
  EYE_OUTER_RIGHT: 263,
} as const;

/** Face oval contour in clockwise order, used for the visual overlay. */
export const FACE_CONTOUR = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109, 10,
] as const;

export const ALL_SHAPES: FaceShape[] = [
  "oval",
  "round",
  "square",
  "diamond",
  "heart",
  "oblong",
];

export const SHAPE_LABELS: Record<FaceShape, string> = {
  oval: "Oval",
  round: "Round",
  square: "Square",
  diamond: "Diamond",
  heart: "Heart",
  oblong: "Oblong / Rectangle",
};

export const SHAPE_DESCRIPTIONS: Record<FaceShape, string> = {
  oval: "Balanced length-to-width proportions with a gently tapered jaw and softly rounded chin.",
  round: "Compact length-to-width ratio with full cheeks and a soft, rounded jawline.",
  square: "Strong, angular jaw with a wide bigonial line and a broad, flat chin.",
  diamond: "Prominent cheekbones with a narrower forehead and a defined, tapered chin.",
  heart: "Wider forehead and temples that taper down to a narrow, pointed chin.",
  oblong: "Noticeably longer face than width, with a straight, elongated jawline.",
};

interface ShapeProfile {
  /** Gaussian centers and tolerances for each normalized geometric feature. */
  lwr: [number, number];
  fcr: [number, number];
  cjr: [number, number];
  jawAngle: [number, number];
  chinAngle: [number, number];
}

/**
 * Prototype profiles calibrated against MediaPipe's canonical 468-vertex face model
 * (oval baseline: FCR 0.925, CJR 1.290, LWR 1.152, jawAngle 132.2°, chinAngle 123.7°)
 * and the Martin–Saller morphological facial index classes.
 *
 * LWR = dist(10,152) / dist(234,454): round ~1.10, oval ~1.16, oblong ~1.27.
 * FCR = dist(21,251) / dist(234,454): >1.00 heart, <0.90 diamond.
 * CJR = dist(234,454) / dist(172,397): >1.30 tapered, <1.16 square.
 * jawAngle = mandibular angle ∠234–172–152 averaged: <124° square, >136° round.
 * chinAngle = ∠172–152–397: <112° pointed, >133° flat/square.
 * Tolerances are ~1.5 prototype distance units for the Gaussian membership kernel.
 */
const PROFILES: Record<FaceShape, ShapeProfile> = {
  oval: {
    lwr: [1.16, 0.045],
    fcr: [0.96, 0.035],
    cjr: [1.27, 0.045],
    jawAngle: [132, 6],
    chinAngle: [124, 8],
  },
  round: {
    lwr: [1.09, 0.045],
    fcr: [0.96, 0.035],
    cjr: [1.19, 0.045],
    jawAngle: [139, 6],
    chinAngle: [132, 8],
  },
  square: {
    lwr: [1.12, 0.045],
    fcr: [0.96, 0.035],
    cjr: [1.14, 0.045],
    jawAngle: [123, 7],
    chinAngle: [135, 8],
  },
  diamond: {
    lwr: [1.21, 0.05],
    fcr: [0.87, 0.035],
    cjr: [1.34, 0.05],
    jawAngle: [132, 7],
    chinAngle: [108, 9],
  },
  heart: {
    lwr: [1.16, 0.05],
    fcr: [1.02, 0.035],
    cjr: [1.36, 0.05],
    jawAngle: [133, 7],
    chinAngle: [106, 9],
  },
  oblong: {
    lwr: [1.28, 0.05],
    fcr: [0.95, 0.035],
    cjr: [1.25, 0.045],
    jawAngle: [131, 7],
    chinAngle: [125, 8],
  },
};

/** Feature weights sum to 1; length and jaw taper dominate visual perception. */
const WEIGHTS = {
  lwr: 0.3,
  fcr: 0.2,
  cjr: 0.25,
  jawAngle: 0.12,
  chinAngle: 0.13,
} as const;

const RAD_TO_DEG = 180 / Math.PI;

function dist(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleAt(vertex: Landmark, a: Landmark, b: Landmark): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v2x = b.x - vertex.x;
  const v2y = b.y - vertex.y;
  const denom = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (denom < 1e-9) return 180;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / denom));
  return Math.acos(cos) * RAD_TO_DEG;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Forehead width between the two frontotemporale points (LM 21 ↔ 251). */
function measureForeheadWidth(landmarks: Landmark[]): number {
  const a = landmarks[LM.FOREHEAD_LEFT];
  const b = landmarks[LM.FOREHEAD_RIGHT];
  if (a && b && dist(a, b) > 1e-4) return dist(a, b);
  // Fallback: horizontal cross-section at mid-forehead for trimmed landmark arrays.
  const top = landmarks[LM.FOREHEAD_TOP];
  const glabella = landmarks[LM.GLABELLA];
  const bandY = top.y + 0.55 * (glabella.y - top.y);
  const tolerance = Math.max(0.018, Math.abs(glabella.y - top.y) * 0.35);
  let minX = Infinity;
  let maxX = -Infinity;
  let count = 0;
  for (const p of landmarks) {
    if (Math.abs(p.y - bandY) <= tolerance) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      count++;
    }
  }
  return count >= 8 && maxX - minX > 1e-4 ? maxX - minX : 0.95;
}

/**
 * Compute scale-invariant facial proportions from 468 normalized landmarks.
 * All ratios are dimensionless, so camera zoom and image resolution cancel out.
 */
export function computeRatios(landmarks: Landmark[]): FacialRatios {
  const foreheadWidth = measureForeheadWidth(landmarks);
  const cheekboneWidth = dist(landmarks[LM.CHEEK_LEFT], landmarks[LM.CHEEK_RIGHT]);
  const jawlineWidth = dist(landmarks[LM.JAW_LEFT], landmarks[LM.JAW_RIGHT]);
  const faceLength = dist(landmarks[LM.FOREHEAD_TOP], landmarks[LM.CHIN]);

  const safeCheek = Math.max(cheekboneWidth, 1e-5);
  const safeJaw = Math.max(jawlineWidth, 1e-5);

  // Mandibular angle averaged across left and right gonions.
  const jawLeft = angleAt(
    landmarks[LM.JAW_LEFT],
    landmarks[LM.CHEEK_LEFT],
    landmarks[LM.CHIN],
  );
  const jawRight = angleAt(
    landmarks[LM.JAW_RIGHT],
    landmarks[LM.CHEEK_RIGHT],
    landmarks[LM.CHIN],
  );
  const jawAngleDeg = (jawLeft + jawRight) / 2;
  const chinSharpnessDeg = angleAt(
    landmarks[LM.CHIN],
    landmarks[LM.JAW_LEFT],
    landmarks[LM.JAW_RIGHT],
  );

  return {
    foreheadToCheek: foreheadWidth / safeCheek,
    cheekToJaw: cheekboneWidth / safeJaw,
    lengthToWidth: faceLength / safeCheek,
    jawAngleDeg,
    chinSharpnessDeg,
    measurements: { foreheadWidth, cheekboneWidth, jawlineWidth, faceLength },
  };
}

function gaussian(value: number, center: number, tolerance: number): number {
  // Effective σ = tolerance * 1.35 so a one-tolerance deviation yields ~0.76 fit.
  const sigma = tolerance * 1.35;
  const z = (value - center) / sigma;
  return Math.exp(-0.5 * z * z);
}

export function scoreShapes(ratios: FacialRatios): ShapeMembership[] {
  const memberships: ShapeMembership[] = ALL_SHAPES.map((shape) => {
    const p = PROFILES[shape];
    const fit =
      WEIGHTS.lwr * gaussian(ratios.lengthToWidth, p.lwr[0], p.lwr[1]) +
      WEIGHTS.fcr * gaussian(ratios.foreheadToCheek, p.fcr[0], p.fcr[1]) +
      WEIGHTS.cjr * gaussian(ratios.cheekToJaw, p.cjr[0], p.cjr[1]) +
      WEIGHTS.jawAngle * gaussian(ratios.jawAngleDeg, p.jawAngle[0], p.jawAngle[1]) +
      WEIGHTS.chinAngle * gaussian(ratios.chinSharpnessDeg, p.chinAngle[0], p.chinAngle[1]);
    return { shape, fit };
  });
  return memberships.sort((a, b) => b.fit - a.fit);
}

/**
 * Competitive confidence using cubed Gaussian fits to sharpen close prototypes.
 * A distinctive geometry yields ~88–96%; a borderline blend yields ~60–75%.
 */
export function shapeConfidence(memberships: ShapeMembership[]): number {
  const [top, second, ...rest] = memberships;
  if (!top) return 0;
  const cube = (m: ShapeMembership) => m.fit ** 3;
  const rivalMass =
    0.25 * cube(second ?? { shape: "oval", fit: 0 }) +
    0.06 * rest.reduce((sum, m) => sum + cube(m), 0);
  const raw = (cube(top) / Math.max(cube(top) + rivalMass, 1e-9)) * 100;
  return Math.round(clamp(raw, 55, 98));
}

export function buildHighlights(ratios: FacialRatios, shape: FaceShape): string[] {
  const out: string[] = [];
  const r = ratios.lengthToWidth;
  if (r < 1.08) out.push("Compact length-to-width ratio");
  else if (r > 1.24) out.push("Elongated length-to-width ratio");
  else out.push("Balanced length-to-width ratio");

  const fcr = ratios.foreheadToCheek;
  if (fcr > 1.0) out.push("Forehead wider than cheekbones");
  else if (fcr < 0.9) out.push("Forehead narrower than cheekbones");
  else out.push("Forehead and cheekbones in proportion");

  const cjr = ratios.cheekToJaw;
  if (cjr > 1.3) out.push("Noticeable cheek-to-jaw taper");
  else if (cjr < 1.16) out.push("Wide, strong jawline");
  else out.push("Gently tapered jawline");

  if (ratios.chinSharpnessDeg < 112) out.push("Pointed chin angle");
  else if (ratios.chinSharpnessDeg > 133) out.push("Broad, flat chin");
  else out.push("Softly rounded chin");

  if (shape === "square" || ratios.jawAngleDeg < 124) {
    out.push(`Defined mandibular angle (${Math.round(ratios.jawAngleDeg)}°)`);
  }
  return out;
}

export function buildSummary(ratios: FacialRatios, shape: FaceShape): string {
  const base = SHAPE_DESCRIPTIONS[shape];
  const detail = `L:W ${ratios.lengthToWidth.toFixed(2)}, cheek-to-jaw ${ratios.cheekToJaw.toFixed(2)}.`;
  return `${base} Measured ${detail}`;
}

export function buildMeasurementLines(
  landmarks: Landmark[],
  ratios: FacialRatios,
): MeasurementLine[] {
  return [
    {
      id: "forehead",
      label: "Forehead",
      value: `${ratios.foreheadToCheek.toFixed(2)}× cheek`,
      from: landmarks[LM.FOREHEAD_LEFT],
      to: landmarks[LM.FOREHEAD_RIGHT],
    },
    {
      id: "cheekbone",
      label: "Cheekbones",
      value: `${ratios.lengthToWidth.toFixed(2)}× L:W`,
      from: landmarks[LM.CHEEK_LEFT],
      to: landmarks[LM.CHEEK_RIGHT],
    },
    {
      id: "jawline",
      label: "Jawline",
      value: `${ratios.cheekToJaw.toFixed(2)}× taper`,
      from: landmarks[LM.JAW_LEFT],
      to: landmarks[LM.JAW_RIGHT],
    },
    {
      id: "length",
      label: "Face length",
      value: `${ratios.lengthToWidth.toFixed(2)} ratio`,
      from: landmarks[LM.FOREHEAD_TOP],
      to: landmarks[LM.CHIN],
    },
  ];
}

/** Reference analysis for manual shape exploration before a photo is scanned. */
export function createReferenceAnalysis(shape: FaceShape): FaceAnalysis {
  const p = PROFILES[shape];
  const ratios: FacialRatios = {
    foreheadToCheek: p.fcr[0],
    cheekToJaw: p.cjr[0],
    lengthToWidth: p.lwr[0],
    jawAngleDeg: p.jawAngle[0],
    chinSharpnessDeg: p.chinAngle[0],
    measurements: {
      foreheadWidth: p.fcr[0],
      cheekboneWidth: 1,
      jawlineWidth: 1 / p.cjr[0],
      faceLength: p.lwr[0],
    },
  };
  return {
    shape,
    confidence: 100,
    ratios,
    memberships: ALL_SHAPES.map((s) => ({ shape: s, fit: s === shape ? 1 : 0 })),
    summary: buildSummary(ratios, shape),
    highlights: buildHighlights(ratios, shape),
    lines: [],
    contour: [],
    landmarks: [],
    box: { x: 0, y: 0, width: 1, height: 1 },
    lighting: { meanLuma: 128, contrastStdDev: 40, adequate: true },
    timestamp: Date.now(),
    manualOverride: true,
  };
}

/** Combine landmark geometry with a classification result into a full analysis. */
export function assembleAnalysis(
  landmarks: Landmark[],
  options: {
    imageDataUrl?: string;
    lighting?: FaceAnalysis["lighting"];
    manualShape?: FaceShape;
  } = {},
): FaceAnalysis {
  const ratios = computeRatios(landmarks);
  const memberships = scoreShapes(ratios);
  const top = memberships[0];
  const second = memberships[1];
  const confidence = shapeConfidence(memberships);
  const shape = options.manualShape ?? top.shape;

  const xs = landmarks.map((p) => p.x);
  const ys = landmarks.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  // Only report a secondary blend when it is reasonably close to the winner.
  const secondary =
    second && second.fit >= top.fit * 0.82 && second.shape !== shape
      ? {
          shape: second.shape,
          confidence: Math.round(
            clamp((second.fit / Math.max(top.fit, 1e-6)) * confidence, 20, confidence - 6),
          ),
        }
      : undefined;

  return {
    shape,
    confidence: options.manualShape ? 100 : confidence,
    secondary: options.manualShape ? undefined : secondary,
    ratios,
    memberships,
    summary: buildSummary(ratios, shape),
    highlights: buildHighlights(ratios, shape),
    lines: buildMeasurementLines(landmarks, ratios),
    contour: FACE_CONTOUR.map((i) => landmarks[i]),
    landmarks,
    box: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    lighting: options.lighting ?? { meanLuma: 128, contrastStdDev: 40, adequate: true },
    timestamp: Date.now(),
    imageDataUrl: options.imageDataUrl,
    manualOverride: Boolean(options.manualShape),
  };
}
