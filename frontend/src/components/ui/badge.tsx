import { ReactNode } from "react";
import { cx } from "./cn";

type Tone = "gray" | "blue" | "green" | "amber" | "red" | "indigo" | "purple";
const TONES: Record<Tone, { pill: string; dot: string }> = {
  gray: { pill: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300", dot: "bg-zinc-400" },
  blue: { pill: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300", dot: "bg-sky-500" },
  green: { pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300", dot: "bg-emerald-500" },
  amber: { pill: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300", dot: "bg-amber-500" },
  red: { pill: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300", dot: "bg-red-500" },
  indigo: { pill: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300", dot: "bg-indigo-500" },
  purple: { pill: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300", dot: "bg-violet-500" },
};

export function Badge({ children, tone = "gray", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone].pill, className)}>
      <span className={cx("size-1.5 rounded-full", TONES[tone].dot)} aria-hidden />
      {children}
    </span>
  );
}

export const STATUS_TONE = { pending: "gray", in_progress: "blue", in_review: "purple", completed: "green" } as const;
export const PRIORITY_TONE = { low: "gray", medium: "amber", high: "red" } as const;
export const LEAVE_TONE = { pending: "amber", approved: "green", rejected: "red", cancelled: "gray" } as const;
export const ROLE_TONE = { admin: "purple", manager: "indigo", employee: "gray" } as const;
