import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Copilot SDK spawns its bundled runtime and resolves platform packages at runtime.
  serverExternalPackages: ["@microsoft/copilot-sdk"],
  // The persistent build cache misses edits to globals.css behind the Tailwind loader and ships stale CSS.
  experimental: { turbopackFileSystemCacheForBuild: false },
  // Another site must not frame the app and click through Settings on the user's behalf.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
