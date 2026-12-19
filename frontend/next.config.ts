import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Include sibling workspaces without inheriting unrelated home lockfiles.
  turbopack: { root: path.resolve(__dirname, "..") },
};

export default nextConfig;
