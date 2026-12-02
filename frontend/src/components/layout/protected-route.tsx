"use client";

import { useEffect, ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import type { Role } from "@/types";
import { AppShell } from "@/components/layout/app-shell";
import { Spinner } from "@/components/ui";

const ALL_ROLES: Role[] = ["admin", "manager", "employee"];

/**
 * Shows the page only to signed-in users with one of `allowedRoles`, inside
 * the app shell. The API enforces the same rules; this only keeps people out
 * of screens they can't use.
 */
export function ProtectedRoute({
  allowedRoles = ALL_ROLES,
  children,
  bare = false,
}: {
  allowedRoles?: Role[];
  children: ReactNode;
  /** Render without the app shell (used by the forced password change screen). */
  bare?: boolean;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = Boolean(user && allowedRoles.includes(user.role));
  const mustChange = Boolean(user?.mustChangePassword) && pathname !== "/change-password";

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (mustChange) router.replace("/change-password");
    else if (!allowed) router.replace("/dashboard");
  }, [user, loading, allowed, mustChange, router, pathname]);

  if (loading || !user || !allowed || mustChange) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center">
        <Spinner label="Loading" />
      </div>
    );
  }
  return bare ? <>{children}</> : <AppShell>{children}</AppShell>;
}
