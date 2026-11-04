import { EarlyApi } from "@/lib/preload-api";

// The page is a client component; this server layout only starts its data early.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EarlyApi paths={["/stats/overview"]} />
      {children}
    </>
  );
}
