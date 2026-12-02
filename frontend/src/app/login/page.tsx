import type { Metadata } from "next";
import LoginPage from "@/views/auth/login.view";

export const metadata: Metadata = { title: "Sign in" };

/** Route: /login */
export default function Page() {
  return <LoginPage />;
}
