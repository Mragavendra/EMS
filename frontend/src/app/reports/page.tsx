import type { Metadata } from "next";
import ReportsPage from "@/views/report/report.view";

export const metadata: Metadata = { title: "Reports" };

/** Route: /reports */
export default function Page() {
  return <ReportsPage />;
}
