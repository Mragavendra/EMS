"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Icon, IconName, Logo } from "@/components/ui/icons";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "users", title: "People", text: "Profiles, departments, reporting lines and a full employee directory." },
  { icon: "tasks", title: "Tasks & reviews", text: "Assign work to one or many, discuss it, attach files and sign it off." },
  { icon: "clock", title: "Attendance", text: "One-tap check-in, monthly calendars and manager corrections." },
  { icon: "calendar", title: "Leave", text: "Balances, approvals with team context, and a shared calendar." },
  { icon: "chart", title: "Reports", text: "Completion, attendance and leave by person or department, as CSV." },
  { icon: "shield", title: "Secure by default", text: "Role-based access, enforced password changes and a full audit log." },
];

/** A static, CSS-only preview of the dashboard for the hero. */
function ProductPreview() {
  const bars = [62, 80, 45, 90, 70, 55, 85];
  return (
    <div className="relative mx-auto mt-16 w-full max-w-5xl">
      <div className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-[40px] bg-linear-to-b from-indigo-500/20 via-violet-500/10 to-transparent blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/90 shadow-[0_30px_80px_-20px_rgba(30,27,75,0.35)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex items-center gap-1.5 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
          <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
          <span className="size-2.5 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        </div>
        <div className="grid grid-cols-[180px_1fr] text-left max-sm:grid-cols-1" aria-hidden>
          <div className="hidden space-y-1 border-r border-zinc-100 bg-zinc-50/80 p-4 sm:block">
            {["Dashboard", "Tasks", "Attendance", "Leave", "Reports"].map((label, i) => (
              <div key={label} className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium ${i === 0 ? "bg-linear-to-r from-indigo-50 to-violet-50 text-indigo-700 ring-1 ring-indigo-100" : "text-zinc-500"}`}>{label}</div>
            ))}
          </div>
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["In today", "42/48", "text-emerald-600"], ["On leave", "3", "text-indigo-600"], ["Open tasks", "128", "text-zinc-900 dark:text-white"], ["Overdue", "4", "text-red-600"]].map(([label, value, color]) => (
                <div key={label} className="rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
                  <p className="text-[10px] font-medium text-zinc-500">{label}</p>
                  <p className={`mt-1 text-lg font-semibold ${color}`}>{value}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
              <div className="rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
                <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">Task completion</p>
                <div className="mt-4 flex h-24 items-end gap-2">
                  {bars.map((h, i) => (
                    <div key={i} className="flex-1 rounded-t-md bg-linear-to-t from-indigo-600 to-violet-400" style={{ height: `${h}%`, opacity: 0.55 + i * 0.06 }} />
                  ))}
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
                <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">Needs review</p>
                {["Q4 budget draft", "Onboarding flow", "Vendor contract"].map((t, i) => (
                  <div key={t} className="flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 text-[11px] dark:bg-zinc-800/60">
                    <span className="text-zinc-700 dark:text-zinc-300">{t}</span>
                    <span className={`size-1.5 rounded-full ${["bg-violet-500", "bg-amber-500", "bg-emerald-500"][i]}`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  return (
    <div className="relative flex min-h-screen flex-1 flex-col overflow-hidden">
      <div className="pointer-events-none absolute left-1/2 top-[-280px] size-[900px] -translate-x-1/2 rounded-full bg-indigo-400/20 blur-[140px] dark:bg-indigo-600/20" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(rgb(161_161_170/0.35)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_65%)] dark:opacity-20"
        aria-hidden
      />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Link
          href="/login"
          className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 transition-colors hover:bg-white dark:text-zinc-200 dark:ring-zinc-800 dark:hover:bg-zinc-900"
        >
          Sign in
        </Link>
      </header>

      <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-6 pb-24 pt-14 text-center sm:pt-20">
        <span className="inline-flex animate-fade-in items-center gap-2 rounded-full border border-indigo-200/70 bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700 shadow-xs backdrop-blur dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300">
          <Icon name="sparkles" className="size-3.5" /> Employee management, done properly
        </span>
        <h1 className="mt-6 max-w-3xl animate-fade-in text-5xl font-semibold leading-[1.05] tracking-tight text-zinc-950 sm:text-6xl dark:text-white">
          Run your whole team{" "}
          <span className="bg-linear-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent">from one place</span>
        </h1>
        <p className="mt-6 max-w-xl animate-fade-in text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
          People, tasks, attendance and leave, with the right view for admins, managers and employees.
        </p>
        <div className="mt-9 flex animate-fade-in flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-linear-to-b from-indigo-500 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_30px_-8px_rgba(99,102,241,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_14px_36px_-8px_rgba(99,102,241,0.8)]"
          >
            Sign in to EMS
            <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
          </Link>
          <span className="text-sm text-zinc-500">Accounts are created by your administrator</span>
        </div>

        <ProductPreview />

        <section className="mt-28 w-full">
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">Built for how teams actually work</h2>
          <p className="mx-auto mt-3 max-w-xl text-zinc-500">Every screen adapts to your role, so people only see what they need.</p>
          <div className="mt-12 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="group rounded-2xl border border-zinc-200/80 bg-white/70 p-6 backdrop-blur transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(30,27,75,0.25)] dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-indigo-500 to-violet-600 text-white shadow-[0_6px_16px_-4px_rgba(99,102,241,0.6)]">
                  <Icon name={feature.icon} className="size-5" />
                </span>
                <p className="mt-4 font-semibold text-zinc-900 dark:text-zinc-100">{feature.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{feature.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative border-t border-zinc-200/70 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
        EMS · Employee management system
      </footer>
    </div>
  );
}
