const CACHE = "hairstyle-advisor-v2";
const asset = (path) => new URL(path, self.registration.scope).href;
const VISION_ASSETS = [
  "mediapipe/face_landmarker.task",
  "mediapipe/wasm/vision_wasm_internal.wasm",
  "mediapipe/wasm/vision_wasm_internal.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Cache each asset independently so one slow file never blocks install.
      await Promise.allSettled(
        ["./", "manifest.json", ...VISION_ASSETS].map((p) => cache.add(asset(p))),
      );
    })(),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  // Immutable vision model/WASM and built chunks: cache-first for instant offline loads.
  if (url.pathname.includes("/mediapipe/") || url.pathname.includes("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // App shell & navigation: network-first, offline fallback to cached index.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.mode === "navigate") {
          return (await caches.match(asset("./"))) || Response.error();
        }
        return Response.error();
      }),
  );
});
