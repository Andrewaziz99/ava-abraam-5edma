import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "5edma",
};

// Arabic RTL is the default. TASK-002 replaces this with the NEXT_LOCALE cookie + next-intl.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
