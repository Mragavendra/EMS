"use client";

import { ButtonHTMLAttributes } from "react";
import { cx } from "./cn";
import { Icon, IconName } from "./icons";

type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary:
    "relative overflow-hidden bg-linear-to-b from-indigo-500 to-violet-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_4px_14px_-4px_rgba(99,102,241,0.65)] hover:from-indigo-500 hover:to-violet-500 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_20px_-4px_rgba(99,102,241,0.75)] active:translate-y-px",
  secondary:
    "bg-white/90 text-zinc-800 ring-1 ring-inset ring-zinc-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-white hover:ring-indigo-200 hover:text-indigo-700 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-800 dark:hover:bg-zinc-800",
  ghost: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-white",
  danger: "bg-linear-to-b from-rose-500 to-red-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_14px_-4px_rgba(225,29,72,0.55)] hover:from-rose-500 hover:to-red-500",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; loading?: boolean; icon?: IconName }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {loading ? (
        <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />
      ) : (
        icon && <Icon name={icon} className={size === "sm" ? "size-3.5" : "size-4"} strokeWidth={2} />
      )}
      {children}
    </button>
  );
}
