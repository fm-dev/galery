import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    localPatterns: [{ pathname: "/api/images/**" }],
  },
};

export default nextConfig;
