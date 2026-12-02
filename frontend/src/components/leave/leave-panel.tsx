"use client";

import { FormEvent, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { formatDate, localDateKey } from "@/lib/format";
import type { LeaveBalance } from "@/types";
import { LeaveBalances } from "./leave-balances";
import { useToast } from "@/components/providers/feedback-provider";
import { Alert, Button, Card, Field, Input, Select, SectionTitle, Spinner } from "@/components/ui";

interface Adjustment {
  _id: string;
  type: string;
  days: number;
  reason: string;
  createdBy: { name: string } | null;
  createdAt: string;
}

/** Leave balance for one person, with admin adjustments. */
export function LeavePanel({ userId, canAdjust }: { userId: string; canAdjust: boolean }) {
  const toast = useToast();
  const thisYear = Number(localDateKey().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const balance = useApi<{ balances: LeaveBalance[] }>("/api/leave/balance", { userId, year });
  const history = useApi<Adjustment[]>(canAdjust ? "/api/leave/adjustments" : null, { userId, year });
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("earned");
  const [days, setDays] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch<{ balances: LeaveBalance[] }>("/api/leave/adjustments", {
        method: "POST",
        body: { userId, year, type, days: Number(days), reason },
      });
      balance.setData({ balances: res.balances });
      void history.reload();
      setOpen(false);
      setReason("");
      toast("Leave balance adjusted");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <SectionTitle
        action={
          <div className="flex items-center gap-2">
            <Select aria-label="Year" className="w-auto py-1 text-xs" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
            {canAdjust && !open && <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Adjust</Button>}
          </div>
        }
      >
        Leave balance
      </SectionTitle>
      {balance.error && <Alert>{balance.error}</Alert>}
      {!balance.data && !balance.error && <Spinner />}
      {balance.data && <LeaveBalances balances={balance.data.balances} compact />}

      {open && (
        <Card>
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
            <Field label="Type" htmlFor="adj-type">
              <Select id="adj-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="earned">Earned</option>
                <option value="casual">Casual</option>
                <option value="sick">Sick</option>
              </Select>
            </Field>
            <Field label="Days" htmlFor="adj-days" hint="Negative to remove days.">
              <Input id="adj-days" type="number" step="0.5" min={-365} max={365} required value={days} onChange={(e) => setDays(e.target.value)} />
            </Field>
            <Field label="Reason" htmlFor="adj-reason" className="sm:col-span-3">
              <Input id="adj-reason" required minLength={3} maxLength={500} placeholder="e.g. Compensation for weekend work" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            {error && <div className="sm:col-span-3"><Alert>{error}</Alert></div>}
            <div className="flex justify-end gap-2 sm:col-span-3">
              <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" loading={saving}>Apply</Button>
            </div>
          </form>
        </Card>
      )}

      {canAdjust && history.data && history.data.length > 0 && (
        <ul className="space-y-1 text-xs text-zinc-500">
          {history.data.map((a) => (
            <li key={a._id}>
              <span className={a.days > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                {a.days > 0 ? "+" : ""}{a.days} {a.type}
              </span>{" "}
              · {a.reason} · {a.createdBy?.name ?? "Admin"}, {formatDate(a.createdAt)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
