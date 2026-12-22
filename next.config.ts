import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.LINKUS_E2E_SERVER === "1" && process.env.NODE_ENV !== "production"
    ? ".next-e2e"
    : ".next",
  devIndicators: false,
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...(process.env.NODE_ENV !== "production" &&
      process.env.DEMO_AUTH === "true"
        ? [
            {
              source: "/interviews/:sessionId/room",
              headers: [
                {
                  key: "Permissions-Policy",
                  value: "camera=(self), microphone=(self), geolocation=()",
                },
              ],
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
