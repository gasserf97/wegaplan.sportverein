import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Seiten bleiben auf der Disk. Die zweite Kopie im Prozess (Standard 50 MB) entfällt.
  cacheMaxMemorySize: 0,
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/adapter-pg",
    "prisma",
    "pg",
    "@resvg/resvg-js",
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        // Browser-Standardpfad → Vereinslogo (Fallback ASC in der Logo-Route).
        { source: "/favicon.ico", destination: "/api/club/logo" },
      ],
    };
  },
};

export default nextConfig;
