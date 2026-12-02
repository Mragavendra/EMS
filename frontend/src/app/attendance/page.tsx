import type { Metadata } from "next";
import AttendancePage from "@/views/attendance/attendance.view";

export const metadata: Metadata = { title: "Attendance" };

/** Route: /attendance */
export default function Page() {
  return <AttendancePage />;
}
