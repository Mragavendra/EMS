"use client";

import { useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useToast } from "@/components/providers/feedback-provider";
import { Badge, Button, DataTable, Input, Modal, PageHeader, ROLE_TONE, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import { capitalize, formatDate } from "@/lib/format";
import type { Department, Paginated, User } from "@/types";
import { EmployeeDrawer } from "@/components/employee/employee-drawer";
import { PersonCell } from "@/components/employee/person-cell";
import { EmployeeForm } from "@/components/employee/employee-form";

/** People shown per page in the directory. */
const PAGE_SIZE = 7;

function EmployeesView() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user!.role === "admin";
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const search = useDebounced(q);

  const users = useApi<Paginated<User>>("/api/users", { q: search, role, departmentId, status, page, limit: PAGE_SIZE });
  const departments = useApi<Department[]>("/api/departments");
  const data = users.data;

  return (
    <>
      <PageHeader
        title={isAdmin ? "Employees" : "My team"}
        description={isAdmin ? "Everyone in the organisation, their roles and reporting lines." : "People who report to you."}
        actions={isAdmin && <Button onClick={() => setCreating(true)}>Add person</Button>}
      />
      <DataTable<User>
        toolbar={
          <>
            <Input
              type="search"
              aria-label="Search people"
              placeholder="Search name, email, ID or title…"
              className="w-full sm:w-72"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
            />
            {isAdmin && (
              <Select aria-label="Role" className="w-auto" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
                <option value="">All roles</option>
                <option value="admin">Admins</option>
                <option value="manager">Managers</option>
                <option value="employee">Employees</option>
              </Select>
            )}
            <Select aria-label="Department" className="w-auto" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}>
              <option value="">All departments</option>
              {departments.data?.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
            <Select aria-label="Status" className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="all">All</option>
            </Select>
          </>
        }
        rows={data?.items}
        rowKey={(person) => person._id}
        loading={users.loading}
        error={users.error}
        onRowClick={(person) => setOpenId(person._id)}
        minWidth={820}
        empty={{
          title: "No people found",
          description: isAdmin ? "Adjust the filters, or add a new person." : "No employees report to you yet. An administrator can assign them.",
          action: isAdmin ? <Button onClick={() => setCreating(true)}>Add person</Button> : undefined,
        }}
        pagination={data && { page: data.page, pages: data.pages, total: data.total, limit: data.limit, onPage: setPage }}
        columns={[
          {
            key: "name",
            header: "Name",
            cell: (person) => (
              <PersonCell person={person} subtitle={`${person.designation ? `${person.designation} · ` : ""}${person.email}`} />
            ),
          },
          { key: "id", header: "ID", className: "font-mono text-xs text-zinc-500", cell: (person) => person.employeeCode ?? "—" },
          { key: "role", header: "Role", hidden: !isAdmin, cell: (person) => <Badge tone={ROLE_TONE[person.role]}>{capitalize(person.role)}</Badge> },
          { key: "department", header: "Department", cell: (person) => person.departmentId?.name ?? "—" },
          { key: "manager", header: "Reports to", hidden: !isAdmin, cell: (person) => person.managerId?.name ?? "—" },
          { key: "joined", header: "Joined", className: "whitespace-nowrap", cell: (person) => formatDate(person.joiningDate) },
          {
            key: "status",
            header: "Status",
            cell: (person) => <Badge tone={person.isActive ? "green" : "gray"}>{person.isActive ? "Active" : "Inactive"}</Badge>,
          },
        ]}
      />

      <Modal open={creating} onClose={() => setCreating(false)} title="Add a person" size="lg">
        {creating && (
          <EmployeeForm
            onCancel={() => setCreating(false)}
            onSaved={(saved) => {
              setCreating(false);
              toast(`${saved.name} added. Share their temporary password with them securely.`);
              void users.reload();
            }}
          />
        )}
      </Modal>
      {openId && <EmployeeDrawer key={openId} id={openId} onClose={() => setOpenId(null)} onChanged={() => void users.reload()} />}
    </>
  );
}

export default function EmployeesPage() {
  return (
    <ProtectedRoute allowedRoles={["admin", "manager"]}>
      <EmployeesView />
    </ProtectedRoute>
  );
}
