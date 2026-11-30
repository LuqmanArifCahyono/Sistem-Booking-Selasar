import type { ReactNode } from "react";
import { connection } from "next/server";
import { requireRole, requirePasswordChanged } from "@/lib/guard";

export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await connection();
  const user = await requireRole(["ADMIN", "SUPER_ADMIN"], "/admin");
  requirePasswordChanged(user);
  return <>{children}</>;
}
