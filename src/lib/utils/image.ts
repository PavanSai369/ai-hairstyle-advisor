import type { Landmark } from "@/types";

/** Maps normalized source coordinates into a CSS box using object-fit: cover geometry. */
export function coverTransform(
  sourceW: number,
  sourceH: number,
  boxW: number,
  boxH: number,
): { scale: number; offsetX: number; offsetY: number } {
  if (!sourceW || !sourceH || !boxW || !boxH) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.max(boxW / sourceW, boxH / sourceH);
  return {
    scale,
    offsetX: (boxW - sourceW * scale) / 2,
    offsetY: (boxH - sourceH * scale) / 2,
  };
}

export function toPixel(p: Landmark, t: ReturnType<typeof coverTransform>) {
  return { x: p.x * t.scale + t.offsetX, y: p.y * t.scale + t.offsetY };
}

/** Loads a File/Blob into an HTMLImageElement without any network request. */
export function loadImageFromFile(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this image file."));
    };
    img.src = url;
  });
}

export interface SmartCrop {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  /** Landmarks re-expressed in the cropped image's normalized coordinate space. */
  landmarks: Landmark[];
  cropRect: { x: number; y: number; width: number; height: number };
}

/**
 * Centers a portrait 4:5 crop on the detected face with ~1.9x padding.
 * Landmarks are mapped analytically from the source frame — no second inference needed.
 */
export function cropAroundFace(
  image: HTMLImageElement,
  landmarks: Landmark[],
  maxEdge = 720,
): SmartCrop {
  const W = image.naturalWidth;
  const H = image.naturalHeight;
  const xs = landmarks.map((p) => p.x);
  const ys = landmarks.map((p) => p.y);
  const minX = Math.min(...xs) * W;
  const maxX = Math.max(...xs) * W;
  const minY = Math.min(...ys) * H;
  const maxY = Math.max(...ys) * H;
  const faceW = Math.max(maxX - minX, 1);
  const faceH = Math.max(maxY - minY, 1);
  const cx = (minX + maxX) / 2;
  // Bias slightly above the geometric center to include forehead/hair.
  const cy = (minY + maxY) / 2 - faceH * 0.08;

  // 4:5 portrait framing around the face.
  let cropW = Math.max(faceW * 1.9, faceH * 1.55);
  let cropH = cropW * 1.25;
  const scaleDown = Math.min(1, W / cropW, H / cropH);
  cropW *= scaleDown;
  cropH *= scaleDown;
  const cropX = Math.max(0, Math.min(W - cropW, cx - cropW / 2));
  const cropY = Math.max(0, Math.min(H - cropH, cy - cropH / 2));

  const outScale = Math.min(1, maxEdge / Math.max(cropW, cropH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(cropW * outScale);
  canvas.height = Math.round(cropH * outScale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");
  ctx.drawImage(image, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);

  const mapped = landmarks.map((p) => ({
    x: (p.x * W - cropX) / cropW,
    y: (p.y * H - cropY) / cropH,
    z: p.z,
  }));

  return {
    canvas,
    dataUrl: canvas.toDataURL("image/jpeg", 0.84),
    landmarks: mapped,
    cropRect: { x: cropX, y: cropY, width: cropW, height: cropH },
  };
}

/** Downscales a camera frame to a compact JPEG for on-device history persistence. */
export function frameToDataUrl(
  source: HTMLVideoElement | HTMLCanvasElement,
  maxEdge = 640,
): string {
  const W = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const H = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  const scale = Math.min(1, maxEdge / Math.max(W, H));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
