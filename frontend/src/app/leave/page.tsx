import type { Metadata } from "next";
import LeavePage from "@/views/leave/leave.view";

export const metadata: Metadata = { title: "Leave" };

/** Route: /leave */
export default function Page() {
  return <LeavePage />;
}
