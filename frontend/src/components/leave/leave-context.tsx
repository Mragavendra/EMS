"use client";

import { useApi } from "@/hooks/use-api";
import { capitalize, formatDateRange, LEAVE_STATUS_LABEL } from "@/lib/format";
import type { LeaveBalance, LeaveRequest } from "@/types";
import { Alert, Badge, LEAVE_TONE, Spinner } from "@/components/ui";

interface Context {
  balances: LeaveBalance[];
  overlapping: (Omit<LeaveRequest, "userId"> & { userId: { _id: string; name: string; designation?: string } })[];
  history: LeaveRequest[];
  teamSize: number;
}

/** Balance, overlapping team leave and recent history, shown before approving a request. */
export function LeaveContext({ request }: { request: LeaveRequest }) {
  const context = useApi<Context>(`/api/leave/${request._id}/context`);
  if (context.error) return <Alert>{context.error}</Alert>;
  if (!context.data) return <Spinner label="Loading details" />;
  const { balances, overlapping, history, teamSize } = context.data;
  const balance = balances.find((b) => b.type === request.type);
  const away = new Set(overlapping.map((o) => o.userId._id)).size;

  return (
    <div className="grid gap-4 rounded-lg bg-zinc-50 p-4 text-sm sm:grid-cols-3 dark:bg-zinc-900/60">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{capitalize(request.type)} balance</p>
        {balance?.remaining === null || !balance ? (
          <p className="mt-1">Unpaid leave has no limit · {balance?.used ?? 0} taken this year</p>
        ) : (
          <p className="mt-1">
            <strong className={balance.remaining < 0 ? "text-red-600" : ""}>{balance.remaining}</strong> of {balance.allowance} left
            {balance.pending > 0 && <span className="text-zinc-500"> (incl. {balance.pending} pending)</span>}
          </p>
        )}
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Also away then</p>
        {overlapping.length === 0 ? (
          <p className="mt-1 text-emerald-700 dark:text-emerald-400">Nobody else on the team</p>
        ) : (
          <>
            <p className={away / teamSize >= 0.3 ? "mt-1 font-medium text-amber-700 dark:text-amber-400" : "mt-1"}>
              {away} of {teamSize} people
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              {overlapping.map((o) => (
                <li key={o._id}>
                  {o.userId.name}: {formatDateRange(o.startDate, o.endDate)}{o.status === "pending" && " (pending)"}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Recent requests</p>
        {history.length === 0 ? (
          <p className="mt-1 text-zinc-500">None</p>
        ) : (
          <ul className="mt-1 space-y-1 text-xs">
            {history.map((h) => (
              <li key={h._id} className="flex items-center gap-2">
                <Badge tone={LEAVE_TONE[h.status]}>{LEAVE_STATUS_LABEL[h.status]}</Badge>
                <span className="text-zinc-600 dark:text-zinc-400">{capitalize(h.type)} · {formatDateRange(h.startDate, h.endDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
