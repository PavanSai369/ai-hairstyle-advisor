import { describe, expect, it } from "vitest";
import canonicalFace from "./canonicalFace.json";
import {
  LM,
  ALL_SHAPES,
  assembleAnalysis,
  computeRatios,
  createReferenceAnalysis,
  scoreShapes,
  shapeConfidence,
} from "../geometry";
import type { FaceShape, Landmark } from "@/types";

interface TargetProfile {
  lwr: number;
  fcr: number;
  cjr: number;
  jawAngle: number;
  chinAngle: number;
}

const PROTOTYPES: Record<FaceShape, TargetProfile> = {
  oval: { lwr: 1.16, fcr: 0.96, cjr: 1.27, jawAngle: 132, chinAngle: 124 },
  round: { lwr: 1.09, fcr: 0.96, cjr: 1.19, jawAngle: 139, chinAngle: 132 },
  square: { lwr: 1.12, fcr: 0.96, cjr: 1.14, jawAngle: 123, chinAngle: 135 },
  diamond: { lwr: 1.21, fcr: 0.87, cjr: 1.34, jawAngle: 132, chinAngle: 108 },
  heart: { lwr: 1.16, fcr: 1.02, cjr: 1.36, jawAngle: 133, chinAngle: 106 },
  oblong: { lwr: 1.28, fcr: 0.95, cjr: 1.25, jawAngle: 131, chinAngle: 125 },
};

const RAD = Math.PI / 180;

/** Parametric 468-point face that realizes an exact target set of ratios and angles. */
function syntheticFace(p: TargetProfile): Landmark[] {
  const cx = 0.5;
  const cheekHalf = 0.2;
  const cheekWidth = cheekHalf * 2;
  const faceLength = p.lwr * cheekWidth;
  const topY = 0.5 - faceLength / 2;
  const chinY = 0.5 + faceLength / 2;
  const foreheadHalf = p.fcr * cheekHalf;
  const jawHalf = cheekHalf / p.cjr;

  // Solve chin vertical rise from ∠172–152–397 = chinAngle: tan(θ/2) = jawHalf / h.
  const h = jawHalf / Math.tan((p.chinAngle / 2) * RAD);
  const jawY = chinY - h;
  // Interior gonion angle = 180° − α − β, where β = atan2(h, jawHalf).
  const beta = Math.atan2(h, jawHalf) / RAD;
  const alpha = 180 - p.jawAngle - beta;
  const cheekY = jawY - (cheekHalf - jawHalf) * Math.tan(alpha * RAD);

  // Fill all 468 indices on a neutral oval first, then pin measured landmarks.
  const points: Landmark[] = Array.from({ length: 468 }, (_, i) => {
    const a = (i / 468) * 2 * Math.PI;
    return { x: cx + 0.18 * Math.cos(a), y: 0.5 + 0.22 * Math.sin(a) };
  });
  points[LM.FOREHEAD_TOP] = { x: cx, y: topY };
  points[LM.CHIN] = { x: cx, y: chinY };
  points[LM.NASION] = { x: cx, y: topY + 0.3 * faceLength };
  points[LM.GLABELLA] = { x: cx, y: topY + 0.22 * faceLength };
  points[LM.FOREHEAD_LEFT] = { x: cx - foreheadHalf, y: topY + 0.2 * faceLength };
  points[LM.FOREHEAD_RIGHT] = { x: cx + foreheadHalf, y: topY + 0.2 * faceLength };
  points[LM.CHEEK_LEFT] = { x: cx - cheekHalf, y: cheekY };
  points[LM.CHEEK_RIGHT] = { x: cx + cheekHalf, y: cheekY };
  points[LM.JAW_LEFT] = { x: cx - jawHalf, y: jawY };
  points[LM.JAW_RIGHT] = { x: cx + jawHalf, y: jawY };
  return points;
}

