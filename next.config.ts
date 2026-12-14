import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mysql2"],
  allowedDevOrigins: process.env.NODE_ENV === "production" ? [] : ["192.168.1.10"],
};

export default nextConfig;
