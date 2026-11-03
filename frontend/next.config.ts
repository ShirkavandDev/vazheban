import type { NextConfig } from "next";

// Development only: the browser talks to Next, which forwards /api and /audio to FastAPI
// (FastAPI mounts data/build/audio in dev). In production nginx does the same routing.
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${API_URL}/:path*` },
      { source: "/audio/:path*", destination: `${API_URL}/audio/:path*` },
    ];
  },
};

export default nextConfig;
