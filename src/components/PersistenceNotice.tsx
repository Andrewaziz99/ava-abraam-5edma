"use client";

import { useTranslations } from "next-intl";
import { persistenceMode } from "@/lib/firebase";

/**
 * NFR-008: shown when IndexedDB is unusable (private mode, old iOS) and the Firestore cache fell back to memory.
 * The mode is fixed before any signed-in screen renders (the auth gate waits for the probe), so a plain read is enough.
 */
export function PersistenceNotice() {
  const t = useTranslations("sync");
  if (persistenceMode() !== "memory") return null;
  return (
    <p
      role="status"
      className="mx-auto w-full max-w-2xl px-4 pt-3 text-sm font-semibold text-danger print:hidden"
    >
      <span aria-hidden="true">⚠ </span>
      {t("noPersistence")}
    </p>
  );
}
