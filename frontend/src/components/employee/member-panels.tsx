"use client";

import Link from "next/link";
import { useApi } from "@/hooks/use-api";
import { capitalize, formatDate, formatDateRange, isOverdue, LEAVE_STATUS_LABEL, localDateKey, STATUS_LABEL } from "@/lib/format";
import type { LeaveRequest, MonthSummary, Paginated, Task } from "@/types";
import { LeavePanel } from "@/components/leave/leave-panel";
import { Alert, Badge, EmptyState, LEAVE_TONE, STATUS_TONE, Spinner, StatCard, cx } from "@/components/ui";

/** A person's open tasks (and recently completed ones), soonest due first. */
export function MemberTasks({ userId }: { userId: string }) {
  const open = useApi<Paginated<Task>>("/api/tasks", { assignedTo: userId, sort: "dueDate", limit: 50 });
  if (open.error) return <Alert>{open.error}</Alert>;
  if (!open.data) return <Spinner label="Loading tasks" />;
  const items = open.data.items;
  const active = items.filter((t) => t.status !== "completed");
  const done = items.filter((t) => t.status === "completed").slice(0, 5);
  const overdue = active.filter((t) => isOverdue(t.dueDate, t.status)).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Open" value={active.length} />
        <StatCard label="In review" value={active.filter((t) => t.status === "in_review").length} tone="info" />
        <StatCard label="Overdue" value={overdue} tone={overdue ? "bad" : "default"} />
      </div>
      {items.length === 0 && <EmptyState title="No tasks yet" />}
      {[["Open", active], ["Recently completed", done]].map(([label, list]) =>
        (list as Task[]).length > 0 ? (
          <div key={label as string}>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">{label as string}</p>
            <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-900 dark:border-zinc-800">
              {(list as Task[]).map((task) => (
                <li key={task._id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <Link href={`/tasks?open=${task._id}`} className="min-w-0 truncate font-medium hover:underline">{task.title}</Link>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={cx("text-xs", isOverdue(task.dueDate, task.status) ? "font-medium text-red-600 dark:text-red-400" : "text-zinc-500")}>
                      {formatDate(task.dueDate)}
                    </span>
                    <Badge tone={STATUS_TONE[task.status]}>{STATUS_LABEL[task.status]}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </div>
  );
}

/** This month's attendance summary with a link to the full calendar. */
export function MemberAttendance({ userId }: { userId: string }) {
  const month = localDateKey().slice(0, 7);
  const data = useApi<{ summary: MonthSummary }>(`/api/attendance/user/${userId}`, { month });
  if (data.error) return <Alert>{data.error}</Alert>;
  if (!data.data) return <Spinner label="Loading attendance" />;
  const s = data.data.summary;
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-500">{formatDate(`${month}-01`, { day: undefined, month: "long" })} so far</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Present" value={`${s.present}/${s.workingDays}`} tone="good" />
        <StatCard label="Late" value={s.late} tone={s.late ? "warn" : "default"} />
        <StatCard label="On leave" value={s.onLeave} tone="info" />
        <StatCard label="Absent" value={s.absent} tone={s.absent ? "bad" : "default"} hint={s.avgWorkedHours ? `Avg ${s.avgWorkedHours}h/day` : undefined} />
      </div>
      <Link href={`/attendance?user=${userId}`} className="inline-block text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
        Open full calendar and corrections →
      </Link>
    </div>
  );
}

/** Balance (with admin adjustments) and this year's requests. */
export function MemberLeave({ userId, canAdjust }: { userId: string; canAdjust: boolean }) {
  const requests = useApi<LeaveRequest[]>(`/api/leave/user/${userId}`);
  return (
    <div className="space-y-5">
      <LeavePanel userId={userId} canAdjust={canAdjust} />
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Requests this year</p>
        {requests.error && <Alert>{requests.error}</Alert>}
        {!requests.data && !requests.error && <Spinner />}
        {requests.data?.length === 0 && <p className="text-sm text-zinc-500">No leave requests this year.</p>}
        <ul className="space-y-2">
          {requests.data?.map((r) => (
            <li key={r._id} className="flex items-center justify-between gap-3 text-sm">
              <span>{capitalize(r.type)} · {formatDateRange(r.startDate, r.endDate)} <span className="text-zinc-500">({r.days}d)</span></span>
              <Badge tone={LEAVE_TONE[r.status]}>{LEAVE_STATUS_LABEL[r.status]}</Badge>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
