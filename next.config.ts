import type { NextConfig } from "next";

// hackBits is a fully authenticated, per-team workspace: every page reads the
// session, so we run on the classic dynamic rendering model instead of
// Cache Components (see node_modules/next/dist/docs/app/guides/caching-without-cache-components.md).
const nextConfig: NextConfig = {
  cacheComponents: false,
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "bcryptjs"],
  poweredByHeader: false,
  // registration proofs / resource files are capped at 5 MB in lib/attachments.ts
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Workspace content (invite codes, resources) must never be indexed.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
