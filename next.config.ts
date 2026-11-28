import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The seed snapshot is read from disk at run time, so trace it into every function.
  outputFileTracingIncludes: { "/**": ["./data/seed/**"] },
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
};

export default nextConfig;
