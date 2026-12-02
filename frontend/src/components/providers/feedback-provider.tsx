"use client";

import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";
import { Button, Modal, Textarea, cx } from "@/components/ui";

// ---------- Toasts ----------

type ToastTone = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null);

// ---------- Confirm dialog ----------

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  /** Ask for a note (e.g. a rejection reason); the promise resolves to it. */
  requireNote?: { label: string; placeholder?: string };
}

type ConfirmFn = (options: ConfirmOptions) => Promise<string | false>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++nextId.current;
    setToasts((current) => [...current, { id, message, tone }]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), tone === "error" ? 7000 : 4000);
  }, []);

  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (value: string | false) => void }) | null>(null);
  const [note, setNote] = useState("");

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise((resolve) => {
        setNote("");
        setDialog({ ...options, resolve });
      }),
    [],
  );

  function close(result: string | false) {
    dialog?.resolve(result);
    setDialog(null);
  }

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <Modal
          open={Boolean(dialog)}
          onClose={() => close(false)}
          title={dialog?.title ?? ""}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
              <Button
                variant={dialog?.danger ? "danger" : "primary"}
                disabled={Boolean(dialog?.requireNote) && !note.trim()}
                onClick={() => close(dialog?.requireNote ? note.trim() : "confirmed")}
              >
                {dialog?.confirmLabel ?? "Confirm"}
              </Button>
            </>
          }
        >
          {dialog?.message && <div className="text-sm text-zinc-600 dark:text-zinc-300">{dialog.message}</div>}
          {dialog?.requireNote && (
            <label className="mt-3 block text-sm font-medium">
              {dialog.requireNote.label}
              <Textarea
                className="mt-1"
                rows={3}
                maxLength={500}
                value={note}
                placeholder={dialog.requireNote.placeholder}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          )}
        </Modal>
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.tone === "error" ? "alert" : "status"}
              className={cx(
                "pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] ring-1 ring-white/10 dark:bg-zinc-800",
              )}
            >
              <span
                className={cx(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                  t.tone === "success" && "bg-emerald-500 text-white",
                  t.tone === "error" && "bg-red-500 text-white",
                  t.tone === "info" && "bg-indigo-500 text-white",
                )}
                aria-hidden
              >
                {t.tone === "success" ? "✓" : t.tone === "error" ? "!" : "i"}
              </span>
              <span className="flex-1 leading-snug">{t.message}</span>
            </div>
          ))}
        </div>
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within FeedbackProvider");
  return ctx;
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within FeedbackProvider");
  return ctx;
}
