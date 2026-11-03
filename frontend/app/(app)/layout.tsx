import { AppShell } from "@/components/app-shell";

// proxy.ts already sent visitors without a session cookie to /login.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
