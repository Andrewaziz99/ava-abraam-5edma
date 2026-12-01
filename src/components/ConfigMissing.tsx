import { useTranslations } from "next-intl";
import { Alert } from "./Alert";

/** Shown instead of the app when the NEXT_PUBLIC_FIREBASE_* env vars are empty. */
export function ConfigMissing() {
  const t = useTranslations("err.config");
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10">
      <Alert title={t("title")}>{t("body")}</Alert>
    </div>
  );
}
