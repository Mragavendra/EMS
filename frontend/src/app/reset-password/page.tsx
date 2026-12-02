import type { Metadata } from "next";
import ResetPasswordPage from "@/views/auth/reset-password.view";

export const metadata: Metadata = { title: "Reset password" };

/** Route: /reset-password */
export default function Page() {
  return <ResetPasswordPage />;
}
