"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import { formatDate, isOverdue, PRIORITY_LABEL, STATUS_LABEL } from "@/lib/format";
import type { Paginated, Task, TaskPriority, TaskStatus, UserRef } from "@/types";
import { TaskForm, TaskFormData, Workload } from "@/components/task/task-form";
import { TaskDrawer } from "@/components/task/task-drawer";
import { useToast } from "@/components/providers/feedback-provider";
import { Badge, Button, DataTable, Input, Modal, PRIORITY_TONE, PageHeader, STATUS_TONE, Select, cx } from "@/components/ui";
import { PersonCell } from "@/components/employee/person-cell";

function TasksView() {
  const { user } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const openId = params.get("open");
  const isManager = user!.role === "manager";

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<TaskStatus | "">((params.get("status") as TaskStatus | null) ?? "");
  const [priority, setPriority] = useState<TaskPriority | "">("");
  const [assignee, setAssignee] = useState("");
  const [overdue, setOverdue] = useState(params.get("overdue") === "true");
  const [sort, setSort] = useState("-createdAt");
  const [page, setPage] = useState(1);
  const search = useDebounced(q);

  const tasks = useApi<Paginated<Task>>("/api/tasks", {
    q: search, status, priority, assignedTo: assignee, overdue: overdue || undefined, sort, page, limit: 7,
  });
  const team = useApi<UserRef[]>(isManager ? "/api/users/team" : null);
  // Admins can reassign a task to any active employee.
  const everyone = useApi<Paginated<UserRef>>(user!.role === "admin" ? "/api/users" : null, { role: "employee", status: "active", limit: 100 });
  const assignable = isManager ? team.data ?? [] : everyone.data?.items ?? [];
  const workload = useApi<Workload[]>(user!.role === "employee" ? null : "/api/tasks/workload");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  function setOpen(id: string | null) {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("open", id);
    else next.delete("open");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  async function saveTask(data: TaskFormData) {
    setSaving(true);
    setFormError("");
    try {
      const saved = await apiFetch<Task | { items: Task[] }>(editing ? `/api/tasks/${editing._id}` : "/api/tasks", {
        method: editing ? "PUT" : "POST",
        body: data,
      });
      toast(editing ? "Task updated" : "items" in saved ? `${saved.items.length} tasks created, everyone notified` : "Task created and assignee notified");
      void workload.reload();
      setFormOpen(false);
      setEditing(null);
      void tasks.reload();
      if (editing && "_id" in saved) setOpen(saved._id);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const filtersActive = Boolean(q || status || priority || assignee || overdue);
  const data = tasks.data;

  return (
    <>
      <PageHeader
        title={isManager ? "Team tasks" : user!.role === "admin" ? "All tasks" : "My tasks"}
        description={isManager ? "Tasks you've assigned to your team." : user!.role === "admin" ? "Every task across the organisation." : "Work assigned to you."}
        actions={isManager && <Button onClick={() => { setEditing(null); setFormError(""); setFormOpen(true); }}>New task</Button>}
      />

      <DataTable<Task>
        toolbar={
          <>
            <Input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks…"
              className="w-full sm:w-64"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
            />
            <Select aria-label="Status" className="w-auto" value={status} onChange={(e) => resetPage(setStatus)(e.target.value as TaskStatus | "")}>
              <option value="">All statuses</option>
              {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </Select>
            <Select aria-label="Priority" className="w-auto" value={priority} onChange={(e) => resetPage(setPriority)(e.target.value as TaskPriority | "")}>
              <option value="">All priorities</option>
              {(Object.keys(PRIORITY_LABEL) as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </Select>
            {isManager && (
              <Select aria-label="Assignee" className="w-auto" value={assignee} onChange={(e) => resetPage(setAssignee)(e.target.value)}>
                <option value="">Everyone</option>
                {team.data?.map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}
              </Select>
            )}
            <label className="flex items-center gap-2 px-2 text-sm">
              <input type="checkbox" className="size-4 accent-indigo-600" checked={overdue} onChange={(e) => resetPage(setOverdue)(e.target.checked)} />
              Overdue only
            </label>
            <div className="flex-1" />
            <Select aria-label="Sort" className="w-auto" value={sort} onChange={(e) => resetPage(setSort)(e.target.value)}>
              <option value="-createdAt">Newest first</option>
              <option value="dueDate">Due soonest</option>
              <option value="-dueDate">Due latest</option>
              <option value="-priority">Highest priority</option>
            </Select>
          </>
        }
        rows={data?.items}
        rowKey={(task) => task._id}
        loading={tasks.loading}
        error={tasks.error}
        onRowClick={(task) => setOpen(task._id)}
        minWidth={760}
        empty={{
          title: filtersActive ? "No tasks match these filters" : "No tasks yet",
          description: filtersActive
            ? "Try clearing some filters."
            : isManager ? "Create a task to assign work to your team." : "Tasks assigned to you will show up here.",
          action: isManager && !filtersActive ? <Button onClick={() => setFormOpen(true)}>New task</Button> : undefined,
        }}
        pagination={data && { page: data.page, pages: data.pages, total: data.total, limit: data.limit, onPage: setPage }}
        columns={[
          {
            key: "task",
            header: "Task",
            cell: (task) => (
              <>
                <p className="font-medium text-zinc-900">{task.title}</p>
                {task.description && <p className="max-w-md truncate text-xs text-zinc-500">{task.description}</p>}
              </>
            ),
          },
          {
            key: "assignedTo",
            header: "Assigned to",
            hidden: user!.role === "employee",
            cell: (task) => (task.assignedTo ? <PersonCell person={task.assignedTo} /> : "—"),
          },
          {
            key: "assignedBy",
            header: "Assigned by",
            hidden: user!.role === "manager",
            cell: (task) => (task.assignedBy ? <PersonCell person={task.assignedBy} /> : "—"),
          },
          { key: "priority", header: "Priority", cell: (task) => <Badge tone={PRIORITY_TONE[task.priority]}>{PRIORITY_LABEL[task.priority]}</Badge> },
          {
            key: "due",
            header: "Due",
            className: "whitespace-nowrap",
            cell: (task) => {
              const late = isOverdue(task.dueDate, task.status);
              return (
                <span className={cx(late && "font-medium text-red-600")}>
                  {formatDate(task.dueDate)}
                  {late && <span className="ml-1 text-xs">(overdue)</span>}
                </span>
              );
            },
          },
          { key: "status", header: "Status", cell: (task) => <Badge tone={STATUS_TONE[task.status]}>{STATUS_LABEL[task.status]}</Badge> },
        ]}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit task" : "New task"} size="lg">
        {formOpen && (
          <TaskForm
            key={editing?._id ?? "new"}
            employees={assignable}
            workload={workload.data ?? []}
            initialTask={editing}
            saving={saving}
            error={formError}
            onSubmit={(form) => void saveTask(form)}
            onCancel={() => setFormOpen(false)}
          />
        )}
      </Modal>

      {openId && (
        <TaskDrawer
          key={openId}
          taskId={openId}
          onClose={() => setOpen(null)}
          onChanged={(updated) => tasks.setData((current) => current && { ...current, items: current.items.map((t) => (t._id === updated._id ? updated : t)) })}
          onEdit={(task) => { setOpen(null); setEditing(task); setFormError(""); setFormOpen(true); }}
          onDeleted={() => { setOpen(null); void tasks.reload(); }}
        />
      )}
    </>
  );
}

export default function TasksPage() {
  return (
    <ProtectedRoute>
      <Suspense>
        <TasksView />
      </Suspense>
    </ProtectedRoute>
  );
}
