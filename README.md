# AI Hairstyle Advisor — PWA + Capacitor Android Ready

A production-ready, offline-first **installable web app (PWA)** that extracts **468 facial landmarks on-device** with MediaPipe Face Landmarker, computes exact facial geometry, announces the detected face shape with confidence + an SVG measurement overlay, and ranks **22 curated hairstyles** with geometry-backed explanations and copyable barber cards.

`npm run build` uses **static export (`output: "export"`)** and writes a clean **`out/`** folder ready for static hosting or Capacitor Android wrapping. No photos or landmarks ever leave the device.

---

## Quick start (exact local commands)

```bash
cd ai-hairstyle-advisor
npm install
npm run dev          # http://localhost:3000 (dev)
npm run lint         # eslint . — 0 errors, 0 warnings
npm run typecheck    # tsc --noEmit
npm test             # 19 Vitest unit tests
npm run build        # static export -> out/
npm run start        # serves out/ locally on http://0.0.0.0:3000
```

Camera access (`getUserMedia`) requires a secure context: `localhost` or HTTPS. The PWA service worker (`public/sw.js`) registers on HTTPS/localhost and caches the app shell plus the locally hosted MediaPipe model/WASM (`public/mediapipe/`) so the UI and vision engine load reliably offline and on poor connections.

---

## Architecture & key files

```text
src/
├── app/
│   ├── layout.tsx                 # manifest, viewport-fit=cover, theme-color #0b0f17, theme boot script
│   ├── globals.css                # Tailwind, dark surfaces, safe-area helpers, 44px touch targets
│   └── page.tsx                   # AppShell entry
├── components/
│   ├── AppShell.tsx               # header, theme toggle, history/saved/compare triggers, 2-col layout
│   ├── CameraCapture.tsx          # live camera, alignment oval, lighting meter, upload + fallbacks
│   ├── FaceShapeCard.tsx          # shape, confidence, Show Ratios SVG overlay, manual override
│   ├── BarberModal.tsx            # barber script, guard numbers, copy/share/download, avoid warnings
│   ├── RecommendationsGallery.tsx # search, Short/Medium/Long, quick category chips, Styles to Avoid
│   ├── FavoritesCompareDrawer.tsx # favorites, Clear Compare, clickable history with previewDataUrl
│   ├── HairProfilePanel.tsx       # hair type, density, hairline, maintenance, beard toggle
│   ├── StyleCard.tsx              # match score, favorite, compare, preview
│   ├── AlignmentOverlay.tsx       # alignment oval + live guidance
│   ├── TryOnModal.tsx / ui.tsx / ThemeToggle.tsx
│   └── CapturePanel.tsx, FaceShapeResultCard.tsx, BarberCardModal.tsx  # compatibility re-exports
├── data/hairstyles.ts             # typed accessor over hairstyles.json (22 styles)
├── data/hairstyles.json           # structured scoring dataset
├── lib/
│   ├── faceGeometry.ts            # compatibility facade -> lib/vision/geometry.ts
│   ├── vision/geometry.ts         # ratios, Gaussian prototype classification, thresholds
│   ├── vision/landmarks.ts        # on-device FaceLandmarker, lighting, capture guidance
│   ├── recommend/engine.ts        # weighted scoring matrix, filters, styles-to-avoid
│   ├── export/barberCard.ts       # text / PNG shareable barber card
│   ├── tryOn/tryOnService.ts      # Phase 2 adapter + offline reference fallback
│   └── utils/image.ts             # smart 4:5 crop, cover transform, downloads
├── store/useAdvisorStore.ts       # compatibility facade -> useAppStore.ts
├── store/useAppStore.ts           # Zustand + localStorage (favorites, compare, last 5 scans)
└── types/hair.ts                  # compatibility facade -> types/index.ts
public/
├── manifest.json                  # PWA manifest (theme_color / background_color #0b0f17)
├── sw.js                          # offline cache (app shell + _next/static + mediapipe)
├── _headers                       # Netlify/Cloudflare cache headers
├── icons/icon-192.png, icon-512.png
└── mediapipe/                     # locally hosted face_landmarker.task + WASM runtime
capacitor.config.json              # preconfigured: webDir "out", androidScheme "https"
next.config.ts                     # output: "export", images: { unoptimized: true }
scripts/serve-static.mjs           # local static server for out/
```

### Core capabilities

- **Capture & upload:** live camera with alignment oval and real-time guidance (`Center your face`, `Better lighting needed`, `Look straight ahead`, `Move closer/back`, `Multiple faces`), front/rear toggle, lighting meter, instant retake, drag-and-drop upload with auto face detection + smart 4:5 crop. Denied permissions / restricted WebViews show a clear error plus a **fallback selector** ("Choose from gallery" and "Open camera app" via `capture="environment"`).
- **Face shape breakdown:** exact ratios from canonical landmarks (21/251 forehead, 234/454 cheekbones, 172/397 jaw, 152 chin, 10 length) calibrated against MediaPipe's canonical 468-vertex face model; confidence %, secondary traits, plain-English summary, ratio bars, manual override, and a post-capture **Show Ratios** SVG landmark overlay on the user's photo.
- **Recommendations:** weighted rule-based ranking, search + Short/Medium/Long + upkeep + quick category chips, prominent **Styles to Avoid** warnings, favorites, side-by-side Compare with **Clear Compare**, last-5 **History** with thumbnail (`previewDataUrl`) — tap any past scan to restore its shape and ratio breakdown — and copyable/downloadable barber cards.
- **Theme:** instant dark/light switch updating surfaces, text, borders, and native form controls (`color-scheme`), with no flash on load. Safe-area insets (`env(safe-area-inset-*)`) and ≥44 px touch targets for Android WebView.

