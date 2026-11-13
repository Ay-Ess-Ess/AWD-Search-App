import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Both flags are the Next.js 16.4 defaults and must stay on or off together.
  cacheComponents: true,
  partialPrefetching: true,

  // Type-check every internal link: a typo in a route fails `npm run typecheck`.
  typedRoutes: true,

  // Tailwind CSS 4 runs through this loader. Do not add a PostCSS config as well.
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
