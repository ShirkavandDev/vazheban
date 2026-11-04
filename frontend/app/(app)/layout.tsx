import { AppShell } from "@/components/app-shell";
import { EarlyApi } from "@/lib/preload-api";

// proxy.ts already sent visitors without a session cookie to /login.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EarlyApi paths={["/me"]} />
      <AppShell>{children}</AppShell>
    </>
  );
}
