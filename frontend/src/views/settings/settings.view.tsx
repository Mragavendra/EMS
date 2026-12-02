"use client";

import { FormEvent, useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import type { CompanySettings } from "@/types";
import { useToast } from "@/components/providers/feedback-provider";
import { Alert, Button, Card, Field, Input, PageHeader, SectionTitle, SkeletonRows, cx } from "@/components/ui";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function timezones(current: string) {
  const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

function SettingsForm({ initial, onSaved }: { initial: CompanySettings; onSaved: (s: CompanySettings) => void }) {
  const toast = useToast();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof CompanySettings>(key: K, value: CompanySettings[K]) => setForm((current) => ({ ...current, [key]: value }));
  const setAllowance = (type: keyof CompanySettings["leaveAllowance"], value: string) =>
    set("leaveAllowance", { ...form.leaveAllowance, [type]: Number(value) });

  function toggleDay(day: number) {
    set("weekendDays", form.weekendDays.includes(day) ? form.weekendDays.filter((d) => d !== day) : [...form.weekendDays, day].sort());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await apiFetch<CompanySettings>("/api/settings", { method: "PUT", body: form });
      onSaved(saved);
      setForm(saved);
      toast("Settings saved. They apply immediately.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <SectionTitle>Company</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="s-name" hint="Shown in the sidebar.">
            <Input id="s-name" required maxLength={80} value={form.companyName} onChange={(e) => set("companyName", e.target.value)} />
          </Field>
          <Field label="Timezone" htmlFor="s-tz" hint="Used for attendance days, late check-ins and due dates.">
            <Input id="s-tz" list="tz-list" required value={form.timezone} onChange={(e) => set("timezone", e.target.value)} />
            <datalist id="tz-list">{timezones(form.timezone).map((tz) => <option key={tz} value={tz} />)}</datalist>
          </Field>
        </div>
      </Card>

      <Card>
        <SectionTitle>Working hours</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Work starts at" htmlFor="s-start" hint="Check-ins after this time are marked late.">
            <Input id="s-start" type="time" required value={form.workStart} onChange={(e) => set("workStart", e.target.value)} />
          </Field>
          <div>
            <p className="mb-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Weekend days</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Weekend days">
              {DAYS.map((label, day) => {
                const on = form.weekendDays.includes(day);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(day)}
                    className={cx(
                      "rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-inset",
                      on ? "bg-indigo-600 text-white ring-indigo-600" : "ring-zinc-300 hover:bg-zinc-50 dark:ring-zinc-700 dark:hover:bg-zinc-900",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-zinc-500">Not counted as working days for leave or absence.</p>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle>Leave policy</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-3">
          {(["casual", "sick", "earned"] as const).map((type) => (
            <Field key={type} label={`${type[0].toUpperCase()}${type.slice(1)} days per year`} htmlFor={`s-${type}`}>
              <Input id={`s-${type}`} type="number" min={0} max={365} required value={form.leaveAllowance[type]} onChange={(e) => setAllowance(type, e.target.value)} />
            </Field>
          ))}
          <Field label="Earned leave carried forward (max days)" htmlFor="s-carry" hint="Unused earned leave moved into next year. 0 turns it off.">
            <Input id="s-carry" type="number" min={0} max={365} value={form.earnedCarryForwardMax} onChange={(e) => set("earnedCarryForwardMax", Number(e.target.value))} />
          </Field>
          <label className="flex items-start gap-2 pt-7 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-0.5 size-4 accent-indigo-600" checked={form.prorateNewJoiners} onChange={(e) => set("prorateNewJoiners", e.target.checked)} />
            <span>
              Reduce the first-year allowance for people who join mid-year
              <span className="block text-xs text-zinc-500">Based on the joining date in their profile. Someone joining in July gets half.</span>
            </span>
          </label>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>Save settings</Button>
      </div>
    </form>
  );
}

function SettingsView() {
  const settings = useApi<CompanySettings>("/api/settings");
  return (
    <>
      <PageHeader title="Settings" description="Company-wide rules for attendance and leave. Changes are recorded in the audit log." />
      {settings.error && <Alert>{settings.error}</Alert>}
      {!settings.data && !settings.error && <SkeletonRows rows={6} />}
      {settings.data && <SettingsForm initial={settings.data} onSaved={(s) => settings.setData(s)} />}
    </>
  );
}

export default function SettingsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <SettingsView />
    </ProtectedRoute>
  );
}
