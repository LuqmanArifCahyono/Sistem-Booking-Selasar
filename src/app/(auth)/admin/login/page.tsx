import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";

export const instant = false;

export default async function AdminLoginPage() {
  await connection();
  const user = await getSessionUser();
  if (user) {
    redirect(homePathForRole(user.role));
  }
  redirect("/");
}
