"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error ke console untuk debugging
    console.error("Unhandled error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center transition-colors">
      <div className="mb-6 text-6xl font-black text-status-cancelled/40">
        😵
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Terjadi kesalahan
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        Maaf, halaman ini tidak dapat dimuat. Silakan coba lagi.
      </p>
      <button
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-foreground shadow-[0_8px_24px_rgba(12,59,46,0.08)] hover:bg-surface-muted transition-colors cursor-pointer"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
        Muat Ulang
      </button>
      <p className="mt-4 text-xs text-muted">
        Jika masalah berlanjut, kembali ke halaman beranda.
      </p>
      <Link
        href="/"
        className="mt-2 text-xs font-semibold text-accent hover:underline"
      >
        Kembali ke Beranda
      </Link>
    </main>
  );
}
