import { ReactNode } from "react";
import { cx } from "./cn";

export function Table({ children, minWidth = 720 }: { children: ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cx(
        "border-b border-zinc-200/70 bg-linear-to-b from-zinc-50/90 to-zinc-50/40 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 first:pl-5 last:pr-5 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <td className={cx("border-b border-zinc-100 px-4 py-3.5 align-middle text-zinc-700 first:pl-5 last:pr-5 dark:border-zinc-800/70 dark:text-zinc-300 [tr:last-child_&]:border-b-0", className)}>
      {children}
    </td>
  );
}
