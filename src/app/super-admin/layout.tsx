import type { ReactNode } from "react";
import { connection } from "next/server";
import { requireRole, requirePasswordChanged } from "@/lib/guard";

export const instant = false;

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  await connection();
  const user = await requireRole(["SUPER_ADMIN"], "/super-admin");
  requirePasswordChanged(user);
  return <>{children}</>;
}
