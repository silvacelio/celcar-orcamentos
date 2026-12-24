import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // gera .next/standalone para publicação (ZCode Sites / Docker)
  output: "standalone",
};

export default nextConfig;
