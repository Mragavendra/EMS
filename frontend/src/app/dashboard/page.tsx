import type { Metadata } from "next";
import DashboardPage from "@/views/dashboard/dashboard.view";

export const metadata: Metadata = { title: "Dashboard" };

/** Route: /dashboard */
export default function Page() {
  return <DashboardPage />;
}
