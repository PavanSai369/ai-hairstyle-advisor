import type { NextConfig } from "next";

/**
 * Static export produces a clean `out/` directory that can be hosted on any
 * static CDN or copied directly into Capacitor's `android/app/src/main/assets/public`.
 * All vision inference is client-side; no server routes or headers are needed.
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
