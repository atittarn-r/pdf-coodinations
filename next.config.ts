import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build a standalone server output so the Docker image can run with minimal runtime deps.
  output: "standalone",
};

export default nextConfig;
