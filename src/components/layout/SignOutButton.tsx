"use client";

import { signOutAndGoHome } from "@/lib/client-signout";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void signOutAndGoHome()}
      className={
        compact
                  ? "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-red-700"
                  : "inline-flex min-h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-red-700"
      }
    >
      Keluar
    </button>
  );
}
