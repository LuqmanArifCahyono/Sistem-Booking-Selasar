"use client";

import { signOut } from "next-auth/react";

/**
 * Mengakhiri sesi Auth.js tanpa redirect lintas origin dari server NextAuth,
 * lalu mengarahkan pengguna ke halaman beranda pada origin aktif yang sama.
 */
export async function signOutAndGoHome(): Promise<void> {
  try {
    await signOut({ redirect: false });
  } finally {
    if (typeof window !== "undefined") {
      window.location.href = `${window.location.origin}/`;
    }
  }
}
