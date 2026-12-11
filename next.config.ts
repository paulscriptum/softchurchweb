import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Object aliases such as /1/ must reach Proxy, which sends one 308 to /001.
  skipTrailingSlashRedirect: true,
  allowedDevOrigins: ["127.0.0.1", "192.168.2.105"],
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  async headers() {
    // Pictures in public/ keep their names once given; let browsers and the edge hold them for a day.
    const day = "public, max-age=86400, stale-while-revalidate=604800";
    return [
      { source: "/objects/:path*", headers: [{ key: "Cache-Control", value: day }] },
      { source: "/wallpapers/:path*", headers: [{ key: "Cache-Control", value: day }] },
      { source: "/llms.txt", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/llms-full.txt", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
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
