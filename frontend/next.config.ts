import {isIPv4} from "node:net";
import type { NextConfig } from "next";
import path from "node:path";

const devHost=process.env.SB_DEV_HOST ?? "";
const nextConfig: NextConfig = {
  ...(/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(devHost) && isIPv4(devHost) ? {allowedDevOrigins:[devHost]} : {}),
  devIndicators: false,
  experimental: { proxyClientMaxBodySize: 17 * 1024 * 1024 },
  // Include sibling workspaces without inheriting unrelated home lockfiles.
  turbopack: { root: path.resolve(__dirname, "..") },
};

export default nextConfig;
