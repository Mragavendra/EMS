"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import { capitalize, formatDate, formatMinutes, formatTime, localDateKey } from "@/lib/format";
import type { AttendanceRecord, Department, Holiday, MonthSummary, UserRef } from "@/types";
import { AttendanceWidget } from "@/components/attendance/attendance-widget";
import { AttendanceCorrection } from "@/components/attendance/attendance-correction";
import { Alert, Badge, Button, Card, DataTable, Input, PageHeader, Select, SkeletonRows, StatCard, Tabs, cx } from "@/components/ui";
import { PersonCell } from "@/components/employee/person-cell";

interface MonthData {
  month: string;
  today: string;
  weekendDays: number[];
  user: { _id: string; name: string };
  records: AttendanceRecord[];
  holidays: Holiday[];
  leaveDays: string[];
  summary: MonthSummary;
}

interface TeamRow {
  user: UserRef & { departmentId?: { name: string } | null };
  record: AttendanceRecord | null;
  leaveType: string | null;
  status: "present" | "late" | "on_leave" | "off" | "absent" | "not_checked_in";
}

interface TeamData {
  date: string;
  holiday: string | null;
  weekend: boolean;
  totals: { people: number; present: number; late: number; onLeave: number; absent: number };
  rows: TeamRow[];
}

const STATUS_BADGE: Record<TeamRow["status"], { label: string; tone: "green" | "amber" | "blue" | "gray" | "red" }> = {
  present: { label: "Present", tone: "green" },
  late: { label: "Late", tone: "amber" },
  on_leave: { label: "On leave", tone: "blue" },
  off: { label: "Day off", tone: "gray" },
  absent: { label: "Absent", tone: "red" },
  not_checked_in: { label: "Not in yet", tone: "gray" },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function MonthView({ data, onEditDay }: { data: MonthData; onEditDay?: (date: string, record: AttendanceRecord | null) => void }) {
  const [year, month] = data.month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const records = new Map(data.records.map((record) => [record.date, record]));
  const holidays = new Map(data.holidays.map((holiday) => [holiday.date, holiday.name]));
  const leave = new Set(data.leaveDays);

  const cells = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const key = `${data.month}-${String(day).padStart(2, "0")}`;
    const weekday = (firstWeekday + i) % 7;
    const record = records.get(key);
    let state: "present" | "late" | "leave" | "holiday" | "weekend" | "absent" | "future" | "today";
    if (record) state = record.isLate ? "late" : "present";
    else if (leave.has(key)) state = "leave";
    else if (holidays.has(key)) state = "holiday";
    else if (data.weekendDays.includes(weekday)) state = "weekend";
    else if (key > data.today) state = "future";
    else if (key === data.today) state = "today";
    else state = "absent";
    return { day, key, record, state, holiday: holidays.get(key) };
  });

  const styles: Record<string, string> = {
    present: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900",
    late: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900",
    leave: "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-900",
    holiday: "bg-purple-50 text-purple-800 ring-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:ring-purple-900",
    weekend: "bg-zinc-50 text-zinc-400 ring-zinc-100 dark:bg-zinc-900/50 dark:ring-zinc-900",
    absent: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900",
    future: "text-zinc-400 ring-zinc-100 dark:ring-zinc-900",
    today: "ring-indigo-400 text-indigo-700 dark:text-indigo-300",
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard label="Working days" value={data.summary.workingDays} />
        <StatCard label="Present" value={data.summary.present} tone="good" />
        <StatCard label="Late" value={data.summary.late} tone={data.summary.late ? "warn" : "default"} />
        <StatCard label="On leave" value={data.summary.onLeave} tone="info" />
        <StatCard label="Absent" value={data.summary.absent} tone={data.summary.absent ? "bad" : "default"} hint={data.summary.avgWorkedHours ? `Avg ${data.summary.avgWorkedHours}h worked` : undefined} />
      </div>
      <Card>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-zinc-500">
          {WEEKDAYS.map((day) => <div key={day} className="py-1">{day}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }, (_, i) => <div key={`pad-${i}`} />)}
          {cells.map((cell) => (
            <button
              type="button"
              disabled={!onEditDay || cell.key > data.today}
              onClick={() => onEditDay?.(cell.key, cell.record ?? null)}
              key={cell.key}
              title={
                cell.holiday ??
                (cell.record
                  ? `In ${formatTime(cell.record.checkIn)}${cell.record.checkOut ? ` · Out ${formatTime(cell.record.checkOut)}` : ""}`
                  : capitalize(cell.state))
              }
              className={cx("flex min-h-16 flex-col rounded-lg p-1.5 text-left ring-1 ring-inset sm:p-2", styles[cell.state], onEditDay && cell.key <= data.today && "cursor-pointer hover:ring-2 hover:ring-indigo-400")}
            >
              <span className="flex items-center justify-between text-xs font-semibold">{cell.day}{cell.record?.missedCheckout && !cell.record.checkOut && <span title="No check-out" className="size-1.5 rounded-full bg-red-500" />}</span>
              <span className="mt-auto hidden truncate text-[11px] sm:block">
                {cell.record ? formatTime(cell.record.checkIn) : cell.holiday ?? (cell.state === "leave" ? "Leave" : cell.state === "absent" ? "Absent" : "")}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-zinc-500">
          {[
            ["Present", "bg-emerald-400"], ["Late", "bg-amber-400"], ["Leave", "bg-sky-400"],
            ["Holiday", "bg-purple-400"], ["Absent", "bg-red-400"],
          ].map(([label, color]) => (
            <span key={label} className="flex items-center gap-1.5"><span className={cx("size-2.5 rounded-full", color)} />{label}</span>
          ))}
          {onEditDay && <span className="ml-auto">Click a day to add or correct it.</span>}
        </div>
      </Card>
      {data.records.length > 0 && (
        <DataTable<AttendanceRecord>
          rows={[...data.records].reverse()}
          rowKey={(record) => record._id}
          minWidth={520}
          columns={[
            { key: "date", header: "Date", cell: (record) => formatDate(record.date, { weekday: "short" }) },
            { key: "in", header: "Check in", className: "tabular-nums", cell: (record) => formatTime(record.checkIn) },
            { key: "out", header: "Check out", className: "tabular-nums", cell: (record) => formatTime(record.checkOut) },
            { key: "worked", header: "Worked", cell: (record) => formatMinutes(record.workedMinutes) },
            {
              key: "flags",
              header: "",
              className: "space-x-1",
              cell: (record) => (
                <>
                  {record.isLate && <Badge tone="amber">Late</Badge>}
                  {record.missedCheckout && !record.checkOut && <Badge tone="red">No check-out</Badge>}
                  {record.correctionReason && <Badge tone="gray">Corrected</Badge>}
                </>
              ),
            },
          ]}
        />
      )}
    </>
  );
}

function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  return <Input type="month" aria-label="Month" className="w-auto" value={value} max={localDateKey().slice(0, 7)} onChange={(e) => e.target.value && onChange(e.target.value)} />;
}

