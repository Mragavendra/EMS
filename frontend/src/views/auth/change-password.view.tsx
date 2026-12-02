"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ProtectedRoute } from "@/components/layout/protected-route";
import type { User } from "@/types";
import { AuthCard } from "@/components/layout/auth-layout";
import { PASSWORD_HINT, passwordProblem } from "@/validations/auth/password.validation";
import { Alert, Button, Field, PasswordInput } from "@/components/ui";
import { useToast } from "@/components/providers/feedback-provider";

function ChangePasswordForm() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(next) ?? (next !== confirm ? "The new passwords don't match." : null);
    if (problem) return setError(problem);
    setError("");
    setSubmitting(true);
    try {
      const updated = await apiFetch<User>("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      setUser(updated);
      toast("Password updated");
      router.replace("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Set your password"
      subtitle={
        user?.mustChangePassword
          ? "For your security, replace the temporary password your administrator gave you."
          : "Choose a new password."
      }
      footer={
        <button type="button" onClick={() => void logout()} className="font-medium text-zinc-600 hover:underline dark:text-zinc-400">
          Sign out
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={user?.mustChangePassword ? "Temporary password" : "Current password"} htmlFor="current">
          <PasswordInput id="current" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password" htmlFor="new" hint={PASSWORD_HINT}>
          <PasswordInput id="new" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm">
          <PasswordInput id="confirm" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" loading={submitting} className="w-full">Save new password</Button>
      </form>
    </AuthCard>
  );
}

export default function ChangePasswordPage() {
  return (
    <ProtectedRoute bare>
      <ChangePasswordForm />
    </ProtectedRoute>
  );
}
