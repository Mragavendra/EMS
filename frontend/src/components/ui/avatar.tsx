"use client";

import { useState } from "react";
import { initials } from "@/lib/format";
import { cx } from "./cn";

const AVATAR_GRADIENTS = [
  "from-indigo-500 to-violet-500",
  "from-sky-500 to-indigo-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-rose-500 to-pink-500",
  "from-violet-500 to-fuchsia-500",
  "from-cyan-500 to-sky-500",
];

export function Avatar({ name, size = "md", src }: { name: string; size?: "sm" | "md" | "lg" | "xl"; src?: string | null }) {
  const sizes = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-16 text-xl", xl: "size-24 text-3xl" };
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        className={cx("inline-block shrink-0 rounded-full bg-zinc-100 object-cover ring-2 ring-white", sizes[size])}
      />
    );
  }
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-linear-to-br font-semibold text-white ring-2 ring-white dark:ring-zinc-900",
        AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length],
        sizes[size],
      )}
      aria-hidden
    >
      {initials(name) || "?"}
    </span>
  );
}
