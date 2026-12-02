"use client";

import { FormEvent, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { AttendanceRecord } from "@/types";
import { useToast } from "@/components/providers/feedback-provider";
import { Alert, Button, Field, Input, Modal, Textarea } from "@/components/ui";

function hhmm(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Admin/manager form to add, fix or remove one day's attendance for a person. */
export function AttendanceCorrection({
  userId,
  userName,
  date,
  record,
  onClose,
  onSaved,
}: {
  userId: string;
  userName: string;
  date: string;
  record: AttendanceRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [checkIn, setCheckIn] = useState(hhmm(record?.checkIn) || "09:30");
  const [checkOut, setCheckOut] = useState(hhmm(record?.checkOut));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(method: "PUT" | "DELETE") {
    if (reason.trim().length < 3) return setError("Give a reason (at least 3 characters). It's shared with the employee and kept in the audit log.");
    if (method === "PUT" && checkOut && checkOut <= checkIn) return setError("Check-out must be after check-in.");
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/attendance/user/${userId}/${date}`, {
        method,
        body: method === "PUT" ? { checkIn, checkOut: checkOut || null, reason } : { reason },
      });
      toast(method === "PUT" ? "Attendance saved" : "Attendance removed");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send("PUT");
  }

  return (
    <Modal open onClose={onClose} title={`${record ? "Correct" : "Add"} attendance`} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          <strong className="text-zinc-900 dark:text-zinc-100">{userName}</strong> · {formatDate(date, { weekday: "long" })}
        </p>
        {record?.missedCheckout && <Alert tone="amber">This day has no check-out.</Alert>}
        {record?.correctionReason && <p className="text-xs text-zinc-500">Last correction: “{record.correctionReason}”</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Check in" htmlFor="c-in"><Input id="c-in" type="time" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></Field>
          <Field label="Check out" htmlFor="c-out"><Input id="c-out" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} /></Field>
        </div>
        <p className="-mt-2 text-xs text-zinc-500">Times are in company time. Leave check-out empty if unknown.</p>
        <Field label="Reason" htmlFor="c-reason">
          <Textarea id="c-reason" rows={2} maxLength={500} required placeholder="e.g. Forgot to check out; confirmed with manager" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex items-center justify-between gap-2">
          {record ? (
            <Button variant="ghost" className="text-red-600 dark:text-red-400" disabled={busy} onClick={() => void send("DELETE")}>Remove day</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
