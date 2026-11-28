import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Copilot SDK spawns its bundled runtime and resolves platform packages at runtime.
  serverExternalPackages: ["@microsoft/copilot-sdk"],
  // The persistent build cache misses edits to globals.css behind the Tailwind loader and ships stale CSS.
  experimental: { turbopackFileSystemCacheForBuild: false },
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
