"use client";

import { useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { formatMinutes, formatTime } from "@/lib/format";
import type { AttendanceRecord } from "@/types";
import { useToast } from "@/components/providers/feedback-provider";
import { Icon } from "@/components/ui/icons";
import { Badge, Button, Card, cx } from "@/components/ui";

/** Minutes since check-in, refreshed every 30 seconds while the day is open. */
function useElapsed(record: AttendanceRecord | null) {
  const open = Boolean(record && !record.checkOut);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [open]);
  if (!record || record.checkOut || now === null) return null;
  return Math.max(0, Math.round((now - new Date(record.checkIn).getTime()) / 60000));
}

/** Today's check-in / check-out card. */
export function AttendanceWidget({
  record,
  workStart,
  onChange,
}: {
  record: AttendanceRecord | null;
  workStart: string;
  onChange: (record: AttendanceRecord) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const elapsed = useElapsed(record);
  const state = !record ? "out" : record.checkOut ? "done" : "in";

  async function act(action: "check-in" | "check-out") {
    setBusy(true);
    try {
      const updated = await apiFetch<AttendanceRecord>(`/api/attendance/${action}`, { method: "POST" });
      onChange(updated);
      toast(action === "check-in" ? "Checked in. Have a great day!" : "Checked out. See you tomorrow!");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  const tiles = [
    { label: "Checked in", value: record ? formatTime(record.checkIn) : "—" },
    { label: "Checked out", value: record?.checkOut ? formatTime(record.checkOut) : "—" },
    { label: state === "in" ? "Working for" : "Worked", value: state === "in" ? formatMinutes(elapsed) : formatMinutes(record?.workedMinutes) },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-5">
        <div className="flex min-w-56 flex-1 items-center gap-4">
          <span
            className={cx(
              "relative flex size-12 shrink-0 items-center justify-center rounded-2xl",
              state === "in" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
              state === "out" && "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400",
              state === "done" && "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
            )}
          >
            <Icon name={state === "done" ? "check" : "clock"} className="size-6" />
            {state === "in" && (
              <span className="absolute -right-0.5 -top-0.5 flex size-3">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
              </span>
            )}
          </span>
          <div>
            <p className="font-semibold tracking-tight text-zinc-900 dark:text-white">
              {state === "out" ? "You haven't checked in yet" : state === "in" ? "You're checked in" : "Done for today"}
            </p>
            <p className="mt-0.5 flex items-center gap-2 text-sm text-zinc-500">
              {state === "out" ? `Work starts at ${workStart}` : state === "in" ? "Don't forget to check out" : "Nice work today"}
              {record?.isLate && <Badge tone="amber">Late</Badge>}
            </p>
          </div>
        </div>

        <div className="grid flex-[2] grid-cols-3 gap-2 max-sm:w-full">
          {tiles.map((tile) => (
            <div key={tile.label} className="rounded-xl bg-zinc-50 px-3.5 py-2.5 dark:bg-zinc-800/50">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{tile.label}</p>
              <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900 dark:text-white">{tile.value}</p>
            </div>
          ))}
        </div>

        <div className="max-sm:w-full">
          {state === "out" && <Button className="w-full" icon="arrowRight" loading={busy} onClick={() => void act("check-in")}>Check in</Button>}
          {state === "in" && <Button className="w-full" variant="secondary" icon="logout" loading={busy} onClick={() => void act("check-out")}>Check out</Button>}
        </div>
      </div>
    </Card>
  );
}
