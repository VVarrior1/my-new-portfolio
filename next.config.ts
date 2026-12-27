import type { NextConfig } from "next";
import path from "path";

const galleryHost = process.env.NEXT_PUBLIC_GALLERY_HOST ?? "storage.googleapis.com";
const galleryPath = process.env.NEXT_PUBLIC_GALLERY_PATH ?? "";

const normalizedPath = galleryPath
  ? `/${galleryPath.replace(/^\/+/, "").replace(/\/+$/, "")}/**`
  : "/**";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    optimizePackageImports: ['@/components', '@/lib'],
  },
  async redirects() {
    return [{ source: "/drive", destination: "/", permanent: false }];
  },
  // Unity's build is stored compressed, so the browser has to be told how to unpack each file.
  async headers() {
    const types = { "web.wasm.br": "application/wasm", "web.framework.js.br": "application/javascript", "web.data.br": "application/octet-stream" };
    const drive = { source: "/drive/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] };
    return Object.entries(types).map(([file, type]) => ({
      source: `/play/eightfold/Build/${file}`,
      headers: [
        { key: "Content-Encoding", value: "br" },
        { key: "Content-Type", value: type },
      ],
    })).concat(drive);
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: galleryHost,
        pathname: normalizedPath,
      },
    ],
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560, 2880, 3200, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },
};

export default nextConfig;
