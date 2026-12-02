import type { Metadata } from "next";
import DepartmentsPage from "@/views/department/department.view";

export const metadata: Metadata = { title: "Departments" };

/** Route: /departments */
export default function Page() {
  return <DepartmentsPage />;
}
