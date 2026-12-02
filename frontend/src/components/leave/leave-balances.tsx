import type { LeaveBalance } from "@/types";
import { capitalize } from "@/lib/format";
import { cx } from "@/components/ui";

const COLORS: Record<string, { ring: string; text: string }> = {
  casual: { ring: "stroke-sky-500", text: "text-sky-600 dark:text-sky-400" },
  sick: { ring: "stroke-rose-500", text: "text-rose-600 dark:text-rose-400" },
  earned: { ring: "stroke-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
  unpaid: { ring: "stroke-zinc-400", text: "text-zinc-500" },
};

function Ring({ pct, className }: { pct: number; className: string }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 44 44" className="size-12 -rotate-90" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" strokeWidth="5" className="stroke-zinc-100 dark:stroke-zinc-800" />
      <circle cx="22" cy="22" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className={cx("transition-all duration-700", className)} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
    </svg>
  );
}

export function LeaveBalances({ balances, compact = false }: { balances: LeaveBalance[]; compact?: boolean }) {
  return (
    <div className={cx("grid grid-cols-1 gap-3 sm:grid-cols-2", !compact && "lg:grid-cols-4")}>
      {balances.map((balance) => {
        const color = COLORS[balance.type] ?? COLORS.unpaid;
        const left = balance.remaining ?? 0;
        const pct = balance.allowance ? Math.max(0, Math.min(1, left / balance.allowance)) : 0;
        const extras = [
          balance.carriedForward ? `${balance.carriedForward} carried over` : "",
          balance.adjusted ? `${balance.adjusted > 0 ? "+" : ""}${balance.adjusted} adjusted` : "",
        ].filter(Boolean);
        return (
          <div key={balance.type} className="flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-zinc-900/40">
            {balance.allowance !== null ? (
              <div className="relative">
                <Ring pct={pct} className={color.ring} />
                <span className={cx("absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums", color.text)}>{left}</span>
              </div>
            ) : (
              <span className="flex size-12 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">∞</span>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{capitalize(balance.type)} leave</p>
              <p className="text-xs text-zinc-500">
                {balance.allowance === null ? `${balance.used} day(s) taken` : `${left} of ${balance.allowance} days left · ${balance.used} used`}
              </p>
              {extras.length > 0 && <p className="mt-0.5 text-xs text-zinc-500">{extras.join(" · ")}</p>}
              {balance.pending > 0 && <p className="mt-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">{balance.pending} day(s) pending</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
