import type { Metadata } from "next";
import ForgotPasswordPage from "@/views/auth/forgot-password.view";

export const metadata: Metadata = { title: "Forgot password" };

/** Route: /forgot-password */
export default function Page() {
  return <ForgotPasswordPage />;
}
