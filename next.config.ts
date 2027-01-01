import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Lets an open tab notice that a newer version is live.
  env: { NEXT_PUBLIC_BUILD: process.env.RENDER_GIT_COMMIT ?? "" },
};

export default nextConfig;
