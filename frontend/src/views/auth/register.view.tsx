import Link from "next/link";
import { AuthCard } from "@/components/layout/auth-layout";

export default function RegisterPage() {
  return (
    <AuthCard title="Accounts are managed by your admin" subtitle="Ask your administrator to create your EMS account. You'll set your own password the first time you sign in.">
      <Link href="/login" className="block rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-indigo-500">
        Go to sign in
      </Link>
    </AuthCard>
  );
}
