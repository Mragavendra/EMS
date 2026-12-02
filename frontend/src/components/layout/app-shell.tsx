"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useApi } from "@/hooks/use-api";
import type { CompanySettings, Role } from "@/types";
import { NotificationBell } from "./notification-bell";
import { Icon, IconName, LogoMark } from "@/components/ui/icons";
import { Avatar, Badge, ROLE_TONE, cx } from "@/components/ui";

interface NavItem {
  href: string;
  label: string;
  roles: Role[];
  icon: IconName;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", roles: ["admin", "manager", "employee"], icon: "home" },
      { href: "/tasks", label: "Tasks", roles: ["admin", "manager", "employee"], icon: "tasks" },
      { href: "/attendance", label: "Attendance", roles: ["admin", "manager", "employee"], icon: "clock" },
      { href: "/leave", label: "Leave", roles: ["admin", "manager", "employee"], icon: "calendar" },
      { href: "/holidays", label: "Holidays", roles: ["admin", "manager", "employee"], icon: "sun" },
    ],
  },
  {
    section: "People",
    items: [
      { href: "/employees", label: "Employees", roles: ["admin", "manager"], icon: "users" },
      { href: "/departments", label: "Departments", roles: ["admin"], icon: "building" },
      { href: "/reports", label: "Reports", roles: ["admin", "manager"], icon: "chart" },
    ],
  },
  {
    section: "Administration",
    items: [
      { href: "/settings", label: "Settings", roles: ["admin"], icon: "settings" },
      { href: "/audit", label: "Audit log", roles: ["admin"], icon: "audit" },
    ],
  },
];

function Sidebar({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const settings = useApi<CompanySettings>("/api/settings");
  const companyName = settings.data?.companyName || "EMS";

  return (
    <div className="flex h-full flex-col border-r border-white/80 bg-white/70 text-zinc-600 shadow-[1px_0_0_rgba(24,24,27,0.04),8px_0_32px_-24px_rgba(67,56,202,0.25)] backdrop-blur-2xl">
      <div className="flex h-16 items-center px-5">
        <Link href="/dashboard" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          <LogoMark />
          <span className="truncate text-[16px] font-semibold tracking-tight text-zinc-900">{companyName}</span>
        </Link>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {NAV.map((group) => {
          const items = group.items.filter((item) => item.roles.includes(role));
          if (!items.length) return null;
          return (
            <div key={group.section}>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{group.section}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const label = item.href === "/employees" && role === "manager" ? "My team" : item.label;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-linear-to-r from-indigo-50 via-violet-50 to-white text-indigo-700 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.14),0_2px_8px_-4px_rgba(99,102,241,0.3)]"
                          : "text-zinc-600 hover:bg-zinc-900/[0.04] hover:text-zinc-900",
                      )}
                    >
                      {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-linear-to-b from-indigo-400 to-violet-500" aria-hidden />}
                      <Icon name={item.icon} className={cx("size-[18px] shrink-0", active ? "text-indigo-600" : "text-zinc-400 group-hover:text-zinc-600")} />
                      {label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {user && (
        <div className="p-3">
          <div className="flex items-center gap-3 rounded-xl bg-linear-to-br from-white to-indigo-50/60 px-2.5 py-2.5 ring-1 ring-zinc-900/[0.06] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]">
            <Avatar name={user.name} src={user.avatarUrl} size="sm" />
            <Link href="/profile" onClick={onNavigate} className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-900">{user.name}</p>
              <p className="truncate text-xs capitalize text-zinc-500">{user.designation || user.role}</p>
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white hover:text-rose-600"
            >
              <Icon name="logout" className="size-[18px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full p-0.5 pr-2 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <Avatar name={user.name} src={user.avatarUrl} size="sm" />
        <Icon name="chevronDown" className="size-3.5 text-zinc-400" strokeWidth={2} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 animate-pop overflow-hidden rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-zinc-950/5 dark:bg-zinc-900 dark:ring-white/10">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <Avatar name={user.name} src={user.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-zinc-500">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-2.5 pb-2.5">
            <Badge tone={ROLE_TONE[user.role]}>{user.role}</Badge>
            {user.employeeCode && <span className="font-mono text-[11px] text-zinc-500">{user.employeeCode}</span>}
          </div>
          <div className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />
          <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Icon name="user" className="size-4 text-zinc-500" /> My profile
          </Link>
          <button role="menuitem" type="button" onClick={() => void logout()} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
            <Icon name="logout" className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Today() {
  const [label] = useState(() => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }));
  return <p className="hidden text-sm font-medium text-zinc-500 sm:block">{label}</p>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-1">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        <Sidebar role={user.role} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-zinc-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="relative h-full w-72 shadow-2xl">
            <Sidebar role={user.role} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/80 bg-white/60 px-4 shadow-[0_1px_0_rgba(24,24,27,0.04)] backdrop-blur-2xl sm:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="-ml-1 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
            aria-label="Open menu"
          >
            <Icon name="menu" className="size-5" />
          </button>
          <span className="lg:hidden"><LogoMark className="size-7" /></span>
          <Today />
          <div className="flex-1" />
          <div className="flex items-center gap-1.5">
            <NotificationBell />
            <div className="mx-1 h-6 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden />
            <UserMenu />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
