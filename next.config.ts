import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Copilot SDK spawns its bundled runtime and resolves platform packages at runtime.
  serverExternalPackages: ["@microsoft/copilot-sdk"],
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
