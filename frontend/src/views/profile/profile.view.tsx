"use client";

import { FormEvent, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { capitalize, formatDate } from "@/lib/format";
import type { User } from "@/types";
import { PASSWORD_HINT, passwordProblem } from "@/validations/auth/password.validation";
import { AvatarUpload } from "@/components/employee/avatar-upload";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import { Alert, Badge, Button, Card, Field, Input, PasswordInput, PageHeader, ROLE_TONE, SectionTitle, Textarea } from "@/components/ui";

function PersonalDetails({ user }: { user: User }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone ?? "",
    address: user.address ?? "",
    dateOfBirth: user.dateOfBirth?.slice(0, 10) ?? "",
    ecName: user.emergencyContact?.name ?? "",
    ecPhone: user.emergencyContact?.phone ?? "",
    ecRelation: user.emergencyContact?.relation ?? "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await apiFetch<User>("/api/auth/me", {
        method: "PATCH",
        body: {
          name: form.name,
          phone: form.phone,
          address: form.address,
          dateOfBirth: form.dateOfBirth || null,
          emergencyContact: { name: form.ecName, phone: form.ecPhone, relation: form.ecRelation },
        },
      });
      setUser(updated);
      toast("Profile saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <SectionTitle>Personal details</SectionTitle>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="p-name"><Input id="p-name" required maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Phone" htmlFor="p-phone"><Input id="p-phone" type="tel" maxLength={30} value={form.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Date of birth" htmlFor="p-dob"><Input id="p-dob" type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} /></Field>
        <div />
        <Field label="Address" htmlFor="p-address" className="sm:col-span-2"><Textarea id="p-address" rows={2} maxLength={500} value={form.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <p className="text-sm font-medium sm:col-span-2">Emergency contact</p>
        <Field label="Name" htmlFor="p-ec-name"><Input id="p-ec-name" maxLength={120} value={form.ecName} onChange={(e) => set("ecName", e.target.value)} /></Field>
        <Field label="Relationship" htmlFor="p-ec-rel"><Input id="p-ec-rel" maxLength={60} value={form.ecRelation} onChange={(e) => set("ecRelation", e.target.value)} /></Field>
        <Field label="Phone" htmlFor="p-ec-phone"><Input id="p-ec-phone" type="tel" maxLength={30} value={form.ecPhone} onChange={(e) => set("ecPhone", e.target.value)} /></Field>
        {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
        <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={saving}>Save details</Button></div>
      </form>
    </Card>
  );
}

function EmailForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      setUser(await apiFetch<User>("/api/auth/me", { method: "PATCH", body: { email, currentPassword } }));
      setCurrentPassword("");
      toast("Email updated");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <SectionTitle>Sign-in email</SectionTitle>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" htmlFor="e-email"><Input id="e-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {email.trim().toLowerCase() !== user.email && (
          <Field label="Current password" htmlFor="e-pw" hint="Required to change your email.">
            <PasswordInput id="e-pw" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={saving} disabled={email.trim().toLowerCase() === user.email}>Update email</Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { setUser, logout } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(next) ?? (next !== again ? "The new passwords don't match." : null);
    if (problem) return setError(problem);
    setSaving(true);
    setError("");
    try {
      setUser(await apiFetch<User>("/api/auth/change-password", { method: "POST", body: { currentPassword: current, newPassword: next } }));
      setCurrent("");
      setNext("");
      setAgain("");
      toast("Password changed. Other devices have been signed out.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function signOutEverywhere() {
    const ok = await confirm({ title: "Sign out everywhere?", message: "You'll be signed out on every device, including this one.", confirmLabel: "Sign out everywhere", danger: true });
    if (!ok) return;
    await apiFetch("/api/auth/logout-all", { method: "POST" }).catch(() => undefined);
    await logout();
  }

  return (
    <Card>
      <SectionTitle>Password & security</SectionTitle>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Current password" htmlFor="pw-current"><PasswordInput id="pw-current" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password" htmlFor="pw-new" hint={PASSWORD_HINT}><PasswordInput id="pw-new" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="Confirm new password" htmlFor="pw-again"><PasswordInput id="pw-again" required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" className="text-red-600 dark:text-red-400" onClick={() => void signOutEverywhere()}>Sign out of all devices</Button>
          <Button type="submit" loading={saving}>Change password</Button>
        </div>
      </form>
    </Card>
  );
}

function ProfileView() {
  const { user, setUser } = useAuth();
  const me = user!;
  return (
    <>
      <PageHeader title="My profile" />
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <AvatarUpload user={me} onChange={setUser}>
              <div>
                <p className="text-xl font-semibold tracking-tight">{me.name}</p>
                <p className="text-sm text-zinc-500">{me.designation || capitalize(me.role)}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Badge tone={ROLE_TONE[me.role]}>{capitalize(me.role)}</Badge>
                  {me.employeeCode && <span className="font-mono text-xs text-zinc-500">{me.employeeCode}</span>}
                </div>
              </div>
            </AvatarUpload>
          </div>
          <dl className="grid grid-cols-3 gap-6 text-sm">
            <div><dt className="text-xs text-zinc-500">Department</dt><dd className="mt-0.5 font-medium">{me.departmentId?.name ?? "—"}</dd></div>
            <div><dt className="text-xs text-zinc-500">Reports to</dt><dd className="mt-0.5 font-medium">{me.managerId?.name ?? "—"}</dd></div>
            <div><dt className="text-xs text-zinc-500">Joined</dt><dd className="mt-0.5 font-medium">{formatDate(me.joiningDate)}</dd></div>
          </dl>
        </div>
        <p className="mt-4 text-xs text-zinc-500">Role, department, manager and job title are managed by your administrator.</p>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><PersonalDetails key={me._id} user={me} /></div>
        <div className="space-y-6">
          <EmailForm key={me.email} user={me} />
          <PasswordForm />
        </div>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileView />
    </ProtectedRoute>
  );
}
