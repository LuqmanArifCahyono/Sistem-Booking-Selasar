import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginSchedulePreview } from "@/components/auth/LoginSchedulePreview";
import { LoginForm } from "@/components/auth/LoginForm";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Masuk — VeteranSpace",
  description: "Masuk ke marketplace workspace VeteranSpace Surabaya",
};

export const instant = false;

export default async function LoginPage() {
  await connection();
  const user = await getSessionUser();
  if (user) {
    redirect(homePathForRole(user.role));
  }

  return (
    <main className="min-h-screen w-full bg-background flex flex-col justify-center py-6 sm:py-10 px-3 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="w-full max-w-6xl xl:max-w-7xl mx-auto">
        {/* Brand & Logo Header dengan Pengalih Tema */}
        <header className="flex items-center justify-between gap-4 mb-6">
          <div className="flex flex-col">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-line shadow-xs shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                <Image
                  src="/hanni.jpg"
                  alt="Logo VeteranSpace"
                  fill
                  sizes="36px"
                  className="object-cover"
                  priority
                />
              </div>
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                VeteranSpace
              </span>
            </Link>
            <p className="text-xs font-medium text-muted tracking-wide mt-1">
              Sewa Workspace & Venue Kampus Surabaya
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors"
            >
              Katalog Workspace
            </Link>
            <ThemeToggle />
          </div>
        </header>

        {/* 2-Column Grid: Pratinjau Ketersediaan Sebelum Login (Kiri) & Form Masuk (Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Kolom Kiri: Pratinjau Ketersediaan Workspace (Bisa dilihat siapa saja sebelum login) */}
          <section
            className="lg:col-span-7 w-full order-2 lg:order-1"
            aria-label="Pratinjau Ketersediaan Workspace"
          >
            <LoginSchedulePreview />
          </section>

          {/* Kolom Kanan: Card Masuk Akun Mahasiswa / Admin / Super Admin */}
          <section
            className="lg:col-span-5 w-full order-1 lg:order-2"
            aria-label="Formulir Masuk Akun"
          >
            <LoginForm />
          </section>
        </div>
      </div>
    </main>
  );
}
