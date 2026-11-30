"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/SignOutButton";

export interface UserBookingCardItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: string;
  paymentMethod: string;
  invoiceNumber: string;
  basePrice: number;
  addonPrice: number;
  totalPrice: number;
  workspaceName: string;
  workspaceSlug: string;
  workspaceAddress: string;
  workspaceCity: string;
  workspaceImageUrl: string | null;
  roomName: string;
  roomId: string;
  facilities: Array<{
    name: string;
    price: number;
  }>;
}

interface UserProfileViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  bookings: UserBookingCardItem[];
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Ags",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function formatFriendlyDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return `${DAY_NAMES[dt.getDay()]}, ${d} ${MONTH_SHORT[m - 1]} ${y}`;
}

function formatPaymentLabel(method: string): string {
  if (method.includes("QRIS")) return "QRIS Instan";
  if (method.includes("VA")) return "Virtual Account";
  return method.replace(/_/g, " ");
}

function getStatusBadge(status: string): { label: string; className: string } {
  switch (status) {
    case "DIJADWALKAN":
      return {
        label: "Akan Datang",
        className:
          "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
      };
    case "SELESAI":
      return {
        label: "Selesai",
        className: "bg-status-done/10 text-status-done border-status-done/25",
      };
    case "DIBATALKAN":
      return {
        label: "Dibatalkan",
        className:
          "bg-status-cancelled/10 text-status-cancelled border-status-cancelled/25",
      };
    default:
      return {
        label: "Lewat Waktu",
        className: "bg-surface-muted text-muted border-line",
      };
  }
}

