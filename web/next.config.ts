import type { NextConfig } from "next";

// The portal is a client-rendered operations console backed by a local
// persisted store (demo phase). Cache Components is left off because every
// screen depends on live client state (current time, simulator, localStorage).
const nextConfig: NextConfig = {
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
