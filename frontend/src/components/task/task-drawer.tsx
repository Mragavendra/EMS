"use client";

import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import {
  formatBytes, formatDate, isOverdue, PRIORITY_LABEL, STATUS_LABEL, timeAgo,
} from "@/lib/format";
import type { Attachment, AuditEntry, Comment, Task, TaskStatus } from "@/types";
import { useConfirm, useToast } from "@/components/providers/feedback-provider";
import {
  Alert, Avatar, Badge, Button, Drawer, PRIORITY_TONE, STATUS_TONE, Select, Spinner, Tabs, Textarea,
} from "@/components/ui";

const MAX_UPLOAD_MB = 5;

export function TaskDrawer({
  taskId,
  onClose,
  onChanged,
  onEdit,
  onDeleted,
}: {
  taskId: string;
  onClose: () => void;
  onChanged: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDeleted: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<"comments" | "files" | "activity">("comments");
  const task = useApi<Task>(`/api/tasks/${taskId}`);
  const comments = useApi<Comment[]>(tab === "comments" ? `/api/tasks/${taskId}/comments` : null);
  const files = useApi<Attachment[]>(tab === "files" ? `/api/tasks/${taskId}/attachments` : null);
  const activity = useApi<AuditEntry[]>(tab === "activity" ? `/api/tasks/${taskId}/activity` : null);
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const data = task.data;
  const isCreator = Boolean(data && user?.role === "manager" && data.assignedBy?._id === user._id);
  const isAssignee = Boolean(data && data.assignedTo?._id === user?._id);
  const canManage = isCreator || user?.role === "admin";
  const canChangeStatus = canManage || isAssignee;
  const canAddFiles = isCreator || isAssignee;

  async function review(decision: "accept" | "send_back") {
    let comment: string | undefined;
    if (decision === "send_back") {
      const note = await confirm({
        title: "Send back for changes?",
        confirmLabel: "Send back",
        requireNote: { label: "What needs to change?", placeholder: "e.g. Please add the test results" },
      });
      if (!note) return;
      comment = note;
    }
    try {
      const updated = await apiFetch<Task>(`/api/tasks/${taskId}/review`, { method: "PATCH", body: { decision, comment } });
      task.setData(updated);
      onChanged(updated);
      toast(decision === "accept" ? "Accepted and marked completed" : "Sent back with your comment");
      if (tab === "comments") void comments.reload();
      if (tab === "activity") void activity.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function changeStatus(status: TaskStatus) {
    try {
      const updated = await apiFetch<Task>(`/api/tasks/${taskId}/status`, { method: "PATCH", body: { status } });
      task.setData(updated);
      onChanged(updated);
      toast(`Moved to ${STATUS_LABEL[status].toLowerCase()}`);
      if (tab === "activity") void activity.reload();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function postComment(event: FormEvent) {
    event.preventDefault();
    if (!comment.trim()) return;
    setPosting(true);
    try {
      const created = await apiFetch<Comment>(`/api/tasks/${taskId}/comments`, { method: "POST", body: { body: comment } });
      comments.setData((current) => [...(current ?? []), created]);
      setComment("");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setPosting(false);
    }
  }

  async function deleteComment(id: string) {
    if (!(await confirm({ title: "Delete comment?", confirmLabel: "Delete", danger: true }))) return;
    try {
      await apiFetch(`/api/tasks/${taskId}/comments/${id}`, { method: "DELETE" });
      comments.setData((current) => (current ?? []).filter((c) => c._id !== id));
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return toast(`Files must be ${MAX_UPLOAD_MB} MB or smaller`, "error");
    const form = new FormData();
    form.append("file", file);
    setUploading(true);
    try {
      const created = await apiFetch<Attachment>(`/api/tasks/${taskId}/attachments`, { method: "POST", body: form });
      files.setData((current) => [created, ...(current ?? [])]);
      toast(`Uploaded ${created.filename}`);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setUploading(false);
    }
  }

  async function removeFile(file: Attachment) {
    if (!(await confirm({ title: `Remove ${file.filename}?`, confirmLabel: "Remove", danger: true }))) return;
    try {
      await apiFetch(`/api/tasks/${taskId}/attachments/${file._id}`, { method: "DELETE" });
      files.setData((current) => (current ?? []).filter((f) => f._id !== file._id));
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  async function deleteTask() {
    if (!data) return;
    const ok = await confirm({
      title: "Delete this task?",
      message: `"${data.title}" and its comments and files will be permanently removed.`,
      confirmLabel: "Delete task",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      toast("Task deleted");
      onDeleted();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  }

  return (
    <Drawer open onClose={onClose} title={data?.title ?? "Task"}>
      {task.error && <Alert>{task.error}</Alert>}
      {!data && !task.error && <Spinner label="Loading task" />}
      {data && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[data.status]}>{STATUS_LABEL[data.status]}</Badge>
            <Badge tone={PRIORITY_TONE[data.priority]}>{PRIORITY_LABEL[data.priority]} priority</Badge>
            {isOverdue(data.dueDate, data.status) && <Badge tone="red">Overdue</Badge>}
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-zinc-500">Assigned to</dt>
              <dd className="mt-1 font-medium">{data.assignedTo?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Assigned by</dt>
              <dd className="mt-1 font-medium">{data.assignedBy?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Due</dt>
              <dd className="mt-1 font-medium">{formatDate(data.dueDate, { weekday: "short" })}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">{data.completedAt ? "Completed" : "Created"}</dt>
              <dd className="mt-1 font-medium">{formatDate(data.completedAt ?? data.createdAt)}</dd>
            </div>
          </dl>

          {data.description ? (
            <p className="whitespace-pre-wrap rounded-lg bg-zinc-50 p-4 text-sm text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">{data.description}</p>
          ) : (
            <p className="text-sm text-zinc-500">No description.</p>
          )}

          {canManage && data.status === "in_review" && (
            <Alert tone="blue">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{data.assignedTo?.name ?? "The assignee"} submitted this for review{data.submittedAt ? ` ${timeAgo(data.submittedAt)}` : ""}.</span>
                <span className="flex gap-2">
                  <Button size="sm" onClick={() => void review("accept")}>Accept</Button>
                  <Button size="sm" variant="secondary" onClick={() => void review("send_back")}>Send back</Button>
                </span>
              </div>
            </Alert>
          )}
          {!canManage && isAssignee && data.status === "in_review" && (
            <Alert tone="blue">Waiting for {data.assignedBy?.name ?? "your manager"} to review.</Alert>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {canChangeStatus && !(isAssignee && !canManage && data.status === "completed") && (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-zinc-500">Status</span>
                <Select className="w-auto" value={data.status} onChange={(e) => void changeStatus(e.target.value as TaskStatus)}>
                  {(Object.keys(STATUS_LABEL) as TaskStatus[])
                    .filter((status) => canManage || status !== "completed")
                    .map((status) => (
                      <option key={status} value={status}>
                        {!canManage && status === "in_review" ? "Submit for review" : STATUS_LABEL[status]}
                      </option>
                    ))}
                </Select>
              </label>
            )}
            <div className="flex-1" />
            {canManage && (
              <>
                <Button variant="secondary" size="sm" onClick={() => onEdit(data)}>{isCreator ? "Edit" : "Edit / reassign"}</Button>
                <Button variant="ghost" size="sm" className="text-red-600 dark:text-red-400" onClick={() => void deleteTask()}>Delete</Button>
              </>
            )}
          </div>

          <div>
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "comments", label: "Comments" },
                { value: "files", label: "Files" },
                { value: "activity", label: "History" },
              ]}
            />
            <div className="pt-4">
              {tab === "comments" && (
                <div className="space-y-4">
                  {comments.loading && !comments.data && <Spinner />}
                  {comments.data?.length === 0 && <p className="text-sm text-zinc-500">No comments yet. Ask a question or share an update.</p>}
                  <ul className="space-y-4">
                    {comments.data?.map((c) => (
                      <li key={c._id} className="flex gap-3">
                        <Avatar name={c.author.name} src={c.author.avatarUrl} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm">
                            <span className="font-medium">{c.author.name}</span>{" "}
                            <span className="text-xs text-zinc-500">{timeAgo(c.createdAt)}</span>
                            {c.author._id === user?._id && (
                              <button type="button" onClick={() => void deleteComment(c._id)} className="ml-2 text-xs text-zinc-400 hover:text-red-600">
                                Delete
                              </button>
                            )}
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-zinc-700 dark:text-zinc-300">{c.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={postComment} className="space-y-2">
                      <Textarea
                        aria-label="Write a comment"
                        rows={3}
                        maxLength={2000}
                        placeholder="Write a comment…"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                      <div className="flex justify-end">
                        <Button type="submit" size="sm" loading={posting} disabled={!comment.trim()}>Comment</Button>
                      </div>
                    </form>
                </div>
              )}

              {tab === "files" && (
                <div className="space-y-3">
                  {canAddFiles && (
                    <div>
                      <input ref={fileInput} type="file" className="hidden" onChange={(e) => void upload(e)} />
                      <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileInput.current?.click()}>
                        Attach a file
                      </Button>
                      <span className="ml-2 text-xs text-zinc-500">Up to {MAX_UPLOAD_MB} MB</span>
                    </div>
                  )}
                  {files.loading && !files.data && <Spinner />}
                  {files.data?.length === 0 && <p className="text-sm text-zinc-500">No files attached.</p>}
                  <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-900 dark:border-zinc-800">
                    {files.data?.map((file) => (
                      <li key={file._id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <a
                            href={`/api/tasks/${taskId}/attachments/${file._id}/download`}
                            className="block truncate font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {file.filename}
                          </a>
                          <span className="text-xs text-zinc-500">
                            {formatBytes(file.size)} · {file.uploadedBy?.name} · {timeAgo(file.createdAt)}
                          </span>
                        </div>
                        {(file.uploadedBy?._id === user?._id || isCreator) && (
                          <button type="button" onClick={() => void removeFile(file)} className="text-xs text-zinc-400 hover:text-red-600">
                            Remove
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === "activity" && (
                <div>
                  {activity.loading && !activity.data && <Spinner />}
                  {activity.data?.length === 0 && <p className="text-sm text-zinc-500">No history yet.</p>}
                  <ol className="space-y-3 border-l border-zinc-200 pl-4 dark:border-zinc-800">
                    {activity.data?.map((entry) => (
                      <li key={entry._id} className="relative text-sm">
                        <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-zinc-950" aria-hidden />
                        <span className="font-medium">{entry.actor?.name ?? "System"}</span>{" "}
                        <span className="text-zinc-600 dark:text-zinc-400">{entry.summary.charAt(0).toLowerCase() + entry.summary.slice(1)}</span>
                        <span className="block text-xs text-zinc-500">{timeAgo(entry.createdAt)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
