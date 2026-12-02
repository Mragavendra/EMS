"use client";

import Link from "next/link";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import { formatDate, formatDateRange, capitalize, timeAgo } from "@/lib/format";
import type { AttendanceRecord, AuditEntry, Holiday, LeaveBalance, LeaveRequest, TaskSummary } from "@/types";
import { AttendanceWidget } from "@/components/attendance/attendance-widget";
import { Icon, IconName } from "@/components/ui/icons";
import { LeaveBalances } from "@/components/leave/leave-balances";
import { Alert, Badge, Card, LEAVE_TONE, SectionTitle, Skeleton, StatCard } from "@/components/ui";

interface Personal {
  tasks: TaskSummary;
  attendance: { date: string; workStart: string; record: AttendanceRecord | null };
  leaveBalances: LeaveBalance[];
  upcomingLeave: LeaveRequest[];
  upcomingHolidays: Holiday[];
}

type DashboardData =
  | {
      role: "admin";
      people: { managers: number; employees: number; inactive: number; departments: number };
      tasks: TaskSummary;
      attendanceToday: { people: number; present: number; late: number; onLeave: number };
      pendingLeave: number;
      upcomingHolidays: Holiday[];
      recentActivity: AuditEntry[];
    }
  | ({ role: "employee" } & Personal)
  | ({
      role: "manager";
      team: {
        size: number;
        present: number;
        late: number;
        onLeave: number;
        pendingApprovals: number;
        leaveSoon: (Omit<LeaveRequest, "userId"> & { userId: { _id: string; name: string } })[];
      };
    } & Personal);

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function TaskStats({ tasks, scope }: { tasks: TaskSummary; scope: string }) {
  return (
    <section>
      <SectionTitle action={<Link href="/tasks" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">View tasks</Link>}>
        {scope}
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Open" icon="tasks" value={tasks.pending + tasks.inProgress + tasks.inReview} />
        <StatCard label="In progress" icon="flame" value={tasks.inProgress} tone="info" />
        <StatCard label="In review" icon="eye" value={tasks.inReview} tone={tasks.inReview ? "warn" : "default"} />
        <StatCard label="Completed" icon="check" value={tasks.completed} tone="good" />
        <StatCard label="Due today" icon="clock" value={tasks.dueToday} tone={tasks.dueToday ? "warn" : "default"} />
        <StatCard label="Overdue" icon="alert" value={tasks.overdue} tone={tasks.overdue ? "bad" : "default"} />
      </div>
    </section>
  );
}

function Holidays({ holidays }: { holidays: Holiday[] }) {
  return (
    <Card>
      <SectionTitle action={<Link href="/holidays" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">All</Link>}>
        Upcoming holidays
      </SectionTitle>
      {holidays.length === 0 ? (
        <p className="text-sm text-zinc-500">No upcoming holidays have been added.</p>
      ) : (
        <ul className="space-y-2">
          {holidays.map((holiday) => (
            <li key={holiday._id} className="flex justify-between gap-3 text-sm">
              <span>{holiday.name}</span>
              <span className="text-zinc-500">{formatDate(holiday.date, { weekday: "short" })}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PersonalPanels({ data, onAttendance }: { data: Personal; onAttendance: (record: AttendanceRecord) => void }) {
  return (
    <>
      <AttendanceWidget record={data.attendance.record} workStart={data.attendance.workStart} onChange={onAttendance} />
      <section>
        <SectionTitle action={<Link href="/leave" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Request leave</Link>}>
          My leave balance
        </SectionTitle>
        <LeaveBalances balances={data.leaveBalances} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>My upcoming leave</SectionTitle>
          {data.upcomingLeave.length === 0 ? (
            <p className="text-sm text-zinc-500">No upcoming leave.</p>
          ) : (
            <ul className="space-y-2">
              {data.upcomingLeave.map((leave) => (
                <li key={leave._id} className="flex items-center justify-between gap-3 text-sm">
                  <span>{capitalize(leave.type)} · {formatDateRange(leave.startDate, leave.endDate)}</span>
                  <Badge tone={LEAVE_TONE[leave.status]}>{capitalize(leave.status)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Holidays holidays={data.upcomingHolidays} />
      </div>
    </>
  );
}

function WelcomeBanner({ name, role }: { name: string; role: string }) {
  const actions: { href: string; label: string; icon: IconName }[] =
    role === "admin"
      ? [{ href: "/employees", label: "Add people", icon: "users" }, { href: "/reports", label: "Reports", icon: "chart" }, { href: "/settings", label: "Settings", icon: "settings" }]
      : role === "manager"
        ? [{ href: "/tasks", label: "Assign work", icon: "plus" }, { href: "/leave?tab=approvals", label: "Approvals", icon: "inbox" }, { href: "/reports", label: "Team report", icon: "chart" }]
        : [{ href: "/tasks", label: "My tasks", icon: "tasks" }, { href: "/leave", label: "Request leave", icon: "plane" }, { href: "/attendance", label: "My attendance", icon: "clock" }];
  return (
    <div className="relative animate-fade-in overflow-hidden rounded-3xl bg-linear-to-br from-indigo-500 via-violet-500 to-fuchsia-500 px-6 py-8 text-white shadow-[0_24px_60px_-24px_rgba(124,58,237,0.65)] ring-1 ring-white/30 sm:px-8">
      <div className="pointer-events-none absolute -right-16 -top-24 size-80 rounded-full bg-white/25 blur-[70px]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 left-1/4 size-72 rounded-full bg-sky-300/30 blur-[80px]" aria-hidden />
      <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-linear-to-r from-transparent via-white/25 to-transparent" aria-hidden />
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-white/80">{greeting()} ✨</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Welcome back, {name.split(" ")[0]}</h1>
          <p className="mt-1.5 text-sm text-white/80">Here&apos;s what&apos;s happening across {role === "employee" ? "your work" : role === "manager" ? "your team" : "the organisation"} today.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Link key={action.href} href={action.href} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-medium ring-1 ring-white/30 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/25">
              <Icon name={action.icon} className="size-4 text-white" />
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function DashboardView() {
  const { user } = useAuth();
  const { data, error, loading, setData } = useApi<DashboardData>("/api/dashboard");

  function updateAttendance(record: AttendanceRecord) {
    setData((current) => (current && current.role !== "admin" ? { ...current, attendance: { ...current.attendance, record } } : current));
  }

  return (
    <>
      <WelcomeBanner name={user!.name} role={user!.role} />
      {error && <Alert>{error}</Alert>}
      {loading && !data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      )}

      {data?.role === "admin" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Employees" icon="users" value={data.people.employees} />
            <StatCard label="Managers" icon="user" value={data.people.managers} />
            <StatCard label="Departments" icon="building" value={data.people.departments} />
            <StatCard label="In today" icon="check" value={`${data.attendanceToday.present}/${data.attendanceToday.people}`} tone="good" hint={data.attendanceToday.late ? `${data.attendanceToday.late} late` : undefined} />
            <StatCard label="On leave" icon="plane" value={data.attendanceToday.onLeave} tone="info" />
            <StatCard label="Leave to review" icon="inbox" value={data.pendingLeave} tone={data.pendingLeave ? "warn" : "default"} />
          </div>
          {data.people.employees + data.people.managers === 0 && (
            <Alert tone="blue">
              Welcome to EMS! Start by <Link href="/departments" className="font-medium underline">adding departments</Link>, then{" "}
              <Link href="/employees" className="font-medium underline">create managers and employees</Link>.
            </Alert>
          )}
          <TaskStats tasks={data.tasks} scope="All tasks" />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <SectionTitle action={<Link href="/audit" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">Audit log</Link>}>
                Recent activity
              </SectionTitle>
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-zinc-500">Nothing yet.</p>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
                  {data.recentActivity.map((entry) => (
                    <li key={entry._id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                      <span>
                        {!(entry.actor && entry.summary.startsWith(entry.actor.name)) && (
                          <><strong className="font-medium">{entry.actor?.name ?? "System"}</strong>{" "}</>
                        )}
                        <span className="text-zinc-600 dark:text-zinc-400">{entry.summary}</span>
                      </span>
                      <span className="shrink-0 text-xs text-zinc-500">{timeAgo(entry.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Holidays holidays={data.upcomingHolidays} />
          </div>
        </>
      )}

      {data?.role === "manager" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Team size" icon="users" value={data.team.size} />
            <StatCard label="In today" icon="check" value={`${data.team.present}/${data.team.size}`} tone="good" hint={data.team.late ? `${data.team.late} late` : undefined} />
            <StatCard label="On leave today" icon="plane" value={data.team.onLeave} tone="info" />
            <StatCard label="Leave to review" icon="inbox" value={data.team.pendingApprovals} tone={data.team.pendingApprovals ? "warn" : "default"} />
          </div>
          {data.team.pendingApprovals > 0 && (
            <Alert tone="amber">
              {data.team.pendingApprovals} leave request(s) are waiting for you. <Link href="/leave?tab=approvals" className="font-medium underline">Review now</Link>
            </Alert>
          )}
          {data.tasks.inReview > 0 && (
            <Alert tone="blue">
              {data.tasks.inReview} task(s) are waiting for your review. <Link href="/tasks?status=in_review" className="font-medium underline">Review now</Link>
            </Alert>
          )}
          <TaskStats tasks={data.tasks} scope="Tasks I assigned" />
          {data.team.leaveSoon.length > 0 && (
            <Card>
              <SectionTitle>Team leave in the next 2 weeks</SectionTitle>
              <ul className="space-y-2">
                {data.team.leaveSoon.map((leave) => (
                  <li key={leave._id} className="flex justify-between gap-3 text-sm">
                    <span>{leave.userId.name} · {capitalize(leave.type)}</span>
                    <span className="text-zinc-500">{formatDateRange(leave.startDate, leave.endDate)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <PersonalPanels data={data} onAttendance={updateAttendance} />
        </>
      )}

      {data?.role === "employee" && (
        <>
          <TaskStats tasks={data.tasks} scope="My tasks" />
          {data.tasks.overdue > 0 && (
            <Alert tone="red">
              You have {data.tasks.overdue} overdue task(s). <Link href="/tasks?overdue=true" className="font-medium underline">See them</Link>
            </Alert>
          )}
          <PersonalPanels data={data} onAttendance={updateAttendance} />
        </>
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardView />
    </ProtectedRoute>
  );
}