function MyAttendance() {
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const today = useApi<{ date: string; workStart: string; record: AttendanceRecord | null }>("/api/attendance/today");
  const data = useApi<MonthData>("/api/attendance/me", { month });

  return (
    <>
      {today.data && (
        <AttendanceWidget
          record={today.data.record}
          workStart={today.data.workStart}
          onChange={(record) => {
            today.setData((current) => current && { ...current, record });
            void data.reload();
          }}
        />
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Monthly view</h2>
        <MonthPicker value={month} onChange={setMonth} />
      </div>
      {data.error && <Alert>{data.error}</Alert>}
      {data.loading && !data.data && <SkeletonRows />}
      {data.data && <MonthView data={data.data} />}
    </>
  );
}

function PersonAttendance({ userId }: { userId: string }) {
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const data = useApi<MonthData>(`/api/attendance/user/${userId}`, { month });
  const [editing, setEditing] = useState<{ date: string; record: AttendanceRecord | null } | null>(null);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{data.data?.user.name ?? "Attendance"}</h2>
        <div className="flex items-center gap-2">
          <MonthPicker value={month} onChange={setMonth} />
          <Link href="/attendance" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">Back to team</Link>
        </div>
      </div>
      {data.error && <Alert>{data.error}</Alert>}
      {data.loading && !data.data && <SkeletonRows />}
      {data.data && <MonthView data={data.data} onEditDay={(date, record) => setEditing({ date, record })} />}
      {editing && data.data && (
        <AttendanceCorrection
          userId={userId}
          userName={data.data.user.name}
          date={editing.date}
          record={editing.record}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); void data.reload(); }}
        />
      )}
    </>
  );
}

/** People shown per page in the team attendance list. */
const TEAM_PAGE_SIZE = 7;

