"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { setLocale } from "@/i18n/actions";
import { Button } from "./Button";

/** Shows the *other* language's name; saves it in the NEXT_LOCALE cookie and re-renders (REQ-030, US-014). */
export function LanguageSwitch() {
  const locale = useLocale();
  const t = useTranslations("lang");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const other = locale === "ar" ? "en" : "ar";

  function onClick() {
    startTransition(async () => {
      await setLocale(other);
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      onClick={onClick}
      disabled={pending}
      // Accessible name contains the visible text (WCAG 2.5.3) plus the purpose.
      aria-label={`${t("aria")}: ${t("switch")}`}
      className="print:hidden"
    >
      <span lang={other}>{t("switch")}</span>
    </Button>
  );
}
