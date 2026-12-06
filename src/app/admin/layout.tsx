import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSession } from "@/lib/admin/auth";
import { getAdminBadges } from "@/lib/admin/badges";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

/**
 * Renders the admin chrome only for signed-in admins. Pages still call
 * `requireAdmin()` themselves — this layout is presentation, not the gate.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session) return <>{children}</>;
  const badges = await getAdminBadges(session.userId);
  return (
    <AdminShell session={session} badges={badges}>
      {children}
    </AdminShell>
  );
}
