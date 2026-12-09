"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/SignOutButton";

export type SuperAdminViewKey =
  | "ringkasan"
  | "mitra"
  | "keuangan"
  | "akun"
  | "audit";

interface SuperAdminSidebarProps {
  activeView: SuperAdminViewKey;
  onViewChange: (view: SuperAdminViewKey) => void;
  user: { name: string; email: string };
  partnersCount: number;
  pendingPartnersCount: number;
  accountsCount: number;
}

const NAV_ITEMS: {
  key: SuperAdminViewKey;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    key: "ringkasan",
    label: "Ringkasan Platform",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
        />
      </svg>
    ),
  },
  {
    key: "mitra",
    label: "Mitra & Langganan",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"
        />
      </svg>
    ),
  },
  {
    key: "keuangan",
    label: "Keuangan Platform",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
        />
      </svg>
    ),
  },
  {
    key: "akun",
    label: "Akun Pengelola",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
        />
      </svg>
    ),
  },
  {
    key: "audit",
    label: "Jejak Audit",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
];

export function SuperAdminSidebar({
  activeView,
  onViewChange,
  user,
  partnersCount,
  pendingPartnersCount,
  accountsCount,
}: SuperAdminSidebarProps) {
  function badgeFor(key: SuperAdminViewKey): number | null {
    if (key === "mitra") return pendingPartnersCount > 0 ? pendingPartnersCount : partnersCount;
    if (key === "akun") return accountsCount;
    return null;
  }

  return (
    <div className="flex h-full w-full flex-col">
      {/* Brand */}
      <div className="mb-6 border-b border-line pb-5">
        <Link href="/" className="flex items-center gap-3">
          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-line">
            <Image src="/hanni.jpg" alt="Logo VeteranSpace" fill sizes="44px" className="object-cover" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight text-foreground">
              VeteranSpace
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
              Platform Owner
            </span>
          </span>
        </Link>
        <div className="mt-3 rounded-2xl border border-line bg-surface-muted px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-foreground">{user.name}</p>
          <p className="truncate text-[11px] text-muted">{user.email}</p>
        </div>
      </div>

      <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
        Menu utama
      </p>

      <nav className="mt-2 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.key;
          const badge = badgeFor(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onViewChange(item.key)}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                isActive
                  ? "bg-[#FFBA00] text-[#1C1C1C] shadow-sm"
                  : "text-foreground/70 hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span className="whitespace-nowrap">{item.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? "bg-[#1C1C1C]/15 text-[#1C1C1C]"
                      : "bg-surface-muted text-muted"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Tautan cepat */}
      <div className="mt-6 flex flex-col gap-1">
        <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
          Pintasan
        </p>
        <Link
          href="/admin"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground/70 transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <svg className="h-4 w-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Portal Mitra
        </Link>
        <Link
          href="/kalender"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground/70 transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <svg className="h-4 w-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5A2.25 2.25 0 015.25 5.25h13.5A2.25 2.25 0 0021 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
          </svg>
          Kalender Ketersediaan
        </Link>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-foreground/70 transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <svg className="h-4 w-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
          </svg>
          Beranda Publik
        </Link>
      </div>

      <div className="mt-auto w-full border-t border-line pt-4">
        <SignOutButton />
      </div>
    </div>
  );
}
