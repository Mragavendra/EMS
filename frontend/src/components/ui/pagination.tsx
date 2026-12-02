"use client";

import { cx } from "./cn";
import { Icon } from "./icons";

/** Page numbers to show: always first and last, the current page and its neighbours, with gaps. */
function pageList(page: number, pages: number): (number | "gap")[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export function Pagination({
  page,
  pages,
  total,
  limit,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  /** Items per page, used for the "Showing 1–7 of 19" text. */
  limit?: number;
  onPage: (page: number) => void;
}) {
  if (total === 0) return null;
  const from = limit ? (page - 1) * limit + 1 : null;
  const to = limit ? Math.min(total, page * limit) : null;
  const arrow = "flex size-8 items-center justify-center rounded-lg text-zinc-500 ring-1 ring-inset ring-zinc-200 transition-colors hover:bg-white hover:text-indigo-700 hover:ring-indigo-200 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-sm text-zinc-500">
      <span>
        {from !== null ? (
          <>Showing <span className="font-medium text-zinc-800">{from}–{to}</span> of <span className="font-medium text-zinc-800">{total}</span></>
        ) : (
          <><span className="font-medium text-zinc-800">{total}</span> result{total === 1 ? "" : "s"}</>
        )}
      </span>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          <button type="button" className={arrow} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            <Icon name="chevronDown" className="size-4 rotate-90" strokeWidth={2} />
          </button>
          {pageList(page, pages).map((p, i) =>
            p === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-zinc-400">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPage(p)}
                aria-current={p === page ? "page" : undefined}
                className={cx(
                  "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-medium tabular-nums transition-all",
                  p === page
                    ? "bg-linear-to-b from-indigo-500 to-violet-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_12px_-4px_rgba(99,102,241,0.6)]"
                    : "text-zinc-600 ring-1 ring-inset ring-zinc-200 hover:bg-white hover:text-indigo-700 hover:ring-indigo-200",
                )}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" className={arrow} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
            <Icon name="chevronDown" className="size-4 -rotate-90" strokeWidth={2} />
          </button>
        </nav>
      )}
    </div>
  );
}
