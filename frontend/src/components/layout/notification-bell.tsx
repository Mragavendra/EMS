"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { Notification } from "@/types";
import { cx } from "@/components/ui";

const POLL_MS = 60_000;

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ items: Notification[]; unreadCount: number }>("/api/notifications", { query: { limit: 15 } });
      setItems(data.items);
      setUnread(data.unreadCount);
    } catch {
      // The bell is non-essential; try again on the next poll.
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openItem(item: Notification) {
    setOpen(false);
    if (!item.read) {
      setItems((current) => current.map((n) => (n._id === item._id ? { ...n, read: true } : n)));
      setUnread((count) => Math.max(0, count - 1));
      void apiFetch(`/api/notifications/${item._id}/read`, { method: "PATCH" }).catch(() => undefined);
    }
    if (item.link) router.push(item.link);
  }

  async function markAll() {
    setItems((current) => current.map((n) => ({ ...n, read: true })));
    setUnread(0);
    await apiFetch("/api/notifications/read-all", { method: "POST" }).catch(() => undefined);
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void load();
        }}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative rounded-full p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5" aria-hidden>
          <path d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-linear-to-br from-rose-500 to-red-600 px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-white dark:ring-zinc-950">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[24rem] max-w-[calc(100vw-2rem)] animate-pop overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-950/5 dark:bg-zinc-900 dark:ring-white/10">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3.5 dark:border-zinc-800">
            <p className="text-sm font-semibold tracking-tight">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => void markAll()} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Mark all as read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-zinc-500">You&apos;re all caught up.</li>}
            {items.map((item) => (
              <li key={item._id}>
                <button
                  type="button"
                  onClick={() => void openItem(item)}
                  className={cx(
                    "flex w-full gap-3 border-b border-zinc-100 px-4 py-3 text-left text-sm last:border-0 hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900",
                    !item.read && "bg-indigo-50/50 dark:bg-indigo-500/[0.06]",
                  )}
                >
                  <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", item.read ? "bg-transparent" : "bg-indigo-600")} aria-hidden />
                  <span className="flex-1">
                    <span className="block text-zinc-800 dark:text-zinc-200">{item.message}</span>
                    <span className="mt-0.5 block text-xs text-zinc-500">{timeAgo(item.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
