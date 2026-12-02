import type { Metadata } from "next";
import AuditPage from "@/views/audit/audit.view";

export const metadata: Metadata = { title: "Audit log" };

/** Route: /audit */
export default function Page() {
  return <AuditPage />;
}
