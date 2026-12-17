"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  SuperAdminSidebar,
  type SuperAdminViewKey,
} from "@/components/superadmin/SuperAdminSidebar";
import {
  AccountTable,
  type AccountRowData,
} from "@/components/superadmin/AccountTable";
import {
  CreateAdminForm,
  type OrganizationOption,
} from "@/components/superadmin/CreateAdminForm";
import { SuperAdminWrappedFinancials } from "@/components/superadmin/SuperAdminWrappedFinancials";
import {
  SuperAdminPartnersPanel,
  type SuperAdminPartnerRow,
} from "@/components/superadmin/SuperAdminPartnersPanel";
import {
  RevenueReportSection,
  type RevenueTransactionRow,
} from "@/components/analytics/RevenueReportSection";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { DefaultPasswordBanner } from "@/components/auth/DefaultPasswordBanner";

const ACTION_TEXT: Record<string, string> = {
  BOOKING_CREATE: "Membuat jadwal",
  BOOKING_UPDATE: "Mengubah jadwal",
  BOOKING_DELETE: "Menghapus jadwal",
  BOOKING_COMPLETE: "Menandai selesai",
  BOOKING_CANCEL: "Membatalkan jadwal",
  SLOT_LOCK: "Menutup slot",
  SLOT_UNLOCK: "Membuka slot",
  USER_CREATE_ADMIN: "Membuat akun admin",
  USER_RESET_PASSWORD: "Mereset sandi",
  USER_ACTIVATE: "Mengaktifkan akun",
  USER_DEACTIVATE: "Menonaktifkan akun",
  USER_REGISTER: "Pendaftaran mahasiswa",
  USER_CHANGE_PASSWORD: "Mengganti sandi",
  PARTNER_REGISTER: "Pengajuan mitra baru",
  PARTNER_APPROVED: "Menyetujui mitra baru",
  PARTNER_REJECTED: "Menolak pengajuan mitra",
  PARTNER_SUBSCRIPTION_RENEW: "Perpanjangan paket mitra",
  PARTNER_RENEWAL_REQUESTED: "Mengajukan perpanjangan paket",
  PARTNER_RENEWAL_APPROVED: "Menyetujui perpanjangan paket",
  PARTNER_RENEWAL_REJECTED: "Menolak perpanjangan paket",
  PARTNER_SUBSCRIPTION_EXTEND: "SuperAdmin perpanjang paket",
  PARTNER_SUSPENDED: "Menangguhkan mitra",
  PARTNER_CONTRACT_TERMINATED: "Mitra memutus kontrak",
  PARTNER_DELETION_CANCELLED: "Memulihkan kontrak mitra",
  PARTNER_DELETED_PERMANENT: "Menghapus mitra permanen",
};

const VIEW_META: Record<
  SuperAdminViewKey,
  { title: string; description: string }
> = {
  ringkasan: {
    title: "Ringkasan Platform",
    description:
      "Pantau denyut jantung VeteranSpace: jadwal aktif, transaksi, jumlah mitra, dan laporan pendapatan lintas periode.",
  },
  mitra: {
    title: "Mitra & Langganan",
    description:
      "Kelola pengajuan mitra baru, perpanjangan paket, penangguhan, dan antrean penghapusan kontrak.",
  },
  keuangan: {
    title: "Keuangan Platform",
    description:
      "Rekap komisi 10%, biaya langganan SaaS mitra, perputaran ekosistem, dan analitik penggunaan workspace.",
  },
  akun: {
    title: "Akun Pengelola",
    description:
      "Buat akun pengelola himpunan, atur ulang sandi, dan pantau status setiap akun yang terdaftar.",
  },
  audit: {
    title: "Jejak Audit",
    description:
      "Catatan aksi terakhir pada platform: siapa melakukan apa, kapan, dan pada entitas mana.",
  },
};

const ENTITY_LABEL: Record<string, string> = {
  Booking: "Pemesanan Ruang",
  Organization: "Mitra & Langganan",
  User: "Akun Pengguna",
  SlotLock: "Slot Kalender",
  Room: "Ruangan",
  Facility: "Menu & Fasilitas",
};

const ROLE_BADGE: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin Mitra",
  USER: "Penyewa",
};

export interface SuperAdminAuditLogRow {
  id: string;
  action: string;
  entity: string;
  summary?: string | null;
  createdAt: string;
  actor: { name: string; email: string; role?: string };
}

