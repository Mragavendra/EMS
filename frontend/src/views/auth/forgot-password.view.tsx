"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { AuthCard } from "@/components/layout/auth-layout";
import { Alert, Button, Field, Input } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/forgot-password", { method: "POST", body: { email } });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your work email and we'll send you a link to set a new password."
      footer={<Link href="/login" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">Back to sign in</Link>}
    >
      {sent ? (
        <Alert tone="green">
          If an account exists for <strong>{email}</strong>, a reset link is on its way. It expires in 30 minutes.
        </Alert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={submitting} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthCard>
  );
}
