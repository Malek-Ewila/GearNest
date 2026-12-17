import type { NextConfig } from "next";

const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  serverExternalPackages: ["mysql2"],
  allowedDevOrigins: process.env.NODE_ENV === "production" ? [] : allowedDevOrigins,
};

export default nextConfig;
