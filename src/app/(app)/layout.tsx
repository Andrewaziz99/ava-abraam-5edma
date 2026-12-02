import { AppHeader } from "@/components/AppHeader";
import { AuthGuard } from "@/components/AuthGuard";

// Everything under (app) needs a signed-in user. The guard renders nothing from the app until auth resolves.
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard>
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl px-4 py-6 print:max-w-none print:p-0">{children}</main>
    </AuthGuard>
  );
}
