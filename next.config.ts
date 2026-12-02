import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Security headers/CSP (architecture §7) are added by a later task.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        // CR-003: the service worker must always be revalidated so a new deploy is picked up.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

// No i18n routing: the locale comes from the NEXT_LOCALE cookie (src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
