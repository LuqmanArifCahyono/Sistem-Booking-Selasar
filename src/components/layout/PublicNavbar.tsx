"use client";

import { useEffect, useRef, useState } from "react";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const menuCloseTimer = useRef<number | null>(null);

  useEffect(() => {
    if (menuOpen) {
      if (menuCloseTimer.current !== null) window.clearTimeout(menuCloseTimer.current);
      setMenuRendered(true);
      return;
    }

    menuCloseTimer.current = window.setTimeout(() => setMenuRendered(false), 280);
    return () => {
      if (menuCloseTimer.current !== null) window.clearTimeout(menuCloseTimer.current);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const accountAction = user ? (
    <Link
      href={homePathForRole(user.role)}
      className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
      onClick={() => setMenuOpen(false)}
    >
      <span>
        {user.role === "SUPER_ADMIN" ? "Panel Super Admin" : user.role === "ADMIN" ? "Panel Mitra" : "Profil Saya"}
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
      className="inline-flex min-h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_6px_18px_rgba(255,186,0,0.22)]"
    >
      Masuk
    </AuthTriggerButton>
  );

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 transition-colors sm:px-8 sm:pt-4">
      <div className="mx-auto max-w-[1340px] rounded-[24px] bg-white/80 px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-xl backdrop-saturate-150 transition-all duration-300 dark:bg-[#242424]/80 dark:shadow-[0_14px_38px_rgba(0,0,0,0.45)] sm:rounded-full sm:px-7 sm:py-2.5">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Link href="/" className="flex min-w-0 items-center" aria-label="VeteranSpace beranda">
            <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-foreground sm:text-lg">
              VeteranSpace
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-7 text-[13.5px] font-medium md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activePath === item.match;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`group relative whitespace-nowrap py-1.5 transition-colors duration-200 ${isActive ? "font-semibold text-[#1C1C1C] dark:text-[#FFBA00]" : "text-foreground/75 hover:text-foreground"}`}
                >
                  <span>{item.label}</span>
                  <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 left-1/2 h-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ${isActive ? "w-full bg-[#1C1C1C] dark:bg-[#FFBA00]" : "w-0 bg-[#8A8A8A] group-hover:w-full dark:bg-[#FFBA00]"}`} />
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2.5 sm:flex sm:gap-3">
              <ThemeToggle />
              {accountAction}
            </div>
            <button
              type="button"
              className="group inline-flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-foreground shadow-sm transition-all duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-95 md:hidden"
              aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={menuOpen}
              aria-controls="mobile-primary-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path className={`hamburger-line hamburger-line-top ${menuOpen ? "is-open" : ""}`} d="M4 7h16" />
                <path className={`hamburger-line hamburger-line-middle ${menuOpen ? "is-open" : ""}`} d="M4 12h16" />
                <path className={`hamburger-line hamburger-line-bottom ${menuOpen ? "is-open" : ""}`} d="M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {menuRendered && (
          <div id="mobile-primary-navigation" className={`mobile-menu-panel mt-3 border-t border-line pt-3 md:hidden ${menuOpen ? "is-opening" : "is-closing"}`}>
            <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = activePath === item.match;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => { setMenuOpen(false); }}
                    className={`flex min-h-11 items-center rounded-xl px-3 py-2 text-sm transition-colors ${isActive ? "bg-accent/10 font-semibold text-foreground" : "text-foreground/80 hover:bg-surface-muted hover:text-foreground"}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-3 sm:hidden">
              <ThemeToggle />
              {accountAction}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
