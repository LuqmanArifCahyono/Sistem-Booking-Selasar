import Link from "next/link";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { AuthTriggerButton } from "@/components/auth/AuthTriggerButton";
import { homePathForRole } from "@/lib/roles";
import type { Role } from "@/types/domain";

interface PublicNavbarProps {
  activePath?: "/" | "/kalender" | "/wrapped" | "/workspace" | "/profile" | "/dashboard" | "/mitra";
  user?: {
    id: string;
    name: string;
    role: Role;
    unreadNotifications?: number;
  } | null;
}

const NAV_ITEMS: { href: string; label: string; match: PublicNavbarProps["activePath"] }[] = [
  { href: "/#katalog", label: "Katalog Workspace", match: "/" },
  { href: "/wrapped", label: "Wrapped", match: "/wrapped" },
  { href: "/kalender", label: "Kalender", match: "/kalender" },
  { href: "/mitra/daftar", label: "Gabung Mitra", match: "/mitra" },
];

export function PublicNavbar({ activePath = "/", user }: PublicNavbarProps) {
  return (
    <header className="sticky top-0 z-40 px-4 pt-4 transition-colors sm:px-8">
      <div className="mx-auto flex max-w-[1340px] flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-full bg-white/72 px-5 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-xl backdrop-saturate-150 transition-all duration-300 dark:bg-[#242424]/72 dark:shadow-[0_14px_38px_rgba(0,0,0,0.45)] sm:px-7">
        {/* Brand tanpa titik & tanpa teks "Surabaya" */}
        <Link href="/" className="group flex shrink-0 items-center">
          <span className="block text-base font-bold tracking-tight text-foreground sm:text-lg">
            VeteranSpace
          </span>
        </Link>

        {/* Navigasi utama: tanpa shape pembungkus, underline aktif & animasi hover dari tengah ke kanan-kiri */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 text-[13.5px] font-medium md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePath === item.match;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`group relative py-1.5 transition-colors duration-200 ${
                  isActive
                    ? "font-semibold text-[#1C1C1C] dark:text-[#FFBA00]"
                    : "text-foreground/75 hover:text-foreground"
                }`}
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-1/2 h-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    isActive
                      ? "w-full bg-[#1C1C1C] dark:bg-[#FFBA00]"
                      : "w-0 bg-[#8A8A8A] group-hover:w-full dark:bg-[#FFBA00]"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Aksi kanan */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <Link
            href="/wrapped"
            className={`group relative inline-flex min-h-9 items-center px-1 py-1 text-xs font-semibold transition-colors md:hidden ${
              activePath === "/wrapped"
                ? "text-[#1C1C1C] dark:text-[#FFBA00]"
                : "text-foreground/75 hover:text-foreground"
            }`}
          >
            <span>Wrapped</span>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0.5 left-1/2 h-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                activePath === "/wrapped"
                  ? "w-full bg-[#1C1C1C] dark:bg-[#FFBA00]"
                  : "w-0 bg-[#8A8A8A] group-hover:w-full dark:bg-[#FFBA00]"
              }`}
            />
          </Link>
          <Link
            href="/kalender"
            className={`group relative inline-flex min-h-9 items-center px-1 py-1 text-xs font-semibold transition-colors md:hidden ${
              activePath === "/kalender"
                ? "text-[#1C1C1C] dark:text-[#FFBA00]"
                : "text-foreground/75 hover:text-foreground"
            }`}
          >
            <span>Kalender</span>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0.5 left-1/2 h-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                activePath === "/kalender"
                  ? "w-full bg-[#1C1C1C] dark:bg-[#FFBA00]"
                  : "w-0 bg-[#8A8A8A] group-hover:w-full dark:bg-[#FFBA00]"
              }`}
            />
          </Link>
          <Link
            href="/mitra/daftar"
            className={`group relative inline-flex min-h-9 items-center px-1 py-1 text-xs font-semibold transition-colors md:hidden ${
              activePath === "/mitra"
                ? "text-[#1C1C1C] dark:text-[#FFBA00]"
                : "text-foreground/75 hover:text-foreground"
            }`}
          >
            <span>Mitra</span>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0.5 left-1/2 h-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                activePath === "/mitra"
                  ? "w-full bg-[#1C1C1C] dark:bg-[#FFBA00]"
                  : "w-0 bg-[#8A8A8A] group-hover:w-full dark:bg-[#FFBA00]"
              }`}
            />
          </Link>

          <ThemeToggle />

          {user ? (
            <Link
              href={homePathForRole(user.role)}
              className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
            >
              <span>
                {user.role === "SUPER_ADMIN"
                  ? "Panel Super Admin"
                  : user.role === "ADMIN"
                    ? "Panel Mitra"
                    : "Profil Saya"}
              </span>
              {user.role === "USER" && (user.unreadNotifications ?? 0) > 0 && (
                <span className="rounded-full bg-[#FFBA00] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums leading-none text-[#1C1C1C]">
                  {user.unreadNotifications}
                </span>
              )}
            </Link>
          ) : (
            <AuthTriggerButton
              tab="login"
              className="inline-flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
            >
              Masuk
            </AuthTriggerButton>
          )}
        </div>
      </div>
    </header>
  );
}
