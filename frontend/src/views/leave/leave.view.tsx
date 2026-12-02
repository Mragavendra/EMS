"use client";

import { FormEvent, ReactNode, Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/layout/protected-route";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, errorMessage } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { capitalize, formatDate, formatDateRange, LEAVE_STATUS_LABEL, localDateKey } from "@/lib/format";
import type { LeaveBalance, LeaveRequest, LeaveStatus, LeaveType, Paginated } from "@/types";
import { LeaveBalances } from "@/components/leave/leave-balances";
import { LeaveContext } from "@/components/leave/leave-context";
import { TeamCalendar } from "@/components/leave/team-calendar";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, Field, Input, LEAVE_TONE, Modal, PageHeader, Pagination, Select,
  SkeletonRows, Tabs, Textarea,
} from "@/components/ui";

function ApplyForm({ balances, onSaved, onCancel }: { balances: LeaveBalance[]; onSaved: () => void; onCancel: () => void }) {
  const today = localDateKey();
  const [type, setType] = useState<LeaveType>("casual");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const balance = balances.find((b) => b.type === type);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/leave", { method: "POST", body: { type, startDate, endDate, reason } });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field
        label="Leave type"
        htmlFor="l-type"
        className="sm:col-span-2"
        hint={balance ? (balance.remaining === null ? "Unpaid leave has no limit." : `${balance.remaining} day(s) available.`) : undefined}
      >
        <Select id="l-type" value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
          {balances.map((b) => (
            <option key={b.type} value={b.type}>
              {capitalize(b.type)}{b.remaining !== null ? ` (${b.remaining} left)` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="From" htmlFor="l-start">
        <Input id="l-start" type="date" required value={startDate} onChange={(e) => { setStartDate(e.target.value); if (e.target.value > endDate) setEndDate(e.target.value); }} />
      </Field>
      <Field label="To" htmlFor="l-end">
        <Input id="l-end" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
      </Field>
      <Field label="Reason" htmlFor="l-reason" className="sm:col-span-2">
        <Textarea id="l-reason" required minLength={3} maxLength={1000} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <p className="text-xs text-zinc-500 sm:col-span-2">Weekends and company holidays inside the range aren&apos;t counted.</p>
      {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>Submit request</Button>
      </div>
    </form>
  );
}

function RequestRow({ request, showPerson, actions, children }: { request: LeaveRequest; showPerson?: boolean; actions?: ReactNode; children?: ReactNode }) {
  return (
    <li className="px-5 py-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        {showPerson && <Avatar name={request.userId.name} src={request.userId.avatarUrl} size="sm" />}
        <div className="min-w-0">
          <p className="text-sm">
            {showPerson && <strong className="font-medium">{request.userId.name} · </strong>}
            <span className="font-medium">{capitalize(request.type)} leave</span>
            <span className="text-zinc-500"> · {request.days} day{request.days === 1 ? "" : "s"}</span>
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{formatDateRange(request.startDate, request.endDate)}</p>
          <p className="mt-1 break-words text-xs text-zinc-500">&ldquo;{request.reason}&rdquo;</p>
          {request.reviewedBy && (
            <p className="mt-1 text-xs text-zinc-500">
              {LEAVE_STATUS_LABEL[request.status]} by {request.reviewedBy.name} on {formatDate(request.reviewedAt)}
              {request.reviewNote ? `: “${request.reviewNote}”` : ""}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {request.escalatedAt && request.status === "pending" && <Badge tone="red">Escalated</Badge>}
        <Badge tone={LEAVE_TONE[request.status]}>{LEAVE_STATUS_LABEL[request.status]}</Badge>
        {actions}
      </div>
    </div>
    {children && <div className="mt-3">{children}</div>}
    </li>
  );
}

function MyLeave() {
  const toast = useToast();
  const confirm = useConfirm();
  const year = Number(localDateKey().slice(0, 4));
  const balances = useApi<{ year: number; balances: LeaveBalance[] }>("/api/leave/balance", { year });
  const requests = useApi<LeaveRequest[]>("/api/leave/me", { year });
  const [applying, setApplying] = useState(false);
  const today = localDateKey();

  async function cancel(request: LeaveRequest) {
    const ok = await confirm({ title: "Cancel this leave request?", message: formatDateRange(request.startDate, request.endDate), confirmLabel: "Cancel request", danger: true });
    if (!ok) return;
    try {
      await apiFetch(`/api/leave/${request._id}/cancel`, { method: "PATCH" });
      toast("Leave request cancelled");
      void requests.reload();
      void balances.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Balance for {year}</h2>
        <Button onClick={() => setApplying(true)} disabled={!balances.data}>Request leave</Button>
      </div>
      {balances.error && <Alert>{balances.error}</Alert>}
      {balances.data && <LeaveBalances balances={balances.data.balances} />}
      <Card padded={false}>
        <div className="border-b border-zinc-200 px-5 py-3 text-sm font-semibold dark:border-zinc-800">My requests</div>
        {requests.loading && !requests.data && <SkeletonRows rows={3} />}
        {requests.data?.length === 0 && <EmptyState title="No leave requests this year" description="When you need time off, request it here and your manager will be notified." />}
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
          {requests.data?.map((request) => (
            <RequestRow
              key={request._id}
              request={request}
              actions={
                (request.status === "pending" || (request.status === "approved" && request.startDate > today)) && (
                  <Button size="sm" variant="ghost" onClick={() => void cancel(request)}>Cancel</Button>
                )
              }
            />
          ))}
        </ul>
      </Card>
      <Modal open={applying} onClose={() => setApplying(false)} title="Request leave">
        {applying && balances.data && (
          <ApplyForm
            balances={balances.data.balances}
            onCancel={() => setApplying(false)}
            onSaved={() => {
              setApplying(false);
              toast("Leave requested. Your approver has been notified.");
              void requests.reload();
              void balances.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function Approvals() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState<LeaveStatus | "all">("pending");
  const [page, setPage] = useState(1);
  const requests = useApi<Paginated<LeaveRequest>>("/api/leave/approvals", { status, page, limit: 7 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  async function decide(request: LeaveRequest, decision: "approved" | "rejected") {
    let note: string | undefined;
    if (decision === "rejected") {
      const result = await confirm({
        title: `Reject ${request.userId.name}'s leave?`,
        message: `${capitalize(request.type)} · ${formatDateRange(request.startDate, request.endDate)}`,
        confirmLabel: "Reject",
        danger: true,
        requireNote: { label: "Reason (shared with the employee)", placeholder: "e.g. Product launch that week" },
      });
      if (!result) return;
      note = result;
    }
    setBusyId(request._id);
    try {
      await apiFetch(`/api/leave/${request._id}/decision`, { method: "PATCH", body: { status: decision, note } });
      toast(decision === "approved" ? "Leave approved" : "Leave rejected");
      void requests.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  const data = requests.data;
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
        <span className="text-sm font-semibold">Requests to review</span>
        <Select aria-label="Status" className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value as LeaveStatus | "all"); setPage(1); }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="all">All</option>
        </Select>
      </div>
      {requests.error && <div className="p-4"><Alert>{requests.error}</Alert></div>}
      {requests.loading && !data && <SkeletonRows rows={3} />}
      {data?.items.length === 0 && <EmptyState title={status === "pending" ? "Nothing to review" : "No requests"} description={status === "pending" ? "You're all caught up." : undefined} />}
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
        {data?.items.map((request) => (
          <RequestRow
            key={request._id}
            request={request}
            showPerson
            actions={
              request.status === "pending" && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setOpenId(openId === request._id ? null : request._id)}>
                    {openId === request._id ? "Hide details" : "Details"}
                  </Button>
                  <Button size="sm" loading={busyId === request._id} onClick={() => void decide(request, "approved")}>Approve</Button>
                  <Button size="sm" variant="secondary" disabled={busyId === request._id} onClick={() => void decide(request, "rejected")}>Reject</Button>
                </>
              )
            }
          >
            {openId === request._id && <LeaveContext request={request} />}
          </RequestRow>
        ))}
      </ul>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPage={setPage} />}
    </Card>
  );
}

function LeaveView() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const canApprove = user!.role !== "employee";
  const canApply = user!.role !== "admin";
  const param = params.get("tab");
  const fallback = canApply ? "mine" : "approvals";
  const tab = param === "calendar" ? "calendar" : param === "approvals" && canApprove ? "approvals" : fallback;
  const tabs = [
    ...(canApply ? [{ value: "mine", label: "My leave" }] : []),
    ...(canApprove ? [{ value: "approvals", label: "Approvals" }] : []),
    { value: "calendar", label: "Team calendar" },
  ];

  return (
    <>
      <PageHeader title="Leave" description={canApply ? "Request time off and track your balance." : "Review leave requests across the organisation."} />
      <Tabs value={tab} onChange={(value) => router.replace(value === fallback ? pathname : `${pathname}?tab=${value}`, { scroll: false })} tabs={tabs} />
      {tab === "mine" && <MyLeave />}
      {tab === "approvals" && <Approvals />}
      {tab === "calendar" && <TeamCalendar />}
    </>
  );
}

export default function LeavePage() {
  return (
    <ProtectedRoute>
      <Suspense>
        <LeaveView />
      </Suspense>
    </ProtectedRoute>
  );
}
