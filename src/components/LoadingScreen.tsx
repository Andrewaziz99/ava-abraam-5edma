import { useTranslations } from "next-intl";
import { Spinner } from "./Button";

/** Full-area spinner shown while auth resolves or a redirect is in flight. */
export function LoadingScreen() {
  const t = useTranslations("common");
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center text-primary">
      <Spinner />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
