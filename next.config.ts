import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Security headers/CSP (architecture §7) are added by a later task.
const nextConfig: NextConfig = {
  poweredByHeader: false,
};

// No i18n routing: the locale comes from the NEXT_LOCALE cookie (src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
