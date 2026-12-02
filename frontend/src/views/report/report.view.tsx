"use client";

import { ReactNode, useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import { capitalize, downloadCsv, localDateKey } from "@/lib/format";
import type { Department } from "@/types";
import { Alert, Button, DataTable, Input, PageHeader, Select, SkeletonRows, Tabs, cx } from "@/components/ui";

interface Person {
  userId: string;
  employeeCode?: string;
  name: string;
  email: string;
  role: string;
  department: string | null;
  isActive: boolean;
}

type TaskRow = Person & {
  total: number; completed: number; inReview: number; inProgress: number; pending: number; overdue: number;
  completionRate: number | null; onTimeRate: number | null;
};
type AttendanceRow = Person & { workingDays: number; present: number; late: number; onLeave: number; absent: number; avgWorkedHours: number | null };
type LeaveRow = Person & { casual: number; sick: number; earned: number; unpaid: number; total: number };

/** A report column: which field, its heading, and optional custom rendering. */
type ReportColumn<T> = { key: keyof T & string; label: string; render?: (row: T) => ReactNode; numeric?: boolean };

const PERSON_COLUMNS = [
  { key: "employeeCode", label: "ID" },
  { key: "name", label: "Name" },
  { key: "department", label: "Department" },
] as const;

function pct(value: number | null) {
  return value === null ? "—" : `${value}%`;
}

/** A report: shared person columns plus report-specific ones, rendered with DataTable, exportable as CSV. */
function ReportTable<T extends Person>({ rows, columns, filename }: { rows: T[]; columns: ReportColumn<T>[]; filename: string }) {
  const all = [...PERSON_COLUMNS, ...columns] as ReportColumn<T>[];
  return (
    <DataTable<T>
      toolbar={
        <div className="flex w-full items-center justify-between">
          <span className="text-sm text-zinc-500">{rows.length} people</span>
          <Button
            size="sm"
            variant="secondary"
            icon="download"
            disabled={rows.length === 0}
            onClick={() => downloadCsv(filename, [...all, { key: "email", label: "Email" } as ReportColumn<T>], rows as unknown as Record<string, unknown>[])}
          >
            Export CSV
          </Button>
        </div>
      }
      rows={rows}
      rowKey={(row) => row.userId}
      minWidth={760}
      empty={{ title: "No data", description: "There's no one in this report yet." }}
      columns={all.map((column) => ({
        key: column.key,
        header: column.label,
        align: column.numeric ? "right" : "left",
        className: cx(column.numeric && "tabular-nums", column.key === "employeeCode" && "font-mono text-xs text-zinc-500"),
        cell: (row: T) => (column.render ? column.render(row) : String(row[column.key] ?? "—")),
      }))}
    />
  );
}

function TasksReport({ departmentId }: { departmentId: string }) {
  const report = useApi<TaskRow[]>("/api/reports/tasks", { departmentId });
  if (report.error) return <Alert>{report.error}</Alert>;
  if (!report.data) return <SkeletonRows />;
  const totals = report.data.reduce((acc, row) => ({ total: acc.total + row.total, completed: acc.completed + row.completed, overdue: acc.overdue + row.overdue }), { total: 0, completed: 0, overdue: 0 });
  return (
    <>
      <p className="text-sm text-zinc-500">
        {totals.total} tasks · {totals.total ? Math.round((totals.completed / totals.total) * 100) : 0}% completed · {totals.overdue} overdue
      </p>
      <ReportTable<TaskRow>
        rows={report.data}
        filename={`task-report-${localDateKey()}.csv`}
        columns={[
          { key: "total", label: "Total", numeric: true },
          { key: "pending", label: "Pending", numeric: true },
          { key: "inProgress", label: "In progress", numeric: true },
          { key: "inReview", label: "In review", numeric: true },
          { key: "completed", label: "Completed", numeric: true },
          { key: "overdue", label: "Overdue", numeric: true, render: (r) => <span className={cx(r.overdue > 0 && "font-medium text-red-600 dark:text-red-400")}>{r.overdue}</span> },
          { key: "completionRate", label: "Completion", numeric: true, render: (r) => pct(r.completionRate) },
          { key: "onTimeRate", label: "On time", numeric: true, render: (r) => pct(r.onTimeRate) },
        ]}
      />
    </>
  );
}

function AttendanceReport({ departmentId }: { departmentId: string }) {
  const [month, setMonth] = useState(localDateKey().slice(0, 7));
  const report = useApi<{ month: string; rows: AttendanceRow[] }>("/api/reports/attendance", { month, departmentId });
  return (
    <>
      <Input type="month" aria-label="Month" className="w-auto" value={month} max={localDateKey().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      {report.error && <Alert>{report.error}</Alert>}
      {!report.data && !report.error && <SkeletonRows />}
      {report.data && (
        <ReportTable<AttendanceRow>
          rows={report.data.rows}
          filename={`attendance-${month}.csv`}
          columns={[
            { key: "workingDays", label: "Working days", numeric: true },
            { key: "present", label: "Present", numeric: true },
            { key: "late", label: "Late", numeric: true },
            { key: "onLeave", label: "On leave", numeric: true },
            { key: "absent", label: "Absent", numeric: true, render: (r) => <span className={cx(r.absent > 0 && "font-medium text-red-600 dark:text-red-400")}>{r.absent}</span> },
            { key: "avgWorkedHours", label: "Avg hours", numeric: true, render: (r) => (r.avgWorkedHours ?? "—").toString() },
          ]}
        />
      )}
    </>
  );
}

function LeaveReport({ departmentId }: { departmentId: string }) {
  const thisYear = Number(localDateKey().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const report = useApi<{ year: number; rows: LeaveRow[] }>("/api/reports/leave", { year, departmentId });
  return (
    <>
      <Select aria-label="Year" className="w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))}>
        {[thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>{y}</option>)}
      </Select>
      {report.error && <Alert>{report.error}</Alert>}
      {!report.data && !report.error && <SkeletonRows />}
      {report.data && (
        <ReportTable<LeaveRow>
          rows={report.data.rows}
          filename={`leave-${year}.csv`}
          columns={(["casual", "sick", "earned", "unpaid"] as const).map((type) => ({ key: type, label: capitalize(type), numeric: true }) as ReportColumn<LeaveRow>).concat([{ key: "total", label: "Total days", numeric: true }])}
        />
      )}
    </>
  );
}

function ReportsView() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"tasks" | "attendance" | "leave">("tasks");
  const [departmentId, setDepartmentId] = useState("");
  const departments = useApi<Department[]>(user!.role === "admin" ? "/api/departments" : null);

  return (
    <>
      <PageHeader
        title="Reports"
        description={user!.role === "admin" ? "Performance, attendance and leave across the organisation." : "Performance, attendance and leave for your team."}
        actions={
          departments.data && (
            <Select aria-label="Department" className="w-auto" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All departments</option>
              {departments.data.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          )
        }
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "tasks", label: "Tasks" }, { value: "attendance", label: "Attendance" }, { value: "leave", label: "Leave" }]} />
      <div className="space-y-4">
        {tab === "tasks" && <TasksReport departmentId={departmentId} />}
        {tab === "attendance" && <AttendanceReport departmentId={departmentId} />}
        {tab === "leave" && <LeaveReport departmentId={departmentId} />}
      </div>
    </>
  );
}

export default function ReportsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin", "manager"]}>
      <ReportsView />
    </ProtectedRoute>
  );
}
