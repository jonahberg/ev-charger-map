import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The seed snapshot is read from disk at run time, so trace it into every function.
  outputFileTracingIncludes: { "/**": ["./data/seed/**"] },
  cacheComponents: true,
  partialPrefetching: true,
  // The first version's pages, gone since the site became a list of hubs. Do not bring them back.
  async redirects() {
    return [
      { source: "/report", destination: "/", permanent: true },
      { source: "/map", destination: "/", permanent: true },
      { source: "/states", destination: "/", permanent: true },
      // A state page showed every hub in the state, whatever its status, so it lands on "Every hub".
      { source: "/states/:code", destination: "/?show=all&state=:code", permanent: true },
      { source: "/sites/:id", destination: "/", permanent: true },
      { source: "/corridors", destination: "/routes", permanent: true },
      { source: "/corridors/:route", destination: "/routes/:route", permanent: true },
      { source: "/methodology", destination: "/method", permanent: true },
      { source: "/data", destination: "/download", permanent: true },
      // The second version compared every hub with federal records; /method now says once why it does not.
      { source: "/federal-records", destination: "/method#federal-records", permanent: true },
    ];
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