export interface SuperAdminRegionRow {
  city: string;
  partnerCount: number;
  roomCount: number;
  bookingCount: number;
  productiveHours: number;
  grossRevenue: number;
  platformCommission: number;
  topWorkspaceName: string;
  bookingSharePercent: number;
}

export interface SuperAdminFinancials {
  totalPlatformCommission: number;
  totalMonthlySubscription: number;
  totalGrossTurnover: number;
  totalProductiveHours: number;
  mostPopularWorkspace: string;
  mostPopularRoom: string;
  workspacesBreakdown: {
    id: string;
    name: string;
    shortName: string;
    city: string;
    bookingCount: number;
    totalGrossRevenue: number;
    platformCommission: number;
    vendorNetRevenue: number;
    subscriptionFee: number;
    subscriptionStatus: string;
    catalogMenus?: {
      name: string;
      category: string;
      price: number;
      servings: number | null;
    }[];
  }[];
  regionsBreakdown: SuperAdminRegionRow[];
}

interface SuperAdminPanelClientProps {
  user: { name: string; email: string; mustChangePassword: boolean };
  stats: { label: string; value: number; hint: string }[];
  revenueBookings: RevenueTransactionRow[];
  partners: SuperAdminPartnerRow[];
  financials: SuperAdminFinancials;
  organizations: OrganizationOption[];
  accounts: AccountRowData[];
  auditLogs: SuperAdminAuditLogRow[];
}

function formatDateTime(value: string): string {
  const date = value.slice(0, 10).split("-");
  const time = value.slice(11, 16);
  return `${date[2]}/${date[1]}/${date[0]} ${time}`;
}