---

## Deploy as a static web app

### Vercel
1. Import the repo in Vercel → Framework Preset: **Next.js**.
2. Build Command: `npm run build` · Output Directory: `out` (static export, no server functions).
3. Deploy. `vercel.json` is not required; add `Cache-Control: public, max-age=31536000, immutable` for `/mediapipe/*` if desired (the service worker caches them regardless).

### Netlify
1. Build command: `npm run build` · Publish directory: `out`.
2. `public/_headers` is copied to `out/_headers` and applies immutable caching to `/mediapipe/*` and `no-cache` to `/sw.js`.

### Cloudflare Pages
1. Build command: `npm run build` · Build output directory: `out`.
2. Optional `_headers` rules are already included in `out/_headers`.

> Installable PWA: served over HTTPS, users can "Add to Home Screen" / "Install app" from Chrome/Edge/Safari.

---

## Build an Android APK with Capacitor

The Capacitor config is `capacitor.config.json`: app name **AI Hairstyle Advisor**, app ID
`com.pavansaiai.hairstyle`, `webDir: "out"`, and `androidScheme: "https"` (needed for
secure camera access in the WebView). Capacitor core, CLI, and Android packages are
already in `package.json`/`package-lock.json`.

### Prepare and open the Android project

Install Android Studio with the Android SDK and a supported JDK, then run these commands
from the project folder in PowerShell, Command Prompt, or a terminal:

```bash
npm install
npm run build
npx cap add android        # first time only; skip if the android/ folder already exists
npx cap sync android
npx cap open android
```

In the generated `android/app/src/main/AndroidManifest.xml`, add the camera permission
and optional-camera feature inside `<manifest>` and above `<application>`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
```

The optional feature declaration lets the APK install on devices without a camera.
Capacitor's Android WebView then requests runtime camera permission when the app starts
camera capture. Photo selection remains available as a fallback.

### Build the debug APK in Android Studio

1. If Android Studio did not open the project, choose **File → Open** and select this
   project's `android` folder. Wait for Gradle sync to finish.
2. Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. Use the **Locate** link in the completion notification. The default output is
   `android/app/build/outputs/apk/debug/app-debug.apk`.

For each later web-app change, run `npm run build` followed by `npx cap sync android`,
then build the APK again in Android Studio. For a signed release, use
**Build → Generate Signed Bundle / APK…** and follow Android Studio's signing wizard.

---

## Summary of files changed in this upgrade

| File | Change |
| --- | --- |
| `next.config.ts` | Enabled `output: "export"` and `images: { unoptimized: true }`; removed server-only `headers()` |
| `package.json` | lint/static-server scripts, ESLint tooling, and Capacitor core / CLI / Android dependencies |
| `eslint.config.mjs`, `postcss.config.mjs` | Flat ESLint config (zero warnings) and named default export |
| `scripts/serve-static.mjs` | New dependency-free static server for `out/` |
| `capacitor.config.json` | Capacitor app ID `com.pavansaiai.hairstyle`, app name, `webDir: "out"`, `androidScheme: "https"` |
| `public/manifest.json` | `name: "AI Hairstyle Advisor"`, `short_name: "HairAdvisor"`, theme/background `#0b0f17`, standalone display |
| `public/sw.js` | Scope-relative offline cache for app shell, `_next/static`, and MediaPipe assets |
| `public/_headers` | New Netlify/Cloudflare cache rules for `/sw.js` and `/mediapipe/*` |
| `src/app/layout.tsx` | `manifest: "./manifest.json"`, `viewportFit: "cover"`, `themeColor: "#0b0f17"` |
| `src/app/globals.css` | `color-scheme` light/dark, `safe-top`/`safe-bottom`/`safe-x`, 42–44 px touch targets, `#0b0f17` dark body |
| `src/components/AppShell.tsx` | Safe-area header/main/footer, dark header surface, canonical component imports |
| `src/components/CameraCapture.tsx` | Renamed from `CapturePanel`; secure-context + granular permission errors; gallery & `capture="environment"` fallbacks; touch sizing |
| `src/components/FaceShapeCard.tsx` | Renamed from `FaceShapeResultCard`; "Show Ratios"/"Hide Ratios" toggle on post-capture SVG landmark overlay |
| `src/components/BarberModal.tsx` | Renamed from `BarberCardModal`; safe-area padding; prominent "Styles to Avoid" warning card |
| `src/components/FavoritesCompareDrawer.tsx` | Clickable history rows showing `previewDataUrl` + ratio breakdown; always-visible "Clear Compare"; safe-area |
| `src/components/RecommendationsGallery.tsx` | Quick category chip filter alongside search + Short/Medium/Long; prominent Styles to Avoid card; removed dead code |
| `src/components/TryOnModal.tsx`, `RecommendationsGallery.tsx` | Removed lint warnings, safe-area padding |
| `src/types/index.ts`, `src/store/useAppStore.ts` | Added `HistoryEntry.previewDataUrl` and populated it on scan |
| `src/data/hairstyles.ts`, `src/lib/faceGeometry.ts`, `src/store/useAdvisorStore.ts`, `src/types/hair.ts`, shims in `src/components/` | New typed compatibility modules matching the named starter architecture; all original paths preserved |
| `src/lib/recommend/engine.ts` | Imports typed `hairstyles` from `@/data/hairstyles` |
| `README.md` | Full setup, PWA hosting, Capacitor APK guide, and change log |

**Build confirmation:** `npm run build` completes with 0 lint/type errors and outputs the static export to **`out/`** (`index.html`, `404.html`, `_next/static/`, `manifest.json`, `sw.js`, `_headers`, `icons/`, and `mediapipe/`).
