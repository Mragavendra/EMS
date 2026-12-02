"use client";

import { Fragment, ReactNode } from "react";
import { cx } from "./cn";
import { Card } from "./card";
import { Alert, EmptyState, SkeletonRows } from "./feedback";
import { Pagination } from "./pagination";

/** One column of a DataTable. */
export interface Column<T> {
  /** Unique key for the column. */
  key: string;
  header: ReactNode;
  /** What to render in each cell. */
  cell: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  /** Extra classes for the cells (e.g. "whitespace-nowrap", "font-mono"). */
  className?: string;
  /** Hide the column without removing it from the list (e.g. by role). */
  hidden?: boolean;
}

export interface DataTablePagination {
  page: number;
  pages: number;
  total: number;
  limit?: number;
  onPage: (page: number) => void;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  /** `undefined` while the first load is in progress. */
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  /** True while (re)loading; dims existing rows, or shows skeletons on first load. */
  loading?: boolean;
  error?: string | null;
  /** Shown when there are no rows. */
  empty?: { title: string; description?: string; action?: ReactNode };
  /** Filters/search shown above the table. */
  toolbar?: ReactNode;
  onRowClick?: (row: T) => void;
  /** Content shown in a full-width row under a row (for expandable details). */
  renderExpanded?: (row: T) => ReactNode | null;
  pagination?: DataTablePagination | null;
  /** Below this width the table scrolls horizontally. */
  minWidth?: number;
  /** Render without the surrounding card (when already inside one). */
  bare?: boolean;
}

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

/**
 * The app's single table component: columns are declared once and the table
 * handles loading, errors, empty states, row clicks, expandable rows and
 * pagination consistently everywhere.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error,
  empty = { title: "Nothing here yet" },
  toolbar,
  onRowClick,
  renderExpanded,
  pagination,
  minWidth = 720,
  bare = false,
}: DataTableProps<T>) {
  const visible = columns.filter((column) => !column.hidden);

  const body = (
    <>
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200/70 p-3">{toolbar}</div>
      )}
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      {!rows && loading && <SkeletonRows />}
      {rows && rows.length === 0 && <EmptyState title={empty.title} description={empty.description} action={empty.action} />}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-left text-sm" style={{ minWidth }}>
            <thead>
              <tr>
                {visible.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cx(
                      "border-b border-zinc-200/70 bg-linear-to-b from-zinc-50/90 to-zinc-50/40 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 first:pl-5 last:pr-5",
                      ALIGN[column.align ?? "left"],
                    )}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={cx("transition-opacity", loading && "opacity-60")}>
              {rows.map((row) => {
                const expanded = renderExpanded?.(row);
                return (
                  <Fragment key={rowKey(row)}>
                    <tr
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cx(onRowClick && "cursor-pointer transition-colors hover:bg-indigo-50/40")}
                    >
                      {visible.map((column) => (
                        <td
                          key={column.key}
                          className={cx(
                            "border-b border-zinc-100 px-4 py-3.5 align-middle text-zinc-700 first:pl-5 last:pr-5",
                            ALIGN[column.align ?? "left"],
                            column.className,
                          )}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={visible.length} className="border-b border-zinc-100 bg-zinc-50/70 px-5 py-3">
                          {expanded}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pagination && rows && rows.length > 0 && <Pagination {...pagination} />}
    </>
  );

  return bare ? body : <Card padded={false} className="overflow-hidden">{body}</Card>;
}
