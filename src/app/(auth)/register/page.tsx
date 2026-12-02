import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Daftar Akun Penyewa — VeteranSpace",
  description: "Pendaftaran akun penyewa untuk memesan ruangan workspace di VeteranSpace",
};

export const instant = false;

export default async function RegisterPage() {
  await connection();
  const user = await getSessionUser();
  if (user) redirect(homePathForRole(user.role));

  return (
    <main className="flex min-h-screen flex-col bg-background px-4 py-8 sm:px-6 lg:px-8 transition-colors duration-200">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div>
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
              <span className="text-xl font-bold tracking-tight text-foreground">
                VeteranSpace
              </span>
            </Link>
            <p className="mt-1 text-xs font-medium text-muted tracking-wide">
              Sewa Workspace & Venue Kampus Surabaya
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors"
            >
              Kembali ke Masuk
            </Link>
          </div>
        </header>

        <RegisterForm />

        <p className="mx-auto mt-6 max-w-xl text-center text-xs leading-relaxed text-muted">
          Pendaftaran ini khusus untuk akun penyewa (mahasiswa dan umum). Akun Pengelola Mitra Workspace dikelola melalui portal admin platform.
        </p>
      </div>
    </main>
  );
}
