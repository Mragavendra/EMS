"use client";

import { FormEvent, useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { formatDate, localDateKey } from "@/lib/format";
import type { Holiday } from "@/types";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, SkeletonRows, cx } from "@/components/ui";

function HolidaysView() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = user!.role === "admin";
  const thisYear = Number(localDateKey().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const holidays = useApi<Holiday[]>("/api/holidays", { year });
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const today = localDateKey();

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/holidays", { method: "POST", body: { date, name } });
      toast("Holiday added");
      setDate("");
      setName("");
      if (Number(date.slice(0, 4)) !== year) setYear(Number(date.slice(0, 4)));
      else void holidays.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(holiday: Holiday) {
    if (!(await confirm({ title: `Remove ${holiday.name}?`, confirmLabel: "Remove", danger: true }))) return;
    try {
      await apiFetch(`/api/holidays/${holiday._id}`, { method: "DELETE" });
      toast("Holiday removed");
      void holidays.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Holidays"
        description="Company holidays. They're excluded when counting leave days and attendance."
        actions={
          <Select aria-label="Year" className="w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
        }
      />
      {isAdmin && (
        <Card>
          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <Field label="Date" htmlFor="h-date">
              <Input id="h-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Name" htmlFor="h-name" className="min-w-56 flex-1">
              <Input id="h-name" required maxLength={120} placeholder="e.g. Independence Day" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Button type="submit" loading={saving}>Add holiday</Button>
          </form>
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        </Card>
      )}
      <Card padded={false}>
        {holidays.error && <div className="p-4"><Alert>{holidays.error}</Alert></div>}
        {holidays.loading && !holidays.data && <SkeletonRows rows={4} />}
        {holidays.data?.length === 0 && <EmptyState title={`No holidays in ${year}`} description={isAdmin ? "Add your company's holidays above." : "Your administrator hasn't added any yet."} />}
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {holidays.data?.map((holiday) => {
            const past = holiday.date < today;
            return (
              <li key={holiday._id} className={cx("flex items-center justify-between gap-4 px-5 py-3", past && "opacity-60")}>
                <div className="flex items-center gap-4">
                  <div className="w-14 rounded-xl border border-zinc-200/80 py-1 text-center dark:border-zinc-800">
                    <p className="text-[10px] font-semibold uppercase text-indigo-600 dark:text-indigo-400">{formatDate(holiday.date, { month: "short", day: undefined, year: undefined })}</p>
                    <p className="text-lg font-semibold leading-tight">{holiday.date.slice(8)}</p>
                  </div>
                  <div>
                    <p className="font-medium">{holiday.name}</p>
                    <p className="text-xs text-zinc-500">{formatDate(holiday.date, { weekday: "long" })}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {holiday.date === today && <Badge tone="green">Today</Badge>}
                  {isAdmin && <Button size="sm" variant="ghost" className="text-red-600 dark:text-red-400" onClick={() => void remove(holiday)}>Remove</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

export default function HolidaysPage() {
  return (
    <ProtectedRoute>
      <HolidaysView />
    </ProtectedRoute>
  );
}
