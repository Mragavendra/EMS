"use client";

import { FormEvent, useState } from "react";
import type { Task, TaskPriority, UserRef } from "@/types";
import { addDaysKey, localDateKey } from "@/lib/format";
import { Alert, Button, Field, Input, Select, Textarea, cx } from "@/components/ui";

export interface TaskFormData {
  title: string;
  description: string;
  /** One id when editing; one or more when creating. */
  assignedTo: string | string[];
  priority: TaskPriority;
  dueDate: string;
}

export interface Workload {
  userId: string;
  open: number;
  overdue: number;
  inReview: number;
}

function loadLabel(load?: Workload) {
  if (!load) return "";
  if (!load.open) return "free";
  return `${load.open} open${load.overdue ? `, ${load.overdue} overdue` : ""}`;
}

export function TaskForm({
  employees,
  workload = [],
  initialTask,
  saving,
  error,
  onSubmit,
  onCancel,
}: {
  employees: UserRef[];
  workload?: Workload[];
  initialTask?: Task | null;
  saving: boolean;
  error?: string;
  onSubmit: (data: TaskFormData) => void;
  onCancel: () => void;
}) {
  const today = localDateKey();
  const editing = Boolean(initialTask);
  const loadBy = new Map(workload.map((w) => [w.userId, w]));
  const [title, setTitle] = useState(initialTask?.title ?? "");
  const [description, setDescription] = useState(initialTask?.description ?? "");
  const [assignee, setAssignee] = useState(initialTask?.assignedTo?._id ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ? initialTask.dueDate.slice(0, 10) : addDaysKey(today, 1));
  const [localError, setLocalError] = useState("");

  // Least busy first, so it's easy to spread work.
  const sorted = [...employees].sort((a, b) => (loadBy.get(a._id)?.open ?? 0) - (loadBy.get(b._id)?.open ?? 0) || a.name.localeCompare(b.name));

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && selected.length === 0) return setLocalError("Choose at least one person.");
    setLocalError("");
    onSubmit({
      title,
      description,
      priority,
      dueDate,
      assignedTo: editing ? assignee : selected.length === 1 ? selected[0] : selected,
    });
  }

  // Keep an existing past due date selectable when editing.
  const minDate = editing && dueDate < today ? dueDate : today;

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Title" htmlFor="task-title" className="sm:col-span-2">
        <Input id="task-title" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>

      {editing ? (
        <Field label="Assigned to" htmlFor="task-assignee" className="sm:col-span-2">
          <Select id="task-assignee" required value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Select a person</option>
            {sorted.map((employee) => (
              <option key={employee._id} value={employee._id}>
                {employee.name}{loadBy.has(employee._id) ? ` (${loadLabel(loadBy.get(employee._id))})` : ""}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <fieldset className="sm:col-span-2">
          <legend className="mb-1 flex w-full items-center justify-between text-sm font-medium text-zinc-700 dark:text-zinc-300">
            <span>Assign to {selected.length > 1 && <span className="font-normal text-zinc-500">· each person gets their own copy</span>}</span>
            {employees.length > 1 && (
              <button
                type="button"
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                onClick={() => setSelected(selected.length === employees.length ? [] : employees.map((e) => e._id))}
              >
                {selected.length === employees.length ? "Clear" : "Select all"}
              </button>
            )}
          </legend>
          <div className="max-h-56 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-200/80 dark:divide-zinc-900 dark:border-zinc-800">
            {sorted.map((employee) => {
              const load = loadBy.get(employee._id);
              return (
                <label key={employee._id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <input type="checkbox" className="size-4 accent-indigo-600" checked={selected.includes(employee._id)} onChange={() => toggle(employee._id)} />
                  <span className="flex-1">
                    {employee.name}
                    {employee.designation && <span className="text-zinc-500"> · {employee.designation}</span>}
                  </span>
                  {load && (
                    <span className={cx("text-xs", load.overdue ? "text-red-600 dark:text-red-400" : load.open >= 5 ? "text-amber-600 dark:text-amber-400" : "text-zinc-500")}>
                      {loadLabel(load)}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <Field label="Due date" htmlFor="task-due">
        <Input id="task-due" required type="date" min={minDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </Field>
      <Field label="Priority" htmlFor="task-priority">
        <Select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Select>
      </Field>
      <Field label="Description" htmlFor="task-description" className="sm:col-span-2" hint="Optional. Include links, acceptance criteria or context.">
        <Textarea id="task-description" rows={4} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      {employees.length === 0 && (
        <div className="sm:col-span-2">
          <Alert tone="amber">There&apos;s nobody to assign tasks to. Ask an administrator to add employees to your team.</Alert>
        </div>
      )}
      {(localError || error) && <div className="sm:col-span-2"><Alert>{localError || error}</Alert></div>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={employees.length === 0}>
          {editing ? "Save changes" : selected.length > 1 ? `Create ${selected.length} tasks` : "Create task"}
        </Button>
      </div>
    </form>
  );
}
