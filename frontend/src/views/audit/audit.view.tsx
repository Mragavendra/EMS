"use client";

import { useState } from "react";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import { capitalize, formatDateTime } from "@/lib/format";
import type { AuditEntry, Paginated } from "@/types";
import { Badge, DataTable, Input, PageHeader, Select } from "@/components/ui";

const ENTITY_TONE: Record<string, "indigo" | "blue" | "purple" | "amber" | "green" | "gray"> = {
  user: "indigo", task: "blue", department: "purple", leave: "amber", holiday: "green", attendance: "blue", settings: "purple", auth: "gray",
};

function show(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 10);
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const hasDetails = (entry: AuditEntry) => Boolean(entry.details && Object.keys(entry.details).length > 0);

function AuditView() {
  const [entityType, setEntityType] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const search = useDebounced(q);
  const log = useApi<Paginated<AuditEntry>>("/api/audit", { entityType, q: search, from, to, page, limit: 30 });
  const data = log.data;

  return (
    <>
      <PageHeader title="Audit log" description="A permanent record of who changed what, and when." />
      <DataTable<AuditEntry>
        toolbar={
          <>
            <Input type="search" aria-label="Search" placeholder="Search descriptions…" className="w-full sm:w-64" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            <Select aria-label="Type" className="w-auto" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
              <option value="">All types</option>
              {Object.keys(ENTITY_TONE).map((type) => <option key={type} value={type}>{capitalize(type)}</option>)}
            </Select>
            <label className="flex items-center gap-2 text-sm text-zinc-500">
              From <Input type="date" className="w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-500">
              To <Input type="date" className="w-auto" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
            </label>
          </>
        }
        rows={data?.items}
        rowKey={(entry) => entry._id}
        loading={log.loading}
        error={log.error}
        empty={{ title: "No matching entries" }}
        onRowClick={(entry) => hasDetails(entry) && setExpanded(expanded === entry._id ? null : entry._id)}
        renderExpanded={(entry) =>
          expanded === entry._id && hasDetails(entry) ? (
            <dl className="grid gap-1 text-xs">
              {Object.entries(entry.details!).map(([field, change]) => (
                <div key={field} className="flex flex-wrap gap-2">
                  <dt className="font-medium">{field}:</dt>
                  <dd className="text-zinc-500">
                    <span className="line-through">{show(change.from)}</span> → <span className="text-zinc-800">{show(change.to)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null
        }
        pagination={data && { page: data.page, pages: data.pages, total: data.total, limit: data.limit, onPage: setPage }}
        columns={[
          { key: "when", header: "When", className: "whitespace-nowrap text-zinc-500", cell: (entry) => formatDateTime(entry.createdAt) },
          { key: "who", header: "Who", cell: (entry) => entry.actor?.name ?? "System" },
          { key: "type", header: "Type", cell: (entry) => <Badge tone={ENTITY_TONE[entry.entityType] ?? "gray"}>{capitalize(entry.entityType)}</Badge> },
          {
            key: "what",
            header: "What happened",
            cell: (entry) => (
              <>
                {entry.summary}
                {hasDetails(entry) && <span className="ml-2 text-xs text-indigo-600">{expanded === entry._id ? "Hide" : "Details"}</span>}
              </>
            ),
          },
        ]}
      />
    </>
  );
}

export default function AuditPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AuditView />
    </ProtectedRoute>
  );
}
