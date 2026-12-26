import { FaceLandmarker, FilesetResolver, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { CaptureGuidance, FaceShape, Landmark } from "@/types";
import { LM, assembleAnalysis } from "./geometry";

const WASM_DIR = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/face_landmarker.task";

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

/**
 * Loads MediaPipe Face Landmarker entirely from locally hosted static assets.
 * No frame, image, or landmark data is ever transmitted to a server.
 * GPU delegate is attempted first with an automatic CPU fallback for older devices.
 */
export function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_DIR);
      const options = (delegate: "GPU" | "CPU") => ({
        baseOptions: { modelAssetPath: MODEL_PATH, delegate },
        runningMode: "VIDEO" as const,
        numFaces: 2, // 2 lets us detect and warn about a second face
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
      try {
        return await FaceLandmarker.createFromOptions(vision, options("GPU"));
      } catch {
        return await FaceLandmarker.createFromOptions(vision, options("CPU"));
      }
    })().catch((err) => {
      landmarkerPromise = null;
      throw err;
    });
  }
  return landmarkerPromise;
}

export interface DetectionOutcome {
  landmarks: Landmark[] | null;
  faceCount: number;
  latencyMs: number;
}

type DetectionSource = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement;

/** Runs 468-point landmark extraction on-device and selects the largest face. */
export async function detectFace(
  source: DetectionSource,
  timestampMs = performance.now(),
): Promise<DetectionOutcome> {
  const start = performance.now();
  const landmarker = await getFaceLandmarker();
  const result = landmarker.detectForVideo(source, timestampMs);
  const faces = result.faceLandmarks ?? [];
  if (faces.length === 0) {
    return { landmarks: null, faceCount: 0, latencyMs: performance.now() - start };
  }
  // Pick the closest/largest face by bounding-box area when more than one is present.
  const largest = faces.reduce((best, current) => bboxArea(current) > bboxArea(best) ? current : best);
  return {
    landmarks: largest.map((p: NormalizedLandmark) => ({ x: p.x, y: p.y, z: p.z })),
    faceCount: faces.length,
    latencyMs: performance.now() - start,
  };
}

function bboxArea(points: NormalizedLandmark[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return Math.max(0, maxX - minX) * Math.max(0, maxY - minY);
}

export interface LightingStats {
  meanLuma: number;
  contrastStdDev: number;
  adequate: boolean;
}

/**
 * Estimates illumination from a small central crop by converting RGB to perceptual
 * luminance. Low mean or flat variance indicates darkness or blown-out flat light.
 */
export function assessLighting(
  source: DetectionSource,
  region?: { x: number; y: number; width: number; height: number },
): LightingStats {
  const canvas = document.createElement("canvas");
  const size = 64;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { meanLuma: 128, contrastStdDev: 40, adequate: true };

  const naturalW =
    source instanceof HTMLImageElement
      ? source.naturalWidth
      : source instanceof HTMLVideoElement
        ? source.videoWidth
        : source.width;
  const naturalH =
    source instanceof HTMLImageElement
      ? source.naturalHeight
      : source instanceof HTMLVideoElement
        ? source.videoHeight
        : source.height;
  if (!naturalW || !naturalH) return { meanLuma: 128, contrastStdDev: 40, adequate: true };

  const sx = region ? Math.max(0, region.x * naturalW) : naturalW * 0.25;
  const sy = region ? Math.max(0, region.y * naturalH) : naturalH * 0.2;
  const sw = region ? Math.max(1, region.width * naturalW) : naturalW * 0.5;
  const sh = region ? Math.max(1, region.height * naturalH) : naturalH * 0.5;

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  const luma = new Float32Array(size * size);
  let sum = 0;
  for (let i = 0; i < luma.length; i++) {
    const o = i * 4;
    const v = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2];
    luma[i] = v;
    sum += v;
  }
  const mean = sum / luma.length;
  let variance = 0;
  for (const v of luma) variance += (v - mean) ** 2;
  const stdDev = Math.sqrt(variance / luma.length);
  return {
    meanLuma: Math.round(mean),
    contrastStdDev: Math.round(stdDev),
    adequate: mean >= 55 && mean <= 235 && stdDev >= 16,
  };
}

/** Real-time capture guidance derived from face position, scale, pose, lighting, and count. */
export function evaluateCaptureGuidance(params: {
  faceCount: number;
  landmarks: Landmark[] | null;
  lighting?: LightingStats;
  permissionDenied?: boolean;
}): CaptureGuidance {
  if (params.permissionDenied) {
    return {
      status: "error",
      code: "permission-denied",
      message: "Camera access blocked. Allow camera permission or upload a photo instead.",
    };
  }
  if (params.faceCount === 0 || !params.landmarks) {
    return {
      status: "adjust",
      code: "no-face",
      message: "No face detected — center your face inside the oval.",
    };
  }
  if (params.faceCount > 1) {
    return {
      status: "adjust",
      code: "multiple-faces",
      message: "Multiple faces detected — ask others to step out of frame.",
    };
  }
  const l = params.landmarks;
  const xs = l.map((p) => p.x);
  const ys = l.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const height = Math.max(...ys) - Math.min(...ys);

  if (Math.abs(cx - 0.5) > 0.13 || Math.abs(cy - 0.5) > 0.16) {
    return {
      status: "adjust",
      code: "off-center",
      message: "Center your face inside the oval.",
    };
  }
  if (height < 0.34) {
    return { status: "adjust", code: "too-far", message: "Move a little closer to the camera." };
  }
  if (height > 0.84) {
    return { status: "adjust", code: "too-close", message: "Move back slightly — your face is too close." };
  }
  // Eye-line roll: leaning head makes width ratios asymmetric.
  const eyeAngle = Math.abs(
    Math.atan2(l[LM.EYE_OUTER_RIGHT].y - l[LM.EYE_OUTER_LEFT].y,
      l[LM.EYE_OUTER_RIGHT].x - l[LM.EYE_OUTER_LEFT].x) * (180 / Math.PI),
  );
  if (eyeAngle > 8) {
    return { status: "adjust", code: "tilted", message: "Keep your head level — look straight ahead." };
  }
  // Yaw proxy: nose tip should sit near the midpoint between the inner eye corners.
  const eyeMid = (l[LM.EYE_INNER_LEFT].x + l[LM.EYE_INNER_RIGHT].x) / 2;
  const iod = Math.abs(l[LM.EYE_INNER_RIGHT].x - l[LM.EYE_INNER_LEFT].x);
  if (iod > 1e-4 && Math.abs(l[LM.NOSE_TIP].x - eyeMid) / iod > 0.28) {
    return { status: "adjust", code: "turned", message: "Look straight ahead for accurate ratios." };
  }
  if (params.lighting && !params.lighting.adequate) {
    return {
      status: "adjust",
      code: "low-light",
      message: params.lighting.meanLuma < 55
        ? "Better lighting needed — face a window or turn on a front light."
        : "Lighting is too harsh or flat — soften the light on your face.",
    };
  }
  return { status: "ok", code: "ready", message: "Great alignment — hold still and capture." };
}

/** Analyze a single still frame (camera snapshot or uploaded photo). */
export async function analyzeStillFrame(
  source: DetectionSource,
  imageDataUrl?: string,
  manualShape?: FaceShape,
) {
  const { landmarks, faceCount, latencyMs } = await detectFace(source);
  if (!landmarks) {
    return { analysis: null, faceCount, latencyMs };
  }
  const lighting = assessLighting(source);
  const analysis = assembleAnalysis(landmarks, { imageDataUrl, lighting, manualShape: manualShape });
  return { analysis, faceCount, latencyMs };
}
