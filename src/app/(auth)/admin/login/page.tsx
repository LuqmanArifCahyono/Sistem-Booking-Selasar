import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/auth/LoginForm";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Portal Pengelola Mitra — VeteranSpace",
  description: "Portal masuk eksklusif pengelola mitra workspace & super admin VeteranSpace",
};

export const instant = false;

export default async function AdminLoginPage() {
  await connection();
  const user = await getSessionUser();
  if (user) {
    redirect(homePathForRole(user.role));
  }

  return (
    <main className="min-h-screen w-full bg-background text-foreground flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="w-full max-w-5xl mx-auto">
        {/* Brand Header */}
        <header className="flex items-center justify-between gap-4 mb-10">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-line shrink-0 ring-1 ring-black/5 dark:ring-white/10">
              <Image
                src="/hanni.jpg"
                alt="Logo VeteranSpace"
                fill
                sizes="36px"
                className="object-cover"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-foreground">
                  VeteranSpace
                </span>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Portal Mitra
                </span>
              </div>
              <p className="text-xs text-muted">
                Sistem Manajemen Mitra Workspace & Pemilik Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors px-3.5 py-2 rounded-control border border-line bg-surface"
            >
              Beranda Publik
            </Link>
            <ThemeToggle />
          </div>
        </header>

        {/* 2-Column: Info & Keunggulan Platform (Kiri) vs Login Card (Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400">
              Infrastruktur Mitra Workspace
            </p>

            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight leading-tight text-balance">
              Kelola Workspace Anda, Pantau Bagi Hasil 90%
            </h1>

            <p className="text-sm text-muted leading-relaxed max-w-[55ch]">
              Platform terpadu untuk pengelola NugasSpace, NalarTemu, Selasar Koridor, Kolega, dan Sinergi Lab. Seluruh pemesanan ruangan terverifikasi otomatis dengan rekapitulasi finansial transparan.
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-surface border border-line">
                <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  90%
                </div>
                <div className="text-xs font-semibold text-foreground mt-1">Hak Bersih Mitra</div>
                <div className="text-xs text-muted mt-0.5">Komisi platform flat 10% per transaksi sewa</div>
              </div>

              <div className="p-4 rounded-xl bg-surface border border-line">
                <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  Rp 250rb
                </div>
                <div className="text-xs font-semibold text-foreground mt-1">SaaS Subscription</div>
                <div className="text-xs text-muted mt-0.5">Biaya lisensi sistem multi-tenant bulanan</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <LoginForm portal="admin" />
          </div>
        </div>
      </div>
    </main>
  );
}