describe("facial geometry", () => {
  it("matches MediaPipe's canonical average face as Oval", () => {
    const ratios = computeRatios(canonicalFace as Landmark[]);
    expect(ratios.foreheadToCheek).toBeCloseTo(0.925, 2);
    expect(ratios.cheekToJaw).toBeCloseTo(1.29, 2);
    expect(ratios.lengthToWidth).toBeCloseTo(1.152, 2);
    expect(ratios.jawAngleDeg).toBeCloseTo(132.2, 0);
    expect(ratios.chinSharpnessDeg).toBeCloseTo(123.7, 0);

    const analysis = assembleAnalysis(canonicalFace as Landmark[]);
    expect(analysis.shape).toBe("oval");
    expect(analysis.confidence).toBeGreaterThanOrEqual(75);
    expect(analysis.lines).toHaveLength(4);
    expect(analysis.contour).toHaveLength(37);
  });

  it.each(ALL_SHAPES)("classifies a calibrated %s prototype correctly", (shape) => {
    const analysis = assembleAnalysis(syntheticFace(PROTOTYPES[shape]));
    expect(analysis.shape).toBe(shape);
    expect(analysis.confidence).toBeGreaterThanOrEqual(74);
    expect(analysis.confidence).toBeLessThanOrEqual(98);
    expect(analysis.summary).toContain("L:W");
  });

  it("is scale-invariant (zoom and image resolution cancel out)", () => {
    const original = syntheticFace(PROTOTYPES.heart);
    const zoomed = original.map((p) => ({
      x: 0.5 + (p.x - 0.5) * 0.37,
      y: 0.5 + (p.y - 0.5) * 0.37,
    }));
    const a = computeRatios(original);
    const b = computeRatios(zoomed);
    expect(b.lengthToWidth).toBeCloseTo(a.lengthToWidth, 6);
    expect(b.foreheadToCheek).toBeCloseTo(a.foreheadToCheek, 6);
    expect(b.cheekToJaw).toBeCloseTo(a.cheekToJaw, 6);
    expect(b.jawAngleDeg).toBeCloseTo(a.jawAngleDeg, 4);
    expect(b.chinSharpnessDeg).toBeCloseTo(a.chinSharpnessDeg, 4);
  });

  it("reports a secondary blend for borderline geometry", () => {
    const blended: TargetProfile = {
      lwr: (PROTOTYPES.oval.lwr + PROTOTYPES.round.lwr) / 2,
      fcr: (PROTOTYPES.oval.fcr + PROTOTYPES.round.fcr) / 2,
      cjr: (PROTOTYPES.oval.cjr + PROTOTYPES.round.cjr) / 2,
      jawAngle: (PROTOTYPES.oval.jawAngle + PROTOTYPES.round.jawAngle) / 2,
      chinAngle: (PROTOTYPES.oval.chinAngle + PROTOTYPES.round.chinAngle) / 2,
    };
    const analysis = assembleAnalysis(syntheticFace(blended));
    expect(analysis.secondary).toBeDefined();
    expect(["oval", "round"]).toContain(analysis.shape);
    expect(["oval", "round"]).toContain(analysis.secondary!.shape);
    expect(analysis.confidence).toBeLessThan(82);
  });

  it("keeps confidence bounded even for out-of-distribution geometry", () => {
    const weird = syntheticFace({ lwr: 1.6, fcr: 0.7, cjr: 1.6, jawAngle: 170, chinAngle: 70 });
    const memberships = scoreShapes(computeRatios(weird));
    expect(shapeConfidence(memberships)).toBeGreaterThanOrEqual(55);
    expect(shapeConfidence(memberships)).toBeLessThanOrEqual(98);
    expect(memberships[0].fit).toBeGreaterThanOrEqual(memberships[1].fit);
  });

  it("supports manual override without altering measured ratios", () => {
    const landmarks = syntheticFace(PROTOTYPES.square);
    const auto = assembleAnalysis(landmarks);
    const manual = assembleAnalysis(landmarks, { manualShape: "heart" });
    expect(auto.shape).toBe("square");
    expect(manual.shape).toBe("heart");
    expect(manual.confidence).toBe(100);
    expect(manual.manualOverride).toBe(true);
    expect(manual.ratios).toEqual(auto.ratios);
    expect(createReferenceAnalysis("diamond").ratios.foreheadToCheek).toBeCloseTo(0.87, 2);
  });
});
