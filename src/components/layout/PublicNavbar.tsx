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
      <div className="mx-auto flex max-w-[1340px] flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[26px] border border-line bg-surface/95 px-5 py-3 shadow-[0_8px_24px_rgba(13,13,13,0.04)] backdrop-blur-md">
        {/* Brand */}
        <Link href="/" className="group flex shrink-0 items-center gap-3">
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-foreground sm:text-lg">
              VeteranSpace
            </span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.28em] text-foreground/55">
              Surabaya
            </span>
          </span>
        </Link>

        {/* Navigasi utama: gaya pil, satu baris di desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 rounded-full border border-[#0D0D0D]/[0.06] bg-background p-1 text-[13.5px] font-medium md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePath === item.match;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-full px-4 py-2 transition-colors ${
                  isActive
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-foreground/70 hover:bg-white hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Aksi kanan */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            href="/wrapped"
            className={`inline-flex min-h-10 items-center rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors md:hidden ${
              activePath === "/wrapped"
                ? "border-accent/30 bg-accent/10 text-accent"
                : "border-[#0D0D0D]/10 bg-white text-foreground/70"
            }`}
          >
            Wrapped
          </Link>
          <Link
            href="/kalender"
            className={`inline-flex min-h-10 items-center rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors md:hidden ${
              activePath === "/kalender"
                ? "border-accent/30 bg-accent/10 text-accent"
                : "border-[#0D0D0D]/10 bg-white text-foreground/70"
            }`}
          >
            Kalender
          </Link>

          <ThemeToggle />

          {user ? (
            <Link
              href={homePathForRole(user.role)}
              className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <span>
                {user.role === "SUPER_ADMIN"
                  ? "Panel Super Admin"
                  : user.role === "ADMIN"
                    ? "Panel Mitra"
                    : "Profil Saya"}
              </span>
              {user.role === "USER" && (user.unreadNotifications ?? 0) > 0 && (
                <span className="rounded-full bg-[#B0E454] px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums leading-none text-foreground">
                  {user.unreadNotifications}
                </span>
              )}
            </Link>
          ) : (
            <AuthTriggerButton
              tab="login"
              className="inline-flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              Masuk
            </AuthTriggerButton>
          )}
        </div>
      </div>
    </header>
  );
}
