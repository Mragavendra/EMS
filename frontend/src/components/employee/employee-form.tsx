"use client";

import { FormEvent, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import type { Department, User, UserRef } from "@/types";
import { PASSWORD_HINT, passwordProblem } from "@/validations/auth/password.validation";
import { Alert, Button, Field, Input, PasswordInput, Select } from "@/components/ui";

interface FormState {
  name: string;
  email: string;
  role: "admin" | "manager" | "employee";
  managerId: string;
  departmentId: string;
  designation: string;
  phone: string;
  joiningDate: string;
  temporaryPassword: string;
  reassignToManagerId: string;
}

/** Admin form to create or edit a manager/employee. */
export function EmployeeForm({ user, onSaved, onCancel }: { user?: User | null; onSaved: (user: User) => void; onCancel: () => void }) {
  const managers = useApi<UserRef[]>("/api/users/managers");
  const departments = useApi<Department[]>("/api/departments");
  const [form, setForm] = useState<FormState>(() => ({
    name: user?.name ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "employee",
    managerId: user?.managerId?._id ?? "",
    departmentId: user?.departmentId?._id ?? "",
    designation: user?.designation ?? "",
    phone: user?.phone ?? "",
    joiningDate: user?.joiningDate?.slice(0, 10) ?? "",
    temporaryPassword: "",
    reassignToManagerId: "",
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const otherManagers = (managers.data ?? []).filter((manager) => manager._id !== user?._id);
  const demotingWithTeam = Boolean(user?.role === "manager" && form.role !== "manager" && (user.teamSize ?? 0) > 0);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      const problem = passwordProblem(form.temporaryPassword);
      if (problem) return setError(`Temporary password: ${problem}`);
    }
    setError("");
    setSaving(true);
    const body: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      role: form.role,
      departmentId: form.departmentId || null,
      designation: form.designation,
      phone: form.phone,
      joiningDate: form.joiningDate || null,
      ...(form.role === "employee" ? { managerId: form.managerId } : {}),
      ...(user ? {} : { temporaryPassword: form.temporaryPassword }),
      ...(demotingWithTeam ? { reassignToManagerId: form.reassignToManagerId } : {}),
    };
    try {
      const saved = await apiFetch<User>(user ? `/api/users/${user._id}` : "/api/users", { method: user ? "PUT" : "POST", body });
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor="u-name">
        <Input id="u-name" required maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field label="Work email" htmlFor="u-email">
        <Input id="u-email" required type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
      </Field>
      <Field label="Role" htmlFor="u-role">
        <Select id="u-role" value={form.role} onChange={(e) => set("role", e.target.value as FormState["role"])}>
          <option value="employee">Employee</option>
          <option value="manager">Manager</option>
          <option value="admin">Administrator</option>
        </Select>
      </Field>
      {form.role === "employee" ? (
        <Field label="Reports to" htmlFor="u-manager">
          <Select id="u-manager" required value={form.managerId} onChange={(e) => set("managerId", e.target.value)}>
            <option value="">Select a manager</option>
            {otherManagers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name}</option>)}
          </Select>
        </Field>
      ) : (
        <div />
      )}
      {demotingWithTeam && (
        <div className="space-y-3 sm:col-span-2">
          <Alert tone="amber">
            {user!.name} manages {user!.teamSize} employee(s). Choose who takes over their team; their open tasks move too.
          </Alert>
          <Field label="Move team to" htmlFor="u-reassign">
            <Select id="u-reassign" required value={form.reassignToManagerId} onChange={(e) => set("reassignToManagerId", e.target.value)}>
              <option value="">Select a manager</option>
              {otherManagers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name}</option>)}
            </Select>
          </Field>
        </div>
      )}
      <Field label="Department" htmlFor="u-dept">
        <Select id="u-dept" value={form.departmentId} onChange={(e) => set("departmentId", e.target.value)}>
          <option value="">No department</option>
          {departments.data?.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
        </Select>
      </Field>
      <Field label="Job title" htmlFor="u-title">
        <Input id="u-title" maxLength={120} placeholder="e.g. Software Engineer" value={form.designation} onChange={(e) => set("designation", e.target.value)} />
      </Field>
      <Field label="Phone" htmlFor="u-phone">
        <Input id="u-phone" type="tel" maxLength={30} value={form.phone} onChange={(e) => set("phone", e.target.value)} />
      </Field>
      <Field label="Joining date" htmlFor="u-joined">
        <Input id="u-joined" type="date" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} />
      </Field>
      {!user && (
        <Field label="Temporary password" htmlFor="u-password" hint={`${PASSWORD_HINT} They'll be asked to change it at first sign-in.`} className="sm:col-span-2">
          <PasswordInput id="u-password" required defaultVisible autoComplete="new-password" value={form.temporaryPassword} onChange={(e) => set("temporaryPassword", e.target.value)} />
        </Field>
      )}
      {form.role === "employee" && managers.data && otherManagers.length === 0 && (
        <div className="sm:col-span-2">
          <Alert tone="amber">Create an active manager first. Every employee needs someone to report to.</Alert>
        </div>
      )}
      {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>{user ? "Save changes" : "Create account"}</Button>
      </div>
    </form>
  );
}
