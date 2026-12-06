import type { ReactNode } from "react";
import { connection } from "next/server";
import { requireRole, requirePasswordChanged } from "@/lib/guard";

export const instant = false;

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  await connection();
  const user = await requireRole(["SUPER_ADMIN"], "/super-admin");
  requirePasswordChanged(user);
  return (
    <>
      {/* Tipografi acuan SpaceAnyar, hanya dimuat untuk panel super admin */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      />
      {children}
    </>
  );
}
