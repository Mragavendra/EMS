"use client";

import { FormEvent, useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import type { Department } from "@/types";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import { Alert, Badge, Button, DataTable, Field, Input, Modal, PageHeader, Textarea } from "@/components/ui";

function DepartmentForm({ department, onSaved, onCancel }: { department: Department | null; onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState(department?.name ?? "");
  const [description, setDescription] = useState(department?.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch(department ? `/api/departments/${department._id}` : "/api/departments", {
        method: department ? "PUT" : "POST",
        body: { name, description },
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name" htmlFor="d-name">
        <Input id="d-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Engineering" />
      </Field>
      <Field label="Description" htmlFor="d-desc">
        <Textarea id="d-desc" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>{department ? "Save" : "Create department"}</Button>
      </div>
    </form>
  );
}

function DepartmentsView() {
  const toast = useToast();
  const confirm = useConfirm();
  const departments = useApi<Department[]>("/api/departments", { includeInactive: true });
  const [editing, setEditing] = useState<Department | null | "new">(null);

  async function toggle(department: Department) {
    try {
      await apiFetch(`/api/departments/${department._id}`, { method: "PUT", body: { isActive: !department.isActive } });
      toast(department.isActive ? "Department deactivated" : "Department reactivated");
      void departments.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function remove(department: Department) {
    const ok = await confirm({ title: `Delete ${department.name}?`, message: "This can't be undone.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      await apiFetch(`/api/departments/${department._id}`, { method: "DELETE" });
      toast("Department deleted");
      void departments.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Departments"
        description="Group people by team or function. Used for filtering and reports."
        actions={<Button onClick={() => setEditing("new")}>New department</Button>}
      />
      <DataTable<Department>
        rows={departments.data ?? undefined}
        rowKey={(department) => department._id}
        loading={departments.loading}
        error={departments.error}
        minWidth={600}
        empty={{
          title: "No departments yet",
          description: "Create departments like Engineering, Sales or Operations.",
          action: <Button onClick={() => setEditing("new")}>New department</Button>,
        }}
        columns={[
          {
            key: "name",
            header: "Department",
            cell: (department) => (
              <>
                <p className="font-medium text-zinc-900">{department.name}</p>
                {department.description && <p className="max-w-md truncate text-xs text-zinc-500">{department.description}</p>}
              </>
            ),
          },
          { key: "members", header: "Active members", cell: (department) => department.memberCount },
          {
            key: "status",
            header: "Status",
            cell: (department) => <Badge tone={department.isActive ? "green" : "gray"}>{department.isActive ? "Active" : "Inactive"}</Badge>,
          },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            className: "space-x-1 whitespace-nowrap",
            cell: (department) => (
              <>
                <Button size="sm" variant="ghost" onClick={() => setEditing(department)}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => void toggle(department)}>{department.isActive ? "Deactivate" : "Activate"}</Button>
                {department.memberCount === 0 && (
                  <Button size="sm" variant="ghost" className="text-red-600" onClick={() => void remove(department)}>Delete</Button>
                )}
              </>
            ),
          },
        ]}
      />
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New department" : "Edit department"}>
        {editing !== null && (
          <DepartmentForm
            department={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              toast(editing === "new" ? "Department created" : "Department saved");
              setEditing(null);
              void departments.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

export default function DepartmentsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DepartmentsView />
    </ProtectedRoute>
  );
}
