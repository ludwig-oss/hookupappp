import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(process.cwd()),
  serverExternalPackages: ["@fal-ai/client"],
};

export default nextConfig;
