import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Product photos come from the API (dev) or Cloudinary, which resizes and converts them itself (f_auto, q_auto).
  // Skipping Next's optimizer also means private document images are never cached by the server.
  images: { unoptimized: true },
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
