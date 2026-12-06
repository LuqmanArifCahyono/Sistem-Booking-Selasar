"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ redirectTo: "/" })}
      className="inline-flex min-h-10 w-full cursor-pointer items-center justify-start rounded-xl border border-line bg-surface px-4 py-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
    >
      Keluar
    </button>
  );
}
