"use client";

import { useTranslations } from "next-intl";
import { useOnline } from "@/lib/use-online";

/** TEMPORARY (BUG-002, v0.1.1): shown while the browser is offline and write actions are disabled. Replaced by v0.2 offline sync. */
export function OfflineNotice() {
  const t = useTranslations("err");
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="text-sm font-semibold text-danger">
      <span aria-hidden="true">⚠ </span>
      {t("offline")}
    </p>
  );
}
