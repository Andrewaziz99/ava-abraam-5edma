import type { NextConfig } from "next";

// next-intl plugin (TASK-002) and security headers/CSP (architecture §7) are added by later tasks.
const nextConfig: NextConfig = {
  poweredByHeader: false,
};

export default nextConfig;
