import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { InstallButton } from "@/components/InstallButton";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import { ToastProvider } from "@/components/Toast";
import { TIME_ZONE, localeDir } from "@/i18n/config";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

// next/font downloads Cairo at build time and serves it from our own origin (no runtime Google request).
const cairo = Cairo({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-cairo",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return {
    title: t("name"),
    applicationName: t("name"),
    icons: { icon: "/icons/192", apple: "/icons/180" },
    appleWebApp: { capable: true, title: t("name"), statusBarStyle: "default" },
  };
}

export const viewport: Viewport = { themeColor: "#4338CA" };

// lang/dir come from the NEXT_LOCALE cookie on the server, so the page never flips after load (REQ-029).
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} dir={localeDir(locale)} className={cairo.variable}>
      <body className="min-h-dvh font-sans text-base antialiased">
        <ServiceWorkerRegistrar />
        <NextIntlClientProvider locale={locale} messages={messages} timeZone={TIME_ZONE}>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
            <InstallButton />
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