export function SuperAdminPanelClient({
  user,
  stats,
  revenueBookings,
  partners,
  financials,
  organizations,
  accounts,
  auditLogs,
}: SuperAdminPanelClientProps) {
  const [activeView, setActiveView] = useState<SuperAdminViewKey>("ringkasan");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuRendered, setMobileMenuRendered] = useState(false);
  const closeMenuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (closeMenuTimer.current) clearTimeout(closeMenuTimer.current);
  }, []);

  function toggleMobileMenu() {
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      closeMenuTimer.current = setTimeout(() => setMobileMenuRendered(false), 300);
      return;
    }
    if (closeMenuTimer.current) clearTimeout(closeMenuTimer.current);
    setMobileMenuRendered(true);
    setMobileMenuOpen(true);
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
    closeMenuTimer.current = setTimeout(() => setMobileMenuRendered(false), 300);
  }

  function selectMobileView(key: SuperAdminViewKey) {
    setActiveView(key);
    closeMobileMenu();
  }

  const mobileMenuState = mobileMenuOpen ? "is-opening" : "is-closing";

  const pendingPartnersCount = useMemo(
    () =>
      partners.filter(
        (p) => p.approvalStatus === "PENDING" || Boolean(p.renewalRequestedPlan),
      ).length,
    [partners],
  );

  const superAdminReportExtras = useMemo(
    () => ({
      stats,
      totalPlatformCommission: financials.totalPlatformCommission,
      totalMonthlySubscription: financials.totalMonthlySubscription,
      totalGrossTurnover: financials.totalGrossTurnover,
      totalProductiveHours: financials.totalProductiveHours,
      mostPopularWorkspace: financials.mostPopularWorkspace,
      mostPopularRoom: financials.mostPopularRoom,
      regionsBreakdown: financials.regionsBreakdown,
      workspacesBreakdown: financials.workspacesBreakdown,
      partners,
      accounts,
      auditLogs: auditLogs.map((lg) => ({
        action: ACTION_TEXT[lg.action] ?? lg.action,
        entity: ENTITY_LABEL[lg.entity] ?? lg.entity,
        summary: lg.summary,
        createdAt: formatDateTime(lg.createdAt),
        actorName: lg.actor.name,
        actorRole: lg.actor.role ? ROLE_BADGE[lg.actor.role] ?? lg.actor.role : undefined,
      })),
    }),
    [stats, financials, partners, accounts, auditLogs],
  );

  const meta = VIEW_META[activeView];

  return (
    <div className="theme-spaceanyar sa-shell relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
      <DefaultPasswordBanner mustChange={user.mustChangePassword} />

      {/* Header panel: baris mobile + pil melayang ala SpaceAnyar */}
      <header className="sticky top-0 z-30">
        <div className="border-b border-line bg-surface/85 px-4 py-3 backdrop-blur-xl sm:px-6 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-line"
              >
                <Image src="/images/veteranSpace.webp" alt="Logo VeteranSpace" fill sizes="36px" className="object-cover dark:hidden" />
                <Image src="/images/veteranSpace-dark-icon.png" alt="Logo VeteranSpace dark mode" fill sizes="36px" className="hidden object-cover dark:block" />
              </Link>
              <div>
                <p className="text-sm font-extrabold tracking-tight text-foreground">
                  VeteranSpace
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent-lime-ink">
                  Platform Owner
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileMenuOpen}
              aria-controls="super-admin-mobile-nav"
              onClick={toggleMobileMenu}
              className="group inline-flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-foreground shadow-sm transition-all duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-95"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path className={`hamburger-line hamburger-line-top ${mobileMenuOpen ? "is-open" : ""}`} d="M4 7h16" />
                <path className={`hamburger-line hamburger-line-middle ${mobileMenuOpen ? "is-open" : ""}`} d="M4 12h16" />
                <path className={`hamburger-line hamburger-line-bottom ${mobileMenuOpen ? "is-open" : ""}`} d="M4 17h16" />
              </svg>
            </button>
          </div>

          {mobileMenuRendered && (
            <nav id="super-admin-mobile-nav" className={`mobile-menu-panel mt-3 grid grid-cols-1 gap-1.5 rounded-2xl border border-line bg-surface p-2 shadow-lg ${mobileMenuState}`}>
              <Link href="/" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground">
                Beranda
              </Link>
              <Link href="/admin" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground">
                Portal Mitra
              </Link>
              <Link href="/kalender" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground">
                Kalender
              </Link>
              <div className="my-1 border-t border-line" />
              {(Object.keys(VIEW_META) as SuperAdminViewKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectMobileView(key)}
                    aria-current={activeView === key ? "page" : undefined}
                    className={`flex items-center rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-all ${activeView === key ? "bg-[#FFBA00] text-[#1C1C1C]" : "text-muted hover:bg-surface-muted hover:text-foreground"}`}
                  >
                    {VIEW_META[key].title}
                  </button>
                ))}
                <div className="mt-1 flex items-center justify-between gap-1.5 border-t border-line pt-1.5">
                  <ThemeToggle />
                  <SignOutButton compact />
                </div>
            </nav>
          )}
        </div>

        {/* Pil aksi melayang (desktop) */}
        <div className="pointer-events-none absolute right-6 top-4 z-20 hidden lg:block">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-surface/85 p-1.5 pl-4 shadow-[0_16px_40px_rgba(23,26,22,0.08)] backdrop-blur-xl backdrop-saturate-150">
            <Link
              href="/"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Beranda
            </Link>
            <Link
              href="/admin"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Portal Mitra
            </Link>
            <Link
              href="/kalender"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Kalender
            </Link>
            <span className="mx-1 h-5 w-px bg-line" />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Sidebar tetap (desktop): kartu putih melayang ala SpaceAnyar */}
      <aside className="fixed left-4 top-4 z-40 hidden h-[calc(100vh-2rem)] w-[272px] lg:block">
        <div className="flex h-full flex-col overflow-y-auto rounded-[26px] border border-line bg-surface px-5 py-6 shadow-[0_18px_48px_rgba(13,13,13,0.07)]">
          <SuperAdminSidebar
            activeView={activeView}
            onViewChange={setActiveView}
            user={user}
            partnersCount={partners.length}
            pendingPartnersCount={pendingPartnersCount}
            accountsCount={accounts.length}
          />
        </div>
      </aside>

      {/* Konten utama */}
      <main className="relative z-10 w-full flex-1 px-4 pb-14 pt-5 sm:px-6 lg:px-8 lg:pl-[304px] lg:pt-16">
        <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-accent-lime-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-accent-lime-ink">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Platform Owner
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
              {meta.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{meta.description}</p>
          </div>
        </div>

        {activeView === "ringkasan" && (
          <div className="space-y-6">
            <section
              aria-label="Ringkasan"
              className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
            >
              {stats.map((item) => (
                <div
                  key={item.label}
                  className="group relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span className="absolute inset-x-0 top-0 h-1 bg-accent-lime" />
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                    {item.label}
                  </p>
                  <p className="mt-3 text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
                    {item.value}
                  </p>
                  <p className="mt-1 text-xs text-muted">{item.hint}</p>
                </div>
              ))}
            </section>

            {/* Ringkasan Analitik Penggunaan Berdasarkan Wilayah */}
            <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
                    Sebaran Wilayah Jawa Timur
                  </span>
                  <h2 className="text-base font-bold text-foreground mt-0.5">
                    Analitik Penggunaan Workspace per Wilayah ({financials.regionsBreakdown.length} Kota Aktif)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView("keuangan")}
                  className="rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent/50 cursor-pointer"
                >
                  Lihat Grafik Detail →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {financials.regionsBreakdown.map((reg) => (
                  <div
                    key={reg.city}
                    className="rounded-2xl border border-line bg-background p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-foreground">{reg.city}</span>
                      <span className="rounded-full bg-[#FFBA00]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FFBA00]">
                        {reg.bookingSharePercent}% sesi
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-surface-muted/70 p-2">
                      <div>
                        <span className="block text-[10px] text-muted">Mitra</span>
                        <span className="font-mono text-xs font-bold text-foreground">
                          {reg.partnerCount}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-muted">Sewa</span>
                        <span className="font-mono text-xs font-bold text-foreground">
                          {reg.bookingCount} sesi
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-muted">Durasi</span>
                        <span className="font-mono text-xs font-bold text-foreground">
                          {reg.productiveHours} j
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted pt-1">
                      <span>Top: <strong className="text-foreground">{reg.topWorkspaceName}</strong></span>
                      <span className="font-mono font-semibold text-foreground">
                        Rp {reg.grossRevenue.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <RevenueReportSection
              mode="superadmin"
              entityName="Platform VeteranSpace"
              bookings={revenueBookings}
              superAdminExtras={superAdminReportExtras}
            />
          </div>
        )}

        {activeView === "mitra" && (
          <div className="space-y-6">
            <SuperAdminPartnersPanel partners={partners} />
          </div>
        )}

        {activeView === "keuangan" && (
          <div className="space-y-6">
            <SuperAdminWrappedFinancials {...financials} />
            <RevenueReportSection
              mode="superadmin"
              entityName="Platform VeteranSpace"
              bookings={revenueBookings}
              superAdminExtras={superAdminReportExtras}
            />
          </div>
        )}

        {activeView === "akun" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
            <section className="rounded-3xl border border-line bg-surface p-5 shadow-xs">
              <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted">
                Tambah Akun Admin
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Buat akun pengelola untuk himpunan. Email dan sandi default terisi otomatis
                mengikuti jabatan.
              </p>
              <div className="mt-5">
                <CreateAdminForm organizations={organizations} />
              </div>
            </section>

            <section className="rounded-3xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted">
                    Akun Terdaftar
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {accounts.length} akun aktif di seluruh platform
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <AccountTable accounts={accounts} />
              </div>
            </section>
          </div>
        )}

        {activeView === "audit" && (
          <section
            aria-label="Jejak Audit"
            className="rounded-3xl border border-line bg-surface p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted">
                  Jejak Audit Terakhir
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {auditLogs.length} aksi terakhir tercatat pada platform
                </p>
              </div>
            </div>
            <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {auditLogs.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted">
                  Belum ada jejak audit tercatat.
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-2 p-4 text-xs transition-colors hover:bg-surface-muted/60 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                          {ACTION_TEXT[log.action] ?? log.action}
                        </span>
                        <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted">
                          {ENTITY_LABEL[log.entity] ?? log.entity}
                        </span>
                        <span className="text-muted">oleh</span>
                        <span className="font-semibold text-foreground">{log.actor.name}</span>
                        {log.actor.role && (
                          <span className="text-[10px] text-muted">
                            ({ROLE_BADGE[log.actor.role] ?? log.actor.role})
                          </span>
                        )}
                      </div>
                      {log.summary && (
                        <p className="text-[11px] text-muted truncate pl-0.5">
                          {log.summary}
                        </p>
                      )}
                    </div>
                    <time className="shrink-0 font-mono text-[11px] text-muted tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </time>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
        </div>
      </main>
    </div>
  );
}
