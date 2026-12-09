import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    unoptimized: true,
    localPatterns: [{ pathname: "/api/images/**" }],
  },
};

export default nextConfig;
