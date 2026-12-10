import Link from "next/link";
import Image from "next/image";
import { AuthTriggerButton } from "@/components/auth/AuthTriggerButton";

export function PublicFooter() {
  return (
    <footer className="relative z-10 border-t border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto max-w-[1340px] px-4 py-10 sm:px-8 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Deskripsi Singkat */}
          <div className="lg:col-span-5 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <Image
                src="/images/veteranspace-logo.svg"
                alt="Logo VeteranSpace"
                width={40}
                height={40}
                className="h-10 w-10 rounded-xl border border-line shadow-xs shrink-0 object-cover"
              />
              <div>
                <span className="block text-base font-extrabold tracking-tight text-foreground">
                  Veteran<span className="text-[#FFBA00]">Space</span>
                </span>
                <span className="block text-[11px] text-muted">
                  Platform Booking Workspace &amp; Studio Terpadu
                </span>
              </div>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-muted">
              Temukan ruang kerja tenang, studio kreatif, dan ruang meeting berfasilitas lengkap lintas Surabaya, Sidoarjo, Mojokerto, hingga Malang dalam satu kalender real-time tanpa chat admin manual.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold">
              <span className="rounded-full bg-surface-muted px-3 py-1 text-foreground">
                Surabaya
              </span>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-foreground">
                Sidoarjo
              </span>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-foreground">
                Mojokerto
              </span>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-foreground">
                Malang &amp; Gresik
              </span>
            </div>
          </div>

          {/* Menu Eksplorasi */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              Eksplorasi
            </h3>
            <ul className="space-y-2 text-xs text-muted">
              <li>
                <Link href="/#katalog" className="hover:text-[#FFBA00] transition-colors">
                  Katalog Workspace
                </Link>
              </li>
              <li>
                <Link href="/kalender" className="hover:text-[#FFBA00] transition-colors">
                  Kalender Ketersediaan
                </Link>
              </li>
              <li>
                <Link href="/wrapped" className="hover:text-[#FFBA00] transition-colors">
                  VeteranSpace Wrapped
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-[#FFBA00] transition-colors">
                  Profil &amp; Riwayat Sewa
                </Link>
              </li>
            </ul>
          </div>

          {/* Menu Layanan */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              Layanan
            </h3>
            <ul className="space-y-2 text-xs text-muted">
              <li>
                <Link href="/kalender?booking=room" className="hover:text-[#FFBA00] transition-colors">
                  Sewa Ruang Per Jam
                </Link>
              </li>
              <li>
                <Link href="/kalender?booking=menu" className="hover:text-[#FFBA00] transition-colors">
                  Booking Cepat &amp; Paket Menu
                </Link>
              </li>
              <li>
                <Link href="/mitra/daftar" className="font-semibold text-[#B45309] dark:text-[#FFBA00] hover:underline">
                  Daftarkan Mitra Workspace
                </Link>
              </li>
              <li>
                <AuthTriggerButton
                  tab="login"
                  className="hover:text-[#FFBA00] transition-colors cursor-pointer text-left"
                >
                  Masuk / Daftar Akun
                </AuthTriggerButton>
              </li>
            </ul>
          </div>

          {/* Kontak & Info */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              Kontak &amp; Info
            </h3>
            <ul className="space-y-2 text-xs text-muted">
              <li>
                <span className="block text-[11px] uppercase tracking-wider text-muted/80">
                  Email Layanan
                </span>
                <a
                  href="mailto:halo@veteranspace.id"
                  className="font-mono font-semibold text-foreground hover:text-[#FFBA00]"
                >
                  halo@veteranspace.id
                </a>
              </li>
              <li>
                <span className="block text-[11px] uppercase tracking-wider text-muted/80">
                  WhatsApp Kemitraan
                </span>
                <span className="font-mono font-semibold text-foreground">
                  +62 812-3400-8899
                </span>
              </li>
              <li>
                <span className="block text-[11px] uppercase tracking-wider text-muted/80">
                  Jam Operasional Sistem
                </span>
                <span className="text-foreground">Setiap hari, 08.00 – 21.00 WIB</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-line pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-muted">
          <p>© {new Date().getFullYear()} VeteranSpace. Seluruh hak cipta dilindungi.</p>
          <p>Booking workspace anda sekarang dengan VeteranSpace</p>
        </div>
      </div>
    </footer>
  );
}
