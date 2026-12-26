import { describe, expect, it } from "vitest";
import { createReferenceAnalysis } from "@/lib/vision/geometry";
import type { HairProfile } from "@/types";
import {
  EMPTY_FILTERS,
  STYLES,
  filterRecommendations,
  getStylesToAvoid,
  recommendStyles,
} from "../engine";

const PROFILE: HairProfile = {
  hairType: "wavy",
  density: "medium",
  hairline: "balanced",
  beardPairing: false,
  maintenance: "medium",
};

describe("hairstyle dataset", () => {
  it("contains at least 15 complete, unique styles", () => {
    expect(STYLES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length);
    for (const s of STYLES) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.lengths.length).toBeGreaterThan(0);
      expect(s.products.length).toBeGreaterThan(0);
      expect(s.avoidStyles.length).toBeGreaterThan(0);
      expect(s.barber.guardNumbers.length).toBeGreaterThan(2);
      expect(s.barber.stylingScript.length).toBeGreaterThan(20);
      for (const weightMap of [
        s.faceShapeWeights,
        s.hairTypeWeights,
        s.densityWeights,
        s.maintenanceWeights,
        s.hairlineWeights,
      ]) {
        for (const v of Object.values(weightMap)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe("recommendation engine", () => {
  it("ranks styles anisotropically by face shape and hair profile", () => {
    const oval = recommendStyles(createReferenceAnalysis("oval"), PROFILE);
    expect(oval).toHaveLength(STYLES.length);
    expect(oval[0].matchScore).toBeGreaterThanOrEqual(oval[1].matchScore);
    expect([
      "classic-side-part",
      "layered-bob",
      "curtain-bangs-layers",
      "face-framing-layers",
      "long-layered-waves",
    ]).toContain(oval[0].style.id);
    expect(oval[0].matchScore).toBeGreaterThan(80);
  });

  it("promotes fringe styles and demotes sleek pull-backs for Heart faces", () => {
    const heart = recommendStyles(createReferenceAnalysis("heart"), {
      ...PROFILE,
      hairType: "straight",
      hairline: "high",
    });
    const index = (id: string) => heart.findIndex((s) => s.style.id === id);
    expect(index("french-crop-fringe")).toBeLessThan(index("high-pony-face-framing"));
    expect(index("side-swept-pixie")).toBeLessThan(index("blunt-side-sweep-bob"));
  });

  it("promotes vertical-lift cuts for Round faces and avoids blunt bobs", () => {
    const round = recommendStyles(createReferenceAnalysis("round"), PROFILE);
    const index = (id: string) => round.findIndex((s) => s.style.id === id);
    expect(index("crown-volume-pompadour")).toBeLessThan(index("blunt-side-sweep-bob"));
    expect(index("skin-fade-brush-back")).toBeLessThan(index("sleek-center-part-lob"));
  });

  it("penalises fringe-heavy cuts when the hairline is receding", () => {
    const base = createReferenceAnalysis("oblong");
    const balanced = recommendStyles(base, { ...PROFILE, hairline: "balanced" })
      .find((s) => s.style.id === "curtain-bangs-layers")!.matchScore;
    const receding = recommendStyles(base, { ...PROFILE, hairline: "receding" })
      .find((s) => s.style.id === "curtain-bangs-layers")!.matchScore;
    expect(receding).toBeLessThan(balanced);
  });

  it("boosts beard-friendly styles when beard pairing is enabled", () => {
    const base = createReferenceAnalysis("square");
    const clean = recommendStyles(base, { ...PROFILE, beardPairing: false })
      .find((s) => s.style.id === "textured-crop")!;
    const beard = recommendStyles(base, { ...PROFILE, beardPairing: true })
      .find((s) => s.style.id === "textured-crop")!;
    expect(beard.matchScore).toBeGreaterThan(clean.matchScore);
  });

  it("filters by length, maintenance, category and free-text query", () => {
    const all = recommendStyles(createReferenceAnalysis("oval"), PROFILE);
    const shortOnly = filterRecommendations(all, { ...EMPTY_FILTERS, length: "short" });
    expect(shortOnly.length).toBeGreaterThan(0);
    expect(shortOnly.every((s) => s.style.lengths.includes("short"))).toBe(true);

    const lowOnly = filterRecommendations(all, { ...EMPTY_FILTERS, maintenance: "low" });
    expect(lowOnly.every((s) => s.style.maintenanceWeights.low >= 0.75)).toBe(true);

    const bobs = filterRecommendations(all, { ...EMPTY_FILTERS, category: "bob" });
    expect(bobs.every((s) => s.style.category === "bob")).toBe(true);

    const clay = filterRecommendations(all, { ...EMPTY_FILTERS, query: "matte clay" });
    expect(clay.length).toBeGreaterThan(0);
    expect(clay.every((s) => s.style.products.join(" ").toLowerCase().includes("matte clay"))).toBe(true);

    expect(filterRecommendations(all, { ...EMPTY_FILTERS, query: "zzzz-no-match" })).toHaveLength(0);
  });

  it("provides geometry-backed styles-to-avoid per face shape", () => {
    const heartAvoid = getStylesToAvoid("heart");
    expect(heartAvoid.length).toBeGreaterThanOrEqual(3);
    expect(heartAvoid.some((a) => a.reason.includes("FCR"))).toBe(true);
    const withStyle = getStylesToAvoid("heart", STYLES[0]);
    expect(withStyle.length).toBeGreaterThanOrEqual(heartAvoid.length);
    expect(new Set(withStyle.map((a) => a.name)).size).toBe(withStyle.length);
  });
});
