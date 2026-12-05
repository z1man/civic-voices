import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Admin console", template: "%s · Admin · Civic Voices" },
  robots: { index: false, follow: false },
};

/** Admin console — advisors and student leaders only. Pages still check `can()` for specific permissions. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole("admin", "leader");
  const cookieStore = await cookies();
  return (
    <AdminShell user={user} defaultSidebarOpen={cookieStore.get("sidebar_state")?.value !== "false"}>
      {children}
    </AdminShell>
  );
}
