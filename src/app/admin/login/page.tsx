import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Portal Pengelola Mitra — CampusSpace",
  description: "Portal masuk eksklusif pengelola mitra workspace & super admin",
};

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(homePathForRole(user.role));
  }

  return (
    <main className="min-h-screen w-full bg-[#050811] text-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 selection:bg-amber-500 selection:text-black">
      {/* Background Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent blur-3xl opacity-70" />
      </div>

      <div className="w-full max-w-5xl mx-auto relative z-10">
        {/* Brand Header */}
        <header className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-amber-500/30 shrink-0 ring-2 ring-amber-500/20 shadow-lg shadow-amber-500/10">
              <Image
                src="/hanni.jpg"
                alt="Logo CampusSpace"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-white">
                  CampusSpace
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                  Partner Portal
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Sistem Manajemen Mitra & Pemilik Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900/60"
            >
              ← Beranda Publik
            </Link>
            <ThemeToggle />
          </div>
        </header>

        {/* 2-Column: Info & Keunggulan Platform (Kiri) vs Login Card (Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              SaaS Marketplace Infrastructure
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Kelola Workspace Anda, <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-amber-200">
                Pantau Bagi Hasil 90%
              </span>
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed">
              Platform terpadu untuk pengelola NugasSpace, NalarTemu, Selasar Koridor, Kolega, dan Sinergi Lab. Seluruh pemesanan ruangan terverifikasi otomatis dengan rekapitulasi finansial transparan.
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-2xl font-bold text-amber-400">90%</div>
                <div className="text-xs font-semibold text-white mt-1">Hak Bersih Mitra</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Komisi platform flat 10% per transaksi sewa</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-2xl font-bold text-amber-400">Rp 250rb</div>
                <div className="text-xs font-semibold text-white mt-1">SaaS Subscription</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Biaya lisensi sistem multi-tenant bulanan</div>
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
