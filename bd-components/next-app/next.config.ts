import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // The gallery is screenshotted against effect-app; keep the dev badge out of it.
  devIndicators: false,
  // The production baseline build (GALLERY_BASELINE_BUILD=1) skips type errors in
  // gallery demos that pass rich content where a component's type says string.
  typescript: { ignoreBuildErrors: process.env.GALLERY_BASELINE_BUILD === "1" },
  // The baseline build gets its own folder, so a rebuild does not break the
  // copy still being served.
  ...(process.env.GALLERY_BASELINE_DIR ? { distDir: process.env.GALLERY_BASELINE_DIR } : {}),
}

export default nextConfig
