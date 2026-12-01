import { getTranslations } from "next-intl/server";
import { GuestGuard } from "@/components/AuthGuard";
import { LanguageSwitch } from "@/components/LanguageSwitch";

// Auth screens: app name, tagline, language switch, no Log out (design-spec SCR-001).
export default async function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const t = await getTranslations("app");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-6">
      <div className="flex justify-end">
        <LanguageSwitch />
      </div>
      <div className="flex flex-col gap-1 text-center">
        <p className="text-2xl font-bold text-primary">{t("name")}</p>
        <p className="text-muted-foreground">{t("tagline")}</p>
      </div>
      <GuestGuard>{children}</GuestGuard>
    </main>
  );
}
