"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useToast } from "@/components/providers/feedback-provider";
import {
  Alert, Avatar, Badge, Button, Card, Drawer, Field, PasswordInput, ROLE_TONE, Select, Spinner, Tabs,
} from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { capitalize, formatDate, formatDateTime } from "@/lib/format";
import type { User, UserRef } from "@/types";
import { PASSWORD_HINT, passwordProblem } from "@/validations/auth/password.validation";
import { AvatarUpload } from "./avatar-upload";
import { MemberAttendance, MemberLeave, MemberTasks } from "./member-panels";
import { EmployeeForm } from "./employee-form";

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm">{value || "—"}</dd>
    </div>
  );
}

/** Side panel for one person: profile, tasks, attendance and leave, plus admin actions. */
export function EmployeeDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const isAdmin = me!.role === "admin";
  const detail = useApi<User>(`/api/users/${id}`);
  const managers = useApi<UserRef[]>(isAdmin ? "/api/users/managers" : null);
  const [mode, setMode] = useState<"view" | "edit" | "deactivate" | "password">("view");
  const [tab, setTab] = useState<"profile" | "tasks" | "attendance" | "leave">("profile");
  const [reassignTo, setReassignTo] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const person = detail.data;

  async function setActive(isActive: boolean) {
    setBusy(true);
    setError("");
    try {
      const updated = await apiFetch<User>(`/api/users/${id}/status`, {
        method: "PATCH",
        body: { isActive, ...(reassignTo ? { reassignToManagerId: reassignTo } : {}) },
      });
      detail.setData({ ...updated, teamSize: isActive ? person?.teamSize : 0 });
      toast(isActive ? "Account activated" : "Account deactivated");
      setMode("view");
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(tempPassword);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/users/${id}/reset-password`, { method: "POST", body: { temporaryPassword: tempPassword } });
      toast("Temporary password set. Share it with them securely.");
      setTempPassword("");
      setMode("view");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer open onClose={onClose} title={mode === "edit" ? "Edit employee" : person?.name ?? "Employee"}>
      {detail.error && <Alert>{detail.error}</Alert>}
      {!person && !detail.error && <Spinner label="Loading" />}
      {person && mode === "edit" && (
        <EmployeeForm
          user={person}
          onCancel={() => setMode("view")}
          onSaved={(saved) => {
            toast("Changes saved");
            setMode("view");
            void detail.reload();
            onChanged();
            void saved;
          }}
        />
      )}
      {person && mode !== "edit" && (
        <div className="space-y-6">
          {(() => {
            const header = (
              <div className="min-w-0">
                <p className="text-lg font-semibold">{person.name}</p>
                <p className="truncate text-sm text-zinc-500">{person.designation || capitalize(person.role)} · {person.email}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone={ROLE_TONE[person.role]}>{capitalize(person.role)}</Badge>
                  <Badge tone={person.isActive ? "green" : "gray"}>{person.isActive ? "Active" : "Inactive"}</Badge>
                  {person.mustChangePassword && <Badge tone="amber">Awaiting first sign-in</Badge>}
                </div>
              </div>
            );
            return isAdmin || person._id === me!._id ? (
              <AvatarUpload user={person} size="lg" onChange={(updated) => { detail.setData({ ...updated, teamSize: person.teamSize }); onChanged(); }}>
                {header}
              </AvatarUpload>
            ) : (
              <div className="flex items-center gap-4">
                <Avatar name={person.name} src={person.avatarUrl} size="lg" />
                {header}
              </div>
            );
          })()}

          {person.role !== "admin" && mode === "view" && (
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[{ value: "profile", label: "Profile" }, { value: "tasks", label: "Tasks" }, { value: "attendance", label: "Attendance" }, { value: "leave", label: "Leave" }]}
            />
          )}
          {tab === "tasks" && mode === "view" && <MemberTasks userId={person._id} />}
          {tab === "attendance" && mode === "view" && <MemberAttendance userId={person._id} />}
          {tab === "leave" && mode === "view" && <MemberLeave userId={person._id} canAdjust={isAdmin} />}

          {(tab === "profile" || mode !== "view" || person.role === "admin") && (<>
          <dl className="grid grid-cols-2 gap-5">
            <Detail label="Employee ID" value={person.employeeCode} />
            <Detail label="Department" value={person.departmentId?.name} />
            <Detail label="Reports to" value={person.managerId?.name} />
            {person.role === "manager" && <Detail label="Team size" value={String(person.teamSize ?? 0)} />}
            <Detail label="Phone" value={person.phone} />
            <Detail label="Joined" value={formatDate(person.joiningDate)} />
            <Detail label="Last sign-in" value={person.lastLoginAt ? formatDateTime(person.lastLoginAt) : "Never"} />
            <Detail
              label="Emergency contact"
              value={person.emergencyContact?.name ? `${person.emergencyContact.name}${person.emergencyContact.relation ? ` (${person.emergencyContact.relation})` : ""} ${person.emergencyContact.phone ?? ""}` : null}
            />
          </dl>

          <div className="flex flex-wrap gap-2">
            <Link href={`/attendance?user=${person._id}`} className="inline-flex items-center rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900">
              View attendance
            </Link>
            {isAdmin && person._id !== me!._id && (
              <>
                <Button size="sm" variant="secondary" onClick={() => { setError(""); setMode("edit"); }}>Edit details</Button>
                <Button size="sm" variant="secondary" onClick={() => { setError(""); setMode("password"); }}>Reset password</Button>
                {person.isActive ? (
                  <Button size="sm" variant="ghost" className="text-red-600 dark:text-red-400" onClick={() => { setError(""); setMode("deactivate"); }}>
                    Deactivate
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" loading={busy} onClick={() => void setActive(true)}>Activate</Button>
                )}
              </>
            )}
          </div>

          {mode === "deactivate" && (
            <Card className="space-y-3 border-red-200 dark:border-red-900">
              <p className="text-sm">
                <strong>{person.name}</strong> will be signed out immediately and won&apos;t be able to sign in. Their history is kept and you can reactivate them later.
              </p>
              {person.role === "manager" && (person.teamSize ?? 0) > 0 && (
                <Field label={`Move their ${person.teamSize} employee(s) and open tasks to`} htmlFor="reassign">
                  <Select id="reassign" required value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
                    <option value="">Select a manager</option>
                    {managers.data?.filter((m) => m._id !== person._id).map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
                  </Select>
                </Field>
              )}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setMode("view")}>Cancel</Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={busy}
                  disabled={person.role === "manager" && (person.teamSize ?? 0) > 0 && !reassignTo}
                  onClick={() => void setActive(false)}
                >
                  Deactivate
                </Button>
              </div>
            </Card>
          )}

          {mode === "password" && (
            <Card>
              <form onSubmit={resetPassword} className="space-y-3">
                <Field label="New temporary password" htmlFor="temp" hint={`${PASSWORD_HINT} They'll be signed out everywhere and must change it at next sign-in.`}>
                  <PasswordInput id="temp" defaultVisible autoComplete="new-password" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setMode("view")}>Cancel</Button>
                  <Button size="sm" type="submit" loading={busy}>Set password</Button>
                </div>
              </form>
            </Card>
          )}
          {error && <Alert>{error}</Alert>}
          </>)}
        </div>
      )}
    </Drawer>
  );
}
