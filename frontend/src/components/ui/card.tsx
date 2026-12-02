import { ReactNode } from "react";
import { cx } from "./cn";
import { Icon, IconName } from "./icons";

export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <div
      className={cx(
        "rounded-2xl border border-white/80 bg-white/75 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-16px_rgba(67,56,202,0.18)] ring-1 ring-zinc-900/[0.04] backdrop-blur-xl",
        padded && "p-5 sm:p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex animate-fade-in flex-wrap items-end justify-between gap-4 pb-1">
      <div className="min-w-0">
        <h1 className="bg-linear-to-r from-zinc-950 via-indigo-950 to-violet-900 bg-clip-text pb-0.5 text-[28px] font-semibold leading-tight tracking-tight text-transparent">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">{children}</h2>
      {action}
    </div>
  );
}

const STAT_TONES = {
  default: { value: "text-zinc-950", chip: "bg-linear-to-br from-slate-500 to-slate-700 text-white shadow-[0_4px_12px_-4px_rgba(71,85,105,0.6)]" },
  good: { value: "text-zinc-950", chip: "bg-linear-to-br from-emerald-400 to-teal-600 text-white shadow-[0_4px_12px_-4px_rgba(16,185,129,0.6)]" },
  warn: { value: "text-amber-600", chip: "bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-[0_4px_12px_-4px_rgba(245,158,11,0.6)]" },
  bad: { value: "text-rose-600", chip: "bg-linear-to-br from-rose-400 to-red-600 text-white shadow-[0_4px_12px_-4px_rgba(225,29,72,0.6)]" },
  info: { value: "text-zinc-950", chip: "bg-linear-to-br from-indigo-400 to-violet-600 text-white shadow-[0_4px_12px_-4px_rgba(99,102,241,0.6)]" },
};

export function StatCard({
  label,
  value,
  tone = "default",
  hint,
  icon,
}: {
  label: string;
  value: ReactNode;
  tone?: keyof typeof STAT_TONES;
  hint?: string;
  icon?: IconName;
}) {
  const t = STAT_TONES[tone];
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/80 bg-white/75 p-5 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-16px_rgba(67,56,202,0.18)] ring-1 ring-zinc-900/[0.04] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_20px_40px_-18px_rgba(67,56,202,0.3)]">
      <div className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-linear-to-br from-indigo-200/40 to-violet-200/30 blur-2xl transition-opacity group-hover:opacity-100" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        {icon && (
          <span className={cx("relative flex size-9 shrink-0 items-center justify-center rounded-xl", t.chip)}>
            <Icon name={icon} className="size-[18px]" />
          </span>
        )}
      </div>
      <p className={cx("relative mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums", t.value)}>{value}</p>
      {hint && <p className="mt-2 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
