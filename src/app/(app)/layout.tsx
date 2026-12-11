import { AppHeader } from "@/components/AppHeader";
import { AuthGuard } from "@/components/AuthGuard";
import { PersistenceNotice } from "@/components/PersistenceNotice";
import { SyncStatusStrip } from "@/components/SyncStatusStrip";
import { WarmUp } from "@/components/WarmUp";
import { SyncProvider } from "@/lib/sync/provider";

// Everything under (app) needs a signed-in user. The guard renders nothing from the app until auth resolves.
// SyncProvider (TASK-015) runs the sync side effects and sits inside the guard, so it only exists for a signed-in user.
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard>
      <SyncProvider>
        <WarmUp />
        <AppHeader />
        <SyncStatusStrip />
        <PersistenceNotice />
        <main className="mx-auto w-full max-w-2xl px-4 py-6 print:max-w-none print:p-0">{children}</main>
      </SyncProvider>
    </AuthGuard>
  );
}
