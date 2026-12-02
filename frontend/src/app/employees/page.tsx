import type { Metadata } from "next";
import EmployeesPage from "@/views/employee/employee.view";

export const metadata: Metadata = { title: "Employees" };

/** Route: /employees */
export default function Page() {
  return <EmployeesPage />;
}
