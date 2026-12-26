export type FaceShape =
  | "oval"
  | "round"
  | "square"
  | "diamond"
  | "heart"
  | "oblong";

export type HairType = "straight" | "wavy" | "curly" | "coily";
export type HairDensity = "thin" | "medium" | "thick";
export type Hairline = "receding" | "high" | "low" | "balanced";
export type MaintenanceLevel = "low" | "medium" | "high";
export type HairLength = "short" | "medium" | "long";
export type StyleCategory =
  | "crop"
  | "fade"
  | "part"
  | "bangs"
  | "bob"
  | "layers"
  | "updo"
  | "textured"
  | "long";
export type Theme = "light" | "dark";

export interface Landmark {
  x: number; // normalized [0,1] relative to image width
  y: number; // normalized [0,1] relative to image height
  z?: number;
}

export interface FacialRatios {
  /** foreheadWidth / cheekboneWidth */
  foreheadToCheek: number;
  /** cheekboneWidth / jawlineWidth */
  cheekToJaw: number;
  /** faceLength / faceWidth (cheekbone width) */
  lengthToWidth: number;
  /** Interior mandibular angle at the gonion in degrees (smaller = squarer jaw) */
  jawAngleDeg: number;
  /** Interior angle at the chin in degrees (smaller = pointier chin) */
  chinSharpnessDeg: number;
  /** Raw pixel-normalized measurements, for display */
  measurements: {
    foreheadWidth: number;
    cheekboneWidth: number;
    jawlineWidth: number;
    faceLength: number;
  };
}

export interface ShapeMembership {
  shape: FaceShape;
  /** Calibrated 0..1 geometric fit */
  fit: number;
}

export interface MeasurementLine {
  id: "forehead" | "cheekbone" | "jawline" | "length";
  label: string;
  value: string;
  from: Landmark;
  to: Landmark;
}

export interface FaceAnalysis {
  shape: FaceShape;
  confidence: number; // percentage 55..98
  secondary?: { shape: FaceShape; confidence: number };
  ratios: FacialRatios;
  /** All six shape fits, sorted descending */
  memberships: ShapeMembership[];
  summary: string;
  highlights: string[];
  lines: MeasurementLine[];
  contour: Landmark[];
  landmarks: Landmark[];
  /** Bounding box in normalized coordinates */
  box: { x: number; y: number; width: number; height: number };
  lighting: { meanLuma: number; contrastStdDev: number; adequate: boolean };
  timestamp: number;
  /** Source image as a compact JPEG data URL (stored locally only) */
  imageDataUrl?: string;
  /** True when the user manually chose a different face shape */
  manualOverride?: boolean;
}

export interface CaptureGuidance {
  status: "ok" | "adjust" | "error";
  message: string;
  code:
    | "ready"
    | "no-face"
    | "multiple-faces"
    | "off-center"
    | "too-close"
    | "too-far"
    | "tilted"
    | "turned"
    | "low-light"
    | "permission-denied";
}

export interface HairProfile {
  hairType: HairType;
  density: HairDensity;
  hairline: Hairline;
  beardPairing: boolean;
  maintenance: MaintenanceLevel;
}

export interface BarberInstructions {
  guardNumbers: string;
  fadeOrTaper: string;
  topLength: string;
  layering: string;
  stylingScript: string;
}

export interface Hairstyle {
  id: string;
  name: string;
  category: StyleCategory;
  lengths: HairLength[];
  /** Weight per face shape, 0..1 */
  faceShapeWeights: Record<FaceShape, number>;
  /** Weight per hair type, 0..1 */
  hairTypeWeights: Record<HairType, number>;
  /** Weight per density, 0..1 */
  densityWeights: Record<HairDensity, number>;
  /** Weight per maintenance level, 0..1 */
  maintenanceWeights: Record<MaintenanceLevel, number>;
  /** Weight per hairline preference, 0..1 */
  hairlineWeights: Record<Hairline, number>;
  /** Bonus when beard pairing is enabled */
  beardFriendly: boolean;
  stylingMinutes: number;
  products: string[];
  whyItWorks: Partial<Record<FaceShape, string>>;
  geometryNote: string;
  avoidStyles: { name: string; reason: string }[];
  barber: BarberInstructions;
  /** Short descriptor used by the optional try-on reference card */
  visualPrompt: string;
}

export interface ScoredStyle {
  style: Hairstyle;
  matchScore: number;
  breakdown: {
    faceShape: number;
    hairType: number;
    density: number;
    maintenance: number;
    hairline: number;
    beard: number;
  };
  whyItWorks: string;
}

export interface HistoryEntry {
  id: string;
  analysis: FaceAnalysis;
  profile: HairProfile;
  /** Captured/uploaded thumbnail (on-device JPEG data URL) shown in the history list. */
  previewDataUrl?: string;
}
