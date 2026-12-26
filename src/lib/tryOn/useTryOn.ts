"use client";

import { useEffect, useState } from "react";
import type { FaceAnalysis, Hairstyle } from "@/types";
import { getTryOnService, type TryOnResult } from "@/lib/tryOn/tryOnService";

/** React hook around the Phase 2 tryOnService adapter contract. */
export function useTryOn(style: Hairstyle | null, analysis: FaceAnalysis | null) {
  const [result, setResult] = useState<TryOnResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!style) {
      setResult(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getTryOnService()
      .preview({ style, analysis, faceImageDataUrl: analysis?.imageDataUrl })
      .then((res) => {
        if (!cancelled) setResult(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [style, analysis]);

  return { result, loading, service: getTryOnService() };
}
