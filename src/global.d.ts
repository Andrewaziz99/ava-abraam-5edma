import type { Locale } from "@/i18n/config";
import type messages from "../messages/en.json";

// Typed message keys: t("app.typo") fails typecheck. ar.json must have the same keys (tests/unit/messages.test.ts).
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
