"use client";

import { useState } from "react";
import { useApi } from "@/hooks/use-api";
import { capitalize, localDateKey } from "@/lib/format";
import type { Holiday } from "@/types";
import { Alert, Card, EmptyState, Input, SkeletonRows, cx } from "@/components/ui";

interface Entry {
  _id: string;
  user: { _id: string; name: string; designation?: string };
  startDate: string;
  endDate: string;
  status: "approved" | "pending";
  days: number;
  type: string | null;
}

const TYPE_COLOR: Record<string, string> = {
  casual: "bg-sky-500",
  sick: "bg-rose-500",
  earned: "bg-emerald-500",
  unpaid: "bg-zinc-500",
};

/** Who's off when: one row per person, one column per day of the month. */
export function TeamCalendar() {
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const data = useApi<{ month: string; holidays: Holiday[]; entries: Entry[] }>("/api/leave/calendar", { month });
  const [year, mon] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const today = localDateKey();
  const holidays = new Map((data.data?.holidays ?? []).map((h) => [h.date, h.name]));

  const people = new Map<string, { name: string; entries: Entry[] }>();
  for (const entry of data.data?.entries ?? []) {
    const row = people.get(entry.user._id) ?? { name: entry.user.name, entries: [] };
    row.entries.push(entry);
    people.set(entry.user._id, row);
  }
  const rows = [...people.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input type="month" aria-label="Month" className="w-auto" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <div className="flex flex-wrap gap-3 text-xs text-zinc-500">
          {Object.entries(TYPE_COLOR).map(([type, color]) => (
            <span key={type} className="flex items-center gap-1.5"><span className={cx("size-2.5 rounded-sm", color)} />{capitalize(type)}</span>
          ))}
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-indigo-400" />Away</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-zinc-500" />Pending</span>
        </div>
      </div>
      {data.error && <Alert>{data.error}</Alert>}
      <Card padded={false}>
        {!data.data && !data.error && <SkeletonRows rows={4} />}
        {data.data && rows.length === 0 && <EmptyState title="Nobody is off this month" />}
        {data.data && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs" style={{ minWidth: 160 + daysInMonth * 26 }}>
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-40 bg-white px-3 py-2 text-left font-medium text-zinc-500 dark:bg-zinc-950">Person</th>
                  {days.map((day) => {
                    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
                    return (
                      <th
                        key={day}
                        title={holidays.get(day)}
                        className={cx(
                          "w-[26px] py-2 text-center font-medium",
                          weekday === 0 || weekday === 6 ? "text-zinc-300 dark:text-zinc-700" : "text-zinc-500",
                          holidays.has(day) && "text-purple-600 dark:text-purple-400",
                          day === today && "text-indigo-600 dark:text-indigo-400",
                        )}
                      >
                        {Number(day.slice(8))}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map(([id, row]) => (
                  <tr key={id} className="border-t border-zinc-100 dark:border-zinc-900">
                    <td className="sticky left-0 z-10 truncate bg-white px-3 py-2 font-medium dark:bg-zinc-950">{row.name}</td>
                    {days.map((day) => {
                      const entry = row.entries.find((e) => e.startDate <= day && e.endDate >= day);
                      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
                      const off = weekday === 0 || weekday === 6 || holidays.has(day);
                      return (
                        <td key={day} className="p-0.5">
                          {entry && !off && (
                            <div
                              title={`${row.name}: ${entry.type ? capitalize(entry.type) : "Away"}${entry.status === "pending" ? " (pending)" : ""}`}
                              className={cx(
                                "h-5 rounded-sm",
                                entry.status === "pending"
                                  ? "border border-dashed border-zinc-500 bg-transparent"
                                  : entry.type ? TYPE_COLOR[entry.type] : "bg-indigo-400",
                              )}
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
