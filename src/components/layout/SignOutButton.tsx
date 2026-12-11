"use client";

import { signOutAndGoHome } from "@/lib/client-signout";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void signOutAndGoHome()}
      className={
        compact
          ? "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
          : "inline-flex min-h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
      }
    >
      Keluar
    </button>
  );
}