function TeamAttendance() {
  const { user } = useAuth();
  const [date, setDate] = useState(localDateKey());
  const [departmentId, setDepartmentId] = useState("");
  const departments = useApi<Department[]>(user!.role === "admin" ? "/api/departments" : null);
  const team = useApi<TeamData>("/api/attendance/team", { date, departmentId });
  const data = team.data;
  const [editing, setEditing] = useState<TeamRow | null>(null);
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil((data?.rows.length ?? 0) / TEAM_PAGE_SIZE));
  const current = Math.min(page, pages);
  const visibleRows = data?.rows.slice((current - 1) * TEAM_PAGE_SIZE, current * TEAM_PAGE_SIZE) ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" aria-label="Date" className="w-auto" value={date} max={localDateKey()} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setPage(1); } }} />
        {departments.data && (
          <Select aria-label="Department" className="w-auto" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}>
            <option value="">All departments</option>
            {departments.data.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </Select>
        )}
        {data?.holiday && <Badge tone="purple">Holiday: {data.holiday}</Badge>}
        {data?.weekend && <Badge>Weekend</Badge>}
      </div>
      {team.error && <Alert>{team.error}</Alert>}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="People" value={data.totals.people} />
          <StatCard label="Present" value={data.totals.present} tone="good" hint={data.totals.late ? `${data.totals.late} late` : undefined} />
          <StatCard label="On leave" value={data.totals.onLeave} tone="info" />
          <StatCard label={date === localDateKey() ? "Not in" : "Absent"} value={data.totals.absent} tone={data.totals.absent ? "bad" : "default"} />
        </div>
      )}
      <DataTable<TeamRow>
        rows={data ? visibleRows : undefined}
        rowKey={(row) => row.user._id}
        loading={team.loading}
        minWidth={640}
        empty={{ title: "No one to show", description: "There are no active people in this view." }}
        pagination={data && { page: current, pages, total: data.rows.length, limit: TEAM_PAGE_SIZE, onPage: setPage }}
        columns={[
          {
            key: "name",
            header: "Name",
            cell: (row) => (
              <Link href={`/attendance?user=${row.user._id}`} className="hover:opacity-80">
                <PersonCell person={row.user} />
              </Link>
            ),
          },
          { key: "department", header: "Department", cell: (row) => row.user.departmentId?.name ?? "—" },
          {
            key: "status",
            header: "Status",
            cell: (row) => (
              <Badge tone={STATUS_BADGE[row.status].tone}>
                {STATUS_BADGE[row.status].label}{row.leaveType ? ` · ${row.leaveType}` : ""}
              </Badge>
            ),
          },
          { key: "in", header: "In", className: "tabular-nums", cell: (row) => formatTime(row.record?.checkIn) },
          { key: "out", header: "Out", className: "tabular-nums", cell: (row) => formatTime(row.record?.checkOut) },
          { key: "worked", header: "Worked", cell: (row) => formatMinutes(row.record?.workedMinutes) },
          {
            key: "fix",
            header: "",
            align: "right",
            cell: (row) => <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>{row.record ? "Fix" : "Add"}</Button>,
          },
        ]}
      />
      {editing && (
        <AttendanceCorrection
          userId={editing.user._id}
          userName={editing.user.name}
          date={date}
          record={editing.record}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); void team.reload(); }}
        />
      )}
    </>
  );
}

function AttendanceView() {
  const { user } = useAuth();
  const params = useSearchParams();
  const viewUser = params.get("user");
  const canSeeTeam = user!.role !== "employee";
  const canCheckIn = user!.role !== "admin";
  const [tab, setTab] = useState<"me" | "team">(canCheckIn ? "me" : "team");

  return (
    <>
      <PageHeader title="Attendance" description="Daily check-in and check-out, and monthly summaries." />
      {viewUser && canSeeTeam ? (
        <PersonAttendance key={viewUser} userId={viewUser} />
      ) : (
        <>
          {canSeeTeam && canCheckIn && (
            <Tabs value={tab} onChange={setTab} tabs={[{ value: "me", label: "My attendance" }, { value: "team", label: user!.role === "manager" ? "My team" : "Everyone" }]} />
          )}
          {tab === "me" && canCheckIn ? <MyAttendance /> : <TeamAttendance />}
        </>
      )}
    </>
  );
}

export default function AttendancePage() {
  return (
    <ProtectedRoute>
      <Suspense>
        <AttendanceView />
      </Suspense>
    </ProtectedRoute>
  );
}