export function UserProfileView({ user, bookings }: UserProfileViewProps) {
  const [filterTab, setFilterTab] = useState<"semua" | "aktif" | "riwayat">("semua");
  const [activeTicket, setActiveTicket] = useState<UserBookingCardItem | null>(null);

  const nonCancelled = useMemo(
    () => bookings.filter((b) => b.status !== "DIBATALKAN"),
    [bookings],
  );

  const totalSpent = useMemo(
    () => nonCancelled.reduce((sum, b) => sum + b.totalPrice, 0),
    [nonCancelled],
  );

  const totalHours = useMemo(
    () => nonCancelled.reduce((sum, b) => sum + b.durationHours, 0),
    [nonCancelled],
  );

  const upcomingCount = useMemo(
    () => bookings.filter((b) => b.status === "DIJADWALKAN").length,
    [bookings],
  );

  const favoriteWorkspace = useMemo(() => {
    if (nonCancelled.length === 0) return null;
    const counts = new Map<string, number>();
    for (const b of nonCancelled) {
      counts.set(b.workspaceName, (counts.get(b.workspaceName) ?? 0) + 1);
    }
    let topName = "";
    let topCount = 0;
    for (const [name, c] of counts.entries()) {
      if (c > topCount) {
        topName = name;
        topCount = c;
      }
    }
    return topName || null;
  }, [nonCancelled]);

  const visibleBookings = useMemo(() => {
    if (filterTab === "aktif") {
      return bookings.filter((b) => b.status === "DIJADWALKAN");
    }
    if (filterTab === "riwayat") {
      return bookings.filter((b) => b.status !== "DIJADWALKAN");
    }
    return bookings;
  }, [bookings, filterTab]);

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* KOLOM KIRI: PROFIL & PANEL TOTAL SEWA */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Kartu Identitas Pengguna */}
          <section className="rounded-panel border border-line bg-surface p-6 space-y-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-amber-500 text-slate-950 font-bold text-lg flex items-center justify-center shrink-0">
                {initials || "CS"}
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-foreground truncate">{user.name}</h1>
                <p className="text-xs text-muted truncate">{user.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-control text-xs font-medium bg-surface-muted text-foreground border border-line">
                  Penyewa Terdaftar
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/ganti-sandi"
                className="inline-flex min-h-10 items-center px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
              >
                Ganti Kata Sandi
              </Link>
              <SignOutButton />
            </div>
          </section>

          {/* Panel Total Sewa */}
          <section
            aria-label="Panel Total Sewa"
            className="rounded-panel border border-line bg-surface p-6 space-y-5"
          >
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Panel Total Sewa
              </span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-foreground mt-1">
                Rp {totalSpent.toLocaleString("id-ID")}
              </div>
              <p className="text-xs text-muted mt-1">
                Akumulasi biaya pemesanan ruangan dan fasilitas Anda.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-line">
              <div className="p-3 rounded-control bg-background border border-line">
                <span className="text-xs text-muted block">Jadwal Aktif</span>
                <span className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {upcomingCount} sesi
                </span>
              </div>
              <div className="p-3 rounded-control bg-background border border-line">
                <span className="text-xs text-muted block">Total Durasi</span>
                <span className="text-lg font-bold font-mono tabular-nums text-foreground">
                  {totalHours} jam
                </span>
              </div>
            </div>

            {favoriteWorkspace && (
              <div className="p-3.5 rounded-control bg-background border border-line flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs text-muted block">Tempat Langganan Anda</span>
                  <span className="text-sm font-semibold text-foreground truncate block mt-0.5">
                    {favoriteWorkspace}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/#katalog"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Cari & Sewa Ruangan Baru
              </Link>
              <Link
                href="/kalender"
                className="inline-flex min-h-10 w-full items-center justify-center rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
              >
                Cek Kalender Ketersediaan
              </Link>
            </div>
          </section>
        </aside>

        {/* KOLOM KANAN: DAFTAR PESANAN & E-TIKET RAMAH PENGGUNA */}
        <section className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-foreground tracking-tight">
                Pesanan & Tiket Saya
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Daftar seluruh reservasi ruangan Anda lengkap dengan rincian struk pembayaran.
              </p>
            </div>

            {/* Tab Filter */}
            <div className="inline-flex rounded-control border border-line bg-surface p-1 self-start">
              <button
                type="button"
                onClick={() => setFilterTab("semua")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  filterTab === "semua"
                    ? "bg-amber-500 text-slate-950"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Semua ({bookings.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("aktif")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  filterTab === "aktif"
                    ? "bg-amber-500 text-slate-950"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Akan Datang ({upcomingCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("riwayat")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  filterTab === "riwayat"
                    ? "bg-amber-500 text-slate-950"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Riwayat ({bookings.length - upcomingCount})
              </button>
            </div>
          </div>

          {visibleBookings.length === 0 ? (
            <div className="p-12 rounded-panel border border-line bg-surface text-center space-y-3">
              <p className="text-base font-semibold text-foreground">
                {filterTab === "aktif"
                  ? "Belum ada jadwal sewa yang akan datang."
                  : "Belum ada pesanan ruangan."}
              </p>
              <p className="text-sm text-muted max-w-md mx-auto">
                Pilih salah satu dari lima mitra workspace di Surabaya dan pesan slot jam yang Anda butuhkan.
              </p>
              <Link
                href="/#katalog"
                className="inline-flex min-h-11 items-center px-5 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Jelajahi 5 Workspace
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleBookings.map((b) => {
                const badge = getStatusBadge(b.status);
                return (
                  <article
                    key={b.id}
                    className="rounded-panel border border-line bg-surface overflow-hidden flex flex-col sm:flex-row"
                  >
                    {/* Thumbnail Workspace */}
                    <div className="sm:w-44 h-36 sm:h-auto bg-surface-muted shrink-0 relative overflow-hidden">
                      {b.workspaceImageUrl ? (
                        <img
                          src={b.workspaceImageUrl}
                          alt={b.workspaceName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-muted">
                          {b.workspaceName}
                        </div>
                      )}
                    </div>

                    {/* Isi Kartu Pesanan */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/workspace/${b.workspaceSlug}`}
                              className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                            >
                              {b.workspaceName}
                            </Link>
                            <h3 className="text-base font-bold text-foreground mt-0.5">
                              {b.roomName} — {b.title}
                            </h3>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-control text-xs font-semibold border shrink-0 ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                          <span className="font-medium text-foreground">
                            {formatFriendlyDate(b.date)}
                          </span>
                          <span className="font-mono tabular-nums">
                            {b.startTime} – {b.endTime} ({b.durationHours} jam)
                          </span>
                          <span>Lunas via {formatPaymentLabel(b.paymentMethod)}</span>
                        </div>

                        {b.facilities.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {b.facilities.map((f, idx) => (
                              <span
                                key={`${b.id}-fac-${idx}`}
                                className="px-2 py-0.5 rounded-control bg-background border border-line text-xs text-muted"
                              >
                                + {f.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Footer Kartu */}
                      <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="text-xs text-muted block">Total Dibayar</span>
                          <span className="text-base font-bold font-mono tabular-nums text-foreground">
                            Rp {b.totalPrice.toLocaleString("id-ID")}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveTicket(b)}
                            className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
                          >
                            Lihat E-Tiket
                          </button>
                          <Link
                            href={`/workspace/${b.workspaceSlug}?room=${b.roomId}`}
                            className="px-3.5 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
                          >
                            Pesan Lagi
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal E-Tiket & Struk Pembayaran */}
      {activeTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-modal-title"
        >
          <div className="w-full max-w-md rounded-panel bg-surface border border-line p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <span className="text-xs font-mono text-amber-700 dark:text-amber-400 font-semibold">
                  {activeTicket.invoiceNumber}
                </span>
                <h3 id="ticket-modal-title" className="text-lg font-bold text-foreground mt-0.5">
                  E-Tiket Reservasi Workspace
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="px-2.5 py-1 rounded-control border border-line text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="p-4 rounded-control bg-background border border-line space-y-1">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                {activeTicket.workspaceName}
              </span>
              <p className="text-base font-bold text-foreground">{activeTicket.roomName}</p>
              <p className="text-xs text-muted">
                {activeTicket.workspaceAddress}, {activeTicket.workspaceCity}
              </p>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Kegiatan</dt>
                <dd className="font-semibold text-foreground text-right">{activeTicket.title}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jadwal</dt>
                <dd className="font-medium text-foreground text-right">
                  {formatFriendlyDate(activeTicket.date)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jam Pakai</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {activeTicket.startTime} – {activeTicket.endTime} ({activeTicket.durationHours} jam)
                </dd>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-line">
                <dt className="text-muted">Biaya Ruangan</dt>
                <dd className="font-mono text-foreground tabular-nums">
                  Rp {activeTicket.basePrice.toLocaleString("id-ID")}
                </dd>
              </div>
              {activeTicket.addonPrice > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Fasilitas Tambahan</dt>
                  <dd className="font-mono text-foreground tabular-nums">
                    Rp {activeTicket.addonPrice.toLocaleString("id-ID")}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3 pt-2 border-t border-line font-bold">
                <dt className="text-foreground">Total Lunas ({formatPaymentLabel(activeTicket.paymentMethod)})</dt>
                <dd className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                  Rp {activeTicket.totalPrice.toLocaleString("id-ID")}
                </dd>
              </div>
            </dl>

            <div className="pt-2 flex justify-end">
              <Link
                href={`/workspace/${activeTicket.workspaceSlug}`}
                className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Buka Halaman Mitra
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
