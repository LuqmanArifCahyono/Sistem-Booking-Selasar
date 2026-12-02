import Image from "next/image";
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

export function PublicNavbar({ activePath = "/", user }: PublicNavbarProps) {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-line bg-surface/95 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 shrink-0 group">
          <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-line shrink-0">
            <Image
              src="/hanni.jpg"
              alt="Logo VeteranSpace"
              fill
              className="object-cover"
              priority
            />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                VeteranSpace
              </span>
              <span className="hidden sm:inline-block text-[11px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                Surabaya
              </span>
            </div>
            <p className="text-xs text-muted hidden sm:block">
              Marketplace Workspace &amp; Venue
            </p>
          </div>
        </Link>

        {/* Center Navigation (single line at desktop) */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-1 text-sm font-medium"
        >
          <Link
            href="/#katalog"
            className={`px-3 py-2 rounded-control transition-colors ${
              activePath === "/"
                ? "text-foreground font-semibold bg-surface-muted"
                : "text-muted hover:text-foreground hover:bg-surface-muted/60"
            }`}
          >
            Katalog Workspace
          </Link>
          <Link
            href="/wrapped"
            className={`px-3 py-2 rounded-control transition-colors ${
              activePath === "/wrapped"
                ? "text-foreground font-semibold bg-surface-muted"
                : "text-muted hover:text-foreground hover:bg-surface-muted/60"
            }`}
          >
            Veteran Wrapped
          </Link>
          <Link
            href="/kalender"
            className={`px-3 py-2 rounded-control transition-colors ${
              activePath === "/kalender"
                ? "text-foreground font-semibold bg-surface-muted"
                : "text-muted hover:text-foreground hover:bg-surface-muted/60"
            }`}
          >
            Kalender Ketersediaan
          </Link>
          <Link
            href="/mitra/daftar"
            className={`px-3 py-2 rounded-control transition-colors ${
              activePath === "/mitra"
                ? "text-foreground font-semibold bg-surface-muted"
                : "text-muted hover:text-foreground hover:bg-surface-muted/60"
            }`}
          >
            Gabung Mitra
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link
            href="/wrapped"
            className={`md:hidden inline-flex min-h-10 items-center px-2.5 py-1.5 rounded-control text-xs font-semibold border transition-colors ${
              activePath === "/wrapped"
                ? "bg-surface-muted border-foreground/20 text-foreground"
                : "border-line bg-surface text-muted hover:text-foreground"
            }`}
          >
            Wrapped
          </Link>
          <Link
            href="/kalender"
            className={`md:hidden inline-flex min-h-10 items-center px-2.5 py-1.5 rounded-control text-xs font-semibold border transition-colors ${
              activePath === "/kalender"
                ? "bg-surface-muted border-foreground/20 text-foreground"
                : "border-line bg-surface text-muted hover:text-foreground"
            }`}
          >
            Kalender
          </Link>

          <ThemeToggle />

          {user ? (
            <Link
              href={homePathForRole(user.role)}
              className="inline-flex min-h-11 items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap active:scale-[0.99]"
            >
              <span>
                {user.role === "SUPER_ADMIN"
                  ? "Panel Super Admin"
                  : user.role === "ADMIN"
                    ? "Panel Mitra"
                    : "Profil & Total Sewa"}
              </span>
              {user.role === "USER" && (user.unreadNotifications ?? 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-status-cancelled text-white text-[11px] font-bold font-mono tabular-nums leading-none">
                  {user.unreadNotifications}
                </span>
              )}
            </Link>
          ) : (
            <AuthTriggerButton
              tab="login"
              className="inline-flex min-h-11 items-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap active:scale-[0.99] cursor-pointer"
            >
              Masuk
            </AuthTriggerButton>
          )}
        </div>
      </div>
    </header>
  );
}
