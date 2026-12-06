import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center transition-colors">
      <div className="mb-6 text-6xl font-black text-accent/40">404</div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        Link yang Anda buka tidak ada, sudah dihapus, atau salah ketik.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-foreground shadow-[0_8px_24px_rgba(12,59,46,0.08)] hover:bg-surface-muted transition-colors"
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
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a2 2 0 002 2h10a2 2 0 002-2V10"
          />
        </svg>
        Kembali ke Katalog
      </Link>
    </main>
  );
}
