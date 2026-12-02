import Link from "next/link";
import { ReactNode } from "react";
import { Icon, IconName, Logo } from "@/components/ui/icons";

const HIGHLIGHTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "tasks", title: "Work that moves", text: "Assign, review and track tasks with your whole team." },
  { icon: "clock", title: "Attendance in one tap", text: "Check in, check out, and see every month at a glance." },
  { icon: "calendar", title: "Leave without email chains", text: "Requests, approvals and balances in one place." },
];

/** Split-screen layout used by sign-in, password reset and password change. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-linear-to-br from-indigo-500 via-violet-500 to-fuchsia-500 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-32 -top-32 size-[520px] rounded-full bg-white/25 blur-[110px]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-40 right-0 size-[460px] rounded-full bg-sky-300/30 blur-[110px]" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          aria-hidden
        />
        <Link href="/" className="relative">
          <Logo inverted />
        </Link>
        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Everything your team needs,{" "}
            <span className="text-white/80">in one place.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur">
                  <Icon name={item.icon} className="size-5 text-white" />
                </span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-0.5 text-sm text-white/75">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/70">Secure sign-in · Role-based access · Full audit trail</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col items-center justify-center px-5 py-12 sm:px-10">
        <div className="pointer-events-none fixed right-0 top-0 -z-10 size-[420px] rounded-full bg-violet-200/40 blur-[100px]" aria-hidden />
        <Link href="/" className="mb-10 lg:hidden">
          <Logo />
        </Link>
        <div className="w-full max-w-[400px] animate-fade-in rounded-3xl border border-white/80 bg-white/70 p-8 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_24px_60px_-28px_rgba(67,56,202,0.35)] ring-1 ring-zinc-900/[0.04] backdrop-blur-xl sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">{title}</h1>
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-zinc-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-zinc-500">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
