"use client";

import { cx } from "./cn";

/** Segmented control-style tabs. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-white/60 p-1 ring-1 ring-zinc-900/[0.06] backdrop-blur">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          type="button"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cx(
            "flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all",
            value === tab.value
              ? "bg-linear-to-b from-indigo-500 to-violet-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_12px_-4px_rgba(99,102,241,0.6)]"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200",
          )}
        >
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <span className="rounded-full bg-white/90 px-1.5 text-[11px] leading-[18px] text-indigo-700 ring-1 ring-indigo-200">{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
