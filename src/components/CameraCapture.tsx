"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SwitchCamera,
  Sun,
  Upload,
  X,
} from "lucide-react";
import type { CaptureGuidance, FaceAnalysis } from "@/types";
import {
  analyzeStillFrame,
  assessLighting,
  detectFace,
  evaluateCaptureGuidance,
  type LightingStats,
} from "@/lib/vision/landmarks";
import { assembleAnalysis } from "@/lib/vision/geometry";
import { cropAroundFace, frameToDataUrl, loadImageFromFile } from "@/lib/utils/image";
import { useAppStore } from "@/store/useAppStore";
import { AlignmentOverlay } from "./AlignmentOverlay";
import { SectionTitle, Segmented } from "./ui";

const IDLE_GUIDANCE: CaptureGuidance = {
  status: "adjust",
  code: "no-face",
  message: "Starting camera…",
};

export function CameraCapture() {
  const [mode, setMode] = useState<"camera" | "upload">("camera");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameraRetry, setCameraRetry] = useState(0);
  const [modelStatus, setModelStatus] = useState<"loading" | "ready" | "error">("loading");
  const [modelError, setModelError] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<CaptureGuidance>(IDLE_GUIDANCE);
  const [latency, setLatency] = useState<number | null>(null);
  const [lighting, setLighting] = useState<LightingStats | null>(null);
  const [faceCount, setFaceCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [multipleFacesPhoto, setMultipleFacesPhoto] = useState<{
    image: HTMLImageElement;
    landmarks: ReturnType<typeof assembleAnalysis>["landmarks"];
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const galleryIntentRef = useRef<HTMLInputElement | null>(null);
  const cameraIntentRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const setAnalysis = useAppStore((s) => s.setAnalysis);
  const profile = useAppStore((s) => s.profile);
  const analysis = useAppStore((s) => s.analysis);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Live camera feed + local landmark inference loop.
  useEffect(() => {
    if (mode !== "camera" || capturedUrl) return;
    let active = true;
    let raf = 0;
    let lastTick = 0;
    let detecting = false;
    setGuidance({ status: "adjust", code: "no-face", message: "Starting camera…" });
    setModelError(null);

    (async () => {
      if (!window.isSecureContext) {
        setGuidance({
          status: "error",
          code: "permission-denied",
          message: "Camera requires a secure context (HTTPS or localhost). Use the gallery or camera-app selector below.",
        });
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setGuidance({
          status: "error",
          code: "permission-denied",
          message: "Live camera API is unavailable in this WebView. Use the gallery or camera-app selector below.",
        });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 720 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        // Pre-warm the local WASM + model so the first frame is fast.
        try {
          await detectFace(video!, performance.now());
          if (!active) return;
          setModelStatus("ready");
        } catch (err) {
          if (!active) return;
          setModelStatus("error");
          setModelError(err instanceof Error ? err.message : "Could not load the on-device vision model.");
          return;
        }

        const tick = async (now: number) => {
          if (!active) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && !detecting && now - lastTick >= 90) {
            lastTick = now;
            detecting = true;
            try {
              const res = await detectFace(v, now);
              if (!active) return;
              const l = assessLighting(v);
              const g = evaluateCaptureGuidance({
                faceCount: res.faceCount,
                landmarks: res.landmarks,
                lighting: l,
              });
              setGuidance(g);
              setLatency(res.latencyMs);
              setLighting(l);
              setFaceCount(res.faceCount);
            } catch {
              // Transient detection failures are ignored; next frame retries.
            } finally {
              detecting = false;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (err) {
        if (!active) return;
        const name = (err as Error)?.name;
        setGuidance({
          status: "error",
          code: "permission-denied",
          message:
            name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError"
              ? "Camera permission denied. Grant CAMERA permission in browser/Android settings, or use the fallback selector below."
              : name === "NotFoundError" || name === "DevicesNotFoundError"
                ? "No camera found on this device. Choose a photo from your gallery instead."
                : name === "NotReadableError" || name === "TrackStartError"
                  ? "Camera is in use by another app. Close it and retry, or choose a photo."
                  : name === "OverconstrainedError"
                    ? "This camera does not support the requested resolution. Retrying with defaults may help, or choose a photo."
                    : "Could not start the camera. Use the fallback selector below or retry.",
        });
      }
    })();

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      stopCamera();
    };
  }, [mode, facing, cameraRetry, capturedUrl, stopCamera]);

  const commitAnalysis = (next: FaceAnalysis) => {
    setAnalysis(next, profile);
    setCapturedUrl(next.imageDataUrl ?? null);
    setBusy(false);
    setUploadError(null);
    setMultipleFacesPhoto(null);
  };

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || busy) return;
    if (faceCount === 0) {
      setGuidance({ status: "adjust", code: "no-face", message: "No face detected — center your face inside the oval." });
      return;
    }
    if (faceCount > 1) {
      setGuidance({ status: "adjust", code: "multiple-faces", message: "Multiple faces detected — ask others to step out of frame." });
      return;
    }
    setBusy(true);
    try {
      const dataUrl = frameToDataUrl(video, 720);
      const { analysis: next } = await analyzeStillFrame(video, dataUrl);
      if (!next) {
        setBusy(false);
        setGuidance({ status: "adjust", code: "no-face", message: "Face lost — hold still and try again." });
        return;
      }
      commitAnalysis(next);
    } catch {
      setBusy(false);
      setUploadError("Analysis failed on this frame. Try again with even lighting.");
    }
  };

  const handlePhoto = async (file: File) => {
    setUploadError(null);
    setMultipleFacesPhoto(null);
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose an image file (JPG, PNG, WebP, or HEIC supported by your browser).");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadError("That image is over 20 MB. Choose a smaller photo.");
      return;
    }
    setBusy(true);
    try {
      const image = await loadImageFromFile(file);
      const { landmarks, faceCount: count } = await detectFace(image);
      if (!landmarks) {
        setUploadError("No face detected in this photo. Try a clear, front-facing portrait with even light.");
        setBusy(false);
        return;
      }
      if (count > 1) {
        setMultipleFacesPhoto({ image, landmarks });
        setUploadError(`Found ${count} faces. Choose the largest face to analyze, or upload a solo portrait.`);
        setBusy(false);
        return;
      }
      const crop = cropAroundFace(image, landmarks);
      const lighting = assessLighting(crop.canvas);
      const next = assembleAnalysis(crop.landmarks, {
        imageDataUrl: crop.dataUrl,
        lighting,
      });
      commitAnalysis(next);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not analyze that photo.");
      setBusy(false);
    }
  };

  const acceptLargestFace = () => {
    if (!multipleFacesPhoto) return;
    const { image, landmarks } = multipleFacesPhoto;
    setBusy(true);
    const crop = cropAroundFace(image, landmarks);
    const lighting = assessLighting(crop.canvas);
    commitAnalysis(
      assembleAnalysis(crop.landmarks, { imageDataUrl: crop.dataUrl, lighting }),
    );
  };

  const resetCapture = () => {
    setCapturedUrl(null);
    setUploadError(null);
    setMultipleFacesPhoto(null);
    setGuidance(IDLE_GUIDANCE);
    setLatency(null);
    setLighting(null);
    setFaceCount(0);
    if (fileRef.current) fileRef.current.value = "";
  };

  const showStill = Boolean(capturedUrl);

  return (
    <section className="panel panel-pad" aria-label="Capture or upload a photo">
      <SectionTitle
        eyebrow="Step 1 · Capture"
        title="Your photo stays on your device"
        right={
          <span className="chip !border-accent-200 !bg-accent-50 !text-accent-700 dark:!border-accent-800 dark:!bg-accent-950 dark:!text-accent-300">
            <ShieldCheck className="h-3.5 w-3.5" /> 100% on-device
          </span>
        }
      />

      <Segmented
        options={[
          { value: "camera", label: "Live camera" },
          { value: "upload", label: "Upload photo" },
        ]}
        value={mode}
        onChange={(v) => {
          setMode(v);
          resetCapture();
        }}
      />

      {/* Fallback selectors: gallery + Android native camera intent */}
      <input
        ref={galleryIntentRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handlePhoto(file);
        }}
      />
      <input
        ref={cameraIntentRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handlePhoto(file);
        }}
      />

      <div className="mt-4">
        {mode === "camera" ? (
          showStill && capturedUrl ? (
            <div className="relative mx-auto aspect-[3/4] w-full max-w-[360px] overflow-hidden rounded-2xl bg-ink-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={capturedUrl} alt="Captured portrait" className="h-full w-full object-contain" />
              <button
                type="button"
                onClick={resetCapture}
                className="btn-ghost absolute bottom-3 left-3 !bg-black/65 !text-white !border-white/20"
              >
                <RotateCcw className="h-4 w-4" /> Retake
              </button>
              <span className="absolute top-3 right-3 rounded-full bg-accent-600/90 px-3 py-1 text-[11px] font-semibold text-white">
                Scanned
              </span>
            </div>
          ) : (
            <div className="relative mx-auto aspect-[3/4] w-full max-w-[360px] overflow-hidden rounded-2xl bg-ink-950">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
              />
              <AlignmentOverlay guidance={guidance} latencyMs={latency} />

              {modelStatus === "loading" && !modelError && (
                <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-xl bg-black/70 px-3 py-2 text-xs text-white backdrop-blur">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-300" />
                  Loading 468-point landmark model locally…
                </div>
              )}
              {modelError && (
                <div className="absolute inset-x-3 bottom-3 rounded-xl bg-rose-950/90 px-3 py-2 text-xs text-rose-100">
                  <AlertTriangle className="mr-1 inline h-4 w-4" /> {modelError}
                </div>
              )}
            </div>
          )
        ) : showStill && capturedUrl ? (
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[360px] overflow-hidden rounded-2xl bg-ink-100 dark:bg-ink-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capturedUrl} alt="Smart-cropped upload" className="h-full w-full object-contain" />
            <button
              type="button"
              onClick={() => {
                resetCapture();
                setMode("upload");
              }}
              className="btn-ghost absolute bottom-3 left-3"
            >
              <RotateCcw className="h-4 w-4" /> New photo
            </button>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handlePhoto(file);
            }}
            className={`flex aspect-[4/5] w-full max-w-[360px] mx-auto flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragging
                ? "border-accent-500 bg-accent-50 dark:bg-accent-950/40"
                : "border-ink-300 bg-ink-50 dark:border-ink-700 dark:bg-ink-950/50"
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-100 text-accent-700 dark:bg-accent-900/50 dark:text-accent-300">
              {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
            </div>
            <p className="text-sm font-semibold">Drop a front-facing portrait here</p>
            <p className="mt-1 max-w-[240px] text-xs text-ink-500 dark:text-ink-400">
              Auto face detection + smart 4:5 crop. JPG, PNG, WebP · max 20 MB.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handlePhoto(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="btn-primary mt-5"
            >
              <Upload className="h-4 w-4" /> Choose photo
            </button>
          </div>
        )}
      </div>

      {/* Camera controls & light meter */}
      {mode === "camera" && !showStill && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            className="btn-ghost !py-2 text-xs"
            title="Toggle front / rear camera"
          >
            <SwitchCamera className="h-4 w-4" /> {facing === "user" ? "Front" : "Rear"}
          </button>
          <button
            type="button"
            onClick={handleCapture}
            disabled={busy || modelStatus !== "ready" || faceCount !== 1}
            className="btn-primary !px-6"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            Analyze face
          </button>
          <button
            type="button"
            onClick={() => setCameraRetry((n) => n + 1)}
            className="btn-ghost !py-2 text-xs"
            title="Restart camera"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Explicit fallback selector for denied permissions / restricted WebViews */}
      {mode === "camera" && !showStill && (guidance.status === "error" || modelError) && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
          <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">
            Alternative capture methods
          </p>
          <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-200/80">
            Both run the same on-device face analysis — no photo is uploaded.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => galleryIntentRef.current?.click()}
              className="btn-ghost !min-h-[40px] !py-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Choose from gallery
            </button>
            <button
              type="button"
              onClick={() => cameraIntentRef.current?.click()}
              className="btn-ghost !min-h-[40px] !py-1.5 text-xs"
            >
              <Camera className="h-3.5 w-3.5" /> Open camera app
            </button>
          </div>
        </div>
      )}

      {mode === "camera" && !showStill && lighting && (
        <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-ink-50 px-3 py-2 text-[11px] dark:bg-ink-800/70">
          <Sun className={`h-4 w-4 ${lighting.adequate ? "text-amber-500" : "text-rose-500"}`} />
          <div className="flex-1">
            <div className="mb-1 flex justify-between font-medium">
              <span>Lighting &amp; flash check</span>
              <span className={lighting.adequate ? "text-accent-600 dark:text-accent-400" : "text-rose-500"}>
                {lighting.adequate ? "Good" : "Too dim / harsh"}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700">
              <div
                className={`h-full rounded-full ${lighting.adequate ? "bg-accent-500" : "bg-amber-500"}`}
                style={{ width: `${Math.min(100, Math.round((lighting.meanLuma / 220) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {guidance.status === "ok" && mode === "camera" && !showStill && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-accent-600 dark:text-accent-400">
          <CheckCircle2 className="h-4 w-4" /> {guidance.message}
        </p>
      )}

      {uploadError && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p>{uploadError}</p>
            {multipleFacesPhoto && (
              <button
                type="button"
                onClick={acceptLargestFace}
                disabled={busy}
                className="mt-2 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
              >
                Analyze largest face instead
              </button>
            )}
          </div>
          <button type="button" onClick={() => setUploadError(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {analysis && !showStill && analysis.imageDataUrl && (
        <button
          type="button"
          onClick={() => setCapturedUrl(analysis.imageDataUrl!)}
          className="btn-ghost mt-3 w-full text-xs"
        >
          <ImagePlus className="h-4 w-4" /> View last analyzed photo
        </button>
      )}
    </section>
  );
}
