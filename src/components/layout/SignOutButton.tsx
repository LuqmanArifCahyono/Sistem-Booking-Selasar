"use client";

import { signOutAndGoHome } from "@/lib/client-signout";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void signOutAndGoHome()}
      className={
        compact
          ? "inline-flex min-h-10 w-auto cursor-pointer items-center justify-center rounded-control border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
          : "inline-flex min-h-10 w-full cursor-pointer items-center justify-start rounded-xl border border-line bg-surface px-4 py-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
      }
    >
      Keluar
    </button>
  );
}
