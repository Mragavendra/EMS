import type { Metadata } from "next";
import ChangePasswordPage from "@/views/auth/change-password.view";

export const metadata: Metadata = { title: "Set your password" };

/** Route: /change-password */
export default function Page() {
  return <ChangePasswordPage />;
}
