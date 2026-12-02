import { ReactNode } from "react";
import { cx } from "./cn";
import { Icon, IconName } from "./icons";

export function Alert({ children, tone = "red" }: { children: ReactNode; tone?: "red" | "amber" | "green" | "blue" }) {
  const styles = {
    red: { box: "border-red-200/80 bg-red-50/80 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300", icon: "alert" as const },
    amber: { box: "border-amber-200/80 bg-amber-50/80 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200", icon: "alert" as const },
    green: { box: "border-emerald-200/80 bg-emerald-50/80 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300", icon: "check" as const },
    blue: { box: "border-indigo-200/80 bg-indigo-50/70 text-indigo-900 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-200", icon: "sparkles" as const },
  }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={cx("flex animate-fade-in gap-3 rounded-xl border px-4 py-3 text-sm", styles.box)}>
      <Icon name={styles.icon} className="mt-px size-[18px] shrink-0 opacity-80" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 text-sm text-zinc-500" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-zinc-200 border-t-indigo-600 dark:border-zinc-800 dark:border-t-indigo-400" aria-hidden />
      {label && <span>{label}…</span>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70", className)} aria-hidden />;
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 p-5" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action, icon = "inbox" }: { title: string; description?: string; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="flex animate-fade-in flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-linear-to-b from-zinc-50 to-zinc-100 text-zinc-400 ring-1 ring-zinc-200/80 dark:from-zinc-800 dark:to-zinc-900 dark:ring-zinc-700/60">
        <Icon name={icon} className="size-6" />
      </div>
      <p className="font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
