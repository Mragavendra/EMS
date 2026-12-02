import type { Metadata } from "next";
import RegisterPage from "@/views/auth/register.view";

export const metadata: Metadata = { title: "Accounts" };

/** Route: /register */
export default function Page() {
  return <RegisterPage />;
}
