"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignOutButton } from "@/components/layout/SignOutButton";

export interface UserBookingCardItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: string;
  cancelReason?: string | null;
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
    quantity?: number;
  }>;
}

export interface UserNotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  bookingId?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface UserProfileViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: string;
  };
  bookings: UserBookingCardItem[];
  initialNotifications: UserNotificationItem[];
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

function formatDateTimeShort(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}, ${String(
    d.getHours(),
  ).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatPaymentLabel(method: string): string {
  if (method.includes("QRIS")) return "QRIS Instan";
  if (method.includes("VA")) return "Virtual Account";
  return method.replace(/_/g, " ");
}

function formatDurationHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return rounded.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function getStatusBadge(status: string): { label: string; className: string } | null {
  switch (status) {
    case "DIJADWALKAN":
      return {
        label: "Terjadwal",
        className:
          "bg-status-scheduled/10 text-status-scheduled border-status-scheduled/25",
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

export function UserProfileView({
  user,
  bookings,
  initialNotifications,
}: UserProfileViewProps) {
  const router = useRouter();
  const [filterTab, setFilterTab] = useState<"semua" | "aktif" | "riwayat">("semua");
  const [activeTicket, setActiveTicket] = useState<UserBookingCardItem | null>(null);

  // Edit Profile State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user.name);
  const [profilePhone, setProfilePhone] = useState(user.phone);
  const [savedName, setSavedName] = useState(user.name);
  const [savedPhone, setSavedPhone] = useState(user.phone);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  // Pembatalan mandiri oleh penyewa
  const [cancelTarget, setCancelTarget] = useState<UserBookingCardItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  async function handleCancelBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelNotice(null);
    try {
      const res = await fetch(`/api/bookings/${cancelTarget.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "DIBATALKAN",
          reason: cancelReason.trim() || "Dibatalkan oleh penyewa.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCancelNotice({ type: "err", text: json.error || "Gagal membatalkan pesanan." });
        return;
      }
      setCancelTarget(null);
      setCancelReason("");
      setCancelNotice({ type: "ok", text: "Pesanan berhasil dibatalkan." });
      router.refresh();
    } catch {
      setCancelNotice({ type: "err", text: "Kesalahan jaringan saat membatalkan pesanan." });
    } finally {
      setCancelling(false);
    }
  }

  // Notifications State
  const [notifications, setNotifications] =
    useState<UserNotificationItem[]>(initialNotifications);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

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

  const initials = savedName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileNotice({ type: "err", text: json.error || "Gagal memperbarui profil." });
        return;
      }
      setSavedName(json.data.name);
      setSavedPhone(json.data.phone ?? "");
      setIsEditingProfile(false);
      setProfileNotice({ type: "ok", text: "Profil Anda berhasil diperbarui." });
      router.refresh();
    } catch {
      setProfileNotice({ type: "err", text: "Kesalahan jaringan saat menyimpan profil." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleMarkRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" }).catch(() => {});
    router.refresh();
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch("/api/notifications", { method: "POST" }).catch(() => {});
    router.refresh();
  }

  return (
    <main className="flex-1 w-full bg-[#F8F8F8] dark:bg-[#242424] px-5 sm:px-7 py-8 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* KOLOM KIRI: PROFIL (EDITABLE) & PANEL TOTAL SEWA */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6 self-start">
          {/* Kartu Identitas Pengguna + Ubah Profil */}
          <section className="rounded-panel border border-accent/25 bg-surface p-6 space-y-5 shadow-[0_10px_30px_rgba(255,186,0,0.08)]">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-[#FFBA00] text-[#1C1C1C] font-bold text-lg flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(255,186,0,0.25)]">
                {initials || "CS"}
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-foreground truncate">{savedName}</h1>
                <p className="text-xs text-muted truncate">{user.email}</p>
                {savedPhone && (
                  <p className="text-xs text-muted font-mono tabular-nums mt-0.5">
                    {savedPhone}
                  </p>
                )}
              </div>
            </div>

            {profileNotice && (
              <div
                role="status"
                className={`p-3 rounded-control border text-xs font-medium ${
                  profileNotice.type === "ok"
                    ? "bg-status-done/10 border-status-done/30 text-status-done"
                    : "bg-status-cancelled/10 border-status-cancelled/30 text-status-cancelled"
                }`}
              >
                {profileNotice.text}
              </div>
            )}

            {isEditingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-3 pt-2 border-t border-line">
                <div>
                  <label htmlFor="profile-name" className="block text-xs font-semibold text-muted mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="profile-phone" className="block text-xs font-semibold text-muted mb-1">
                    Nomor HP / WhatsApp
                  </label>
                  <input
                    id="profile-phone"
                    type="text"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? "Menyimpan..." : "Simpan Profil"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingProfile(false);
                      setProfileName(savedName);
                      setProfilePhone(savedPhone);
                    }}
                    className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </form>
            ) : (
              <div className="pt-4 border-t border-line flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileNotice(null);
                    setIsEditingProfile(true);
                  }}
                  className="inline-flex min-h-10 items-center px-3.5 py-2 rounded-control border border-transparent bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors cursor-pointer"
                >
                  Ubah Profil
                </button>
                <Link
                  href="/ganti-sandi"
                  className="inline-flex min-h-10 items-center px-3.5 py-2 rounded-control border border-line bg-background/80 dark:bg-[#303030] hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
                >
                  Ganti Sandi
                </Link>
                <SignOutButton compact />
              </div>
            )}
          </section>

          {/* Ringkasan Sewa */}
          <section
                      aria-label="Ringkasan Sewa"
                      className="rounded-panel border border-white bg-white dark:border-[#3A3A3A] dark:bg-[#303030] p-6 space-y-5 text-[#1C1C1C] dark:text-[#F5F5F5]"
                    >
            <div>
              <span className="text-sm font-semibold text-foreground">
                Ringkasan Sewa
              </span>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#FFBA00] mt-1">
                Rp {totalSpent.toLocaleString("id-ID")}
              </div>
              <p className="text-xs text-muted mt-1">
                Akumulasi biaya pemesanan aktif & selesai Anda.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-line">
              <div className="p-3 rounded-control bg-background border border-line min-w-0">
                <span className="text-xs text-muted block">Jadwal Aktif</span>
                <span className="text-lg font-bold font-mono tabular-nums text-accent">
                  {upcomingCount} sesi
                </span>
              </div>
              <div className="p-3 rounded-control bg-background border border-line min-w-0">
                <span className="text-xs text-muted block">Total Durasi</span>
                <span className="text-lg font-bold font-mono tabular-nums text-foreground block truncate">
                  {formatDurationHours(totalHours)} jam
                </span>
              </div>
            </div>

            {favoriteWorkspace && (
              <div className="p-3.5 rounded-control bg-background border border-line">
                <span className="text-xs text-muted block">Tempat Langganan Anda</span>
                <span className="text-sm font-semibold text-foreground truncate block mt-0.5">
                  {favoriteWorkspace}
                </span>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/#katalog"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors"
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

        {/* KOLOM KANAN: NOTIFIKASI PEMBATALAN + DAFTAR PESANAN & E-TIKET */}
        <div className="lg:col-span-8 space-y-6">
          {/* Panel Notifikasi / Pesan dari Pengelola Mitra */}
          {notifications.length > 0 && (
            <section
              aria-label="Notifikasi dan Pesan"
              className="rounded-panel border border-line bg-surface p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">
                    Notifikasi & Pesan Mitra
                  </h2>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-accent text-accent-foreground text-xs font-bold tabular-nums">
                      {unreadCount} baru
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                  >
                    Tandai Semua Dibaca
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-control border transition-colors flex items-start justify-between gap-3 ${
                      n.isRead
                        ? "bg-background border-line text-muted"
                        : "bg-accent-soft border-accent/40 text-foreground"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.isRead && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-accent shrink-0"
                            aria-label="Belum dibaca"
                          />
                        )}
                        <span className="text-xs font-bold text-foreground">{n.title}</span>
                        <span className="text-xs tabular-nums text-muted">
                          {formatDateTimeShort(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-foreground">{n.message}</p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="px-2.5 py-1 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground shrink-0 cursor-pointer"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Daftar Pesanan & Tiket */}
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-foreground tracking-tight">
                  Pesanan & Tiket Saya
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Daftar seluruh reservasi ruangan Anda lengkap dengan rincian struk pembayaran.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 self-center text-[#1C1C1C] dark:text-[#F5F5F5]">
                <button
                  type="button"
                  onClick={() => setFilterTab("semua")}
                  className={`px-3 py-1.5 rounded-control text-xs font-semibold transition-colors cursor-pointer ${
                    filterTab === "semua"
                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                      : "text-muted hover:bg-[#FFF3C4] hover:text-[#1C1C1C]"
                  }`}
                >
                  Semua ({bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("aktif")}
                  className={`px-3 py-1.5 rounded-control text-xs font-semibold transition-colors cursor-pointer ${
                    filterTab === "aktif"
                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                      : "text-muted hover:bg-[#FFF3C4] hover:text-[#1C1C1C]"
                  }`}
                >
                  Aktif ({upcomingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("riwayat")}
                  className={`px-3 py-1.5 rounded-control text-xs font-semibold transition-colors cursor-pointer ${
                    filterTab === "riwayat"
                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                      : "text-muted hover:bg-[#FFF3C4] hover:text-[#1C1C1C]"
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
                    ? "Belum ada jadwal sewa aktif."
                    : "Belum ada pesanan ruangan."}
                </p>
                <p className="text-sm text-muted max-w-md mx-auto">
                  Pilih workspace di Surabaya dan pesan slot jam yang Anda butuhkan.
                </p>
                <Link
                  href="/#katalog"
                  className="inline-flex min-h-11 items-center px-5 py-2.5 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors"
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

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <Link
                            href={`/workspace/${b.workspaceSlug}`}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            {b.workspaceName}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold leading-6 text-foreground">
                              {b.roomName} · {b.title}
                            </h3>
                            {badge && (
                              <span
                                className={`px-2.5 py-1 rounded-control text-xs font-semibold border shrink-0 ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                            <span className="font-medium text-foreground">
                              {formatFriendlyDate(b.date)}
                            </span>
                            <span className="font-mono tabular-nums">
                              {b.startTime} – {b.endTime} ({formatDurationHours(b.durationHours)} jam)
                            </span>
                            {b.status !== "DIBATALKAN" && (
                              <span>Lunas via {formatPaymentLabel(b.paymentMethod)}</span>
                            )}
                          </div>

                          {b.status === "DIBATALKAN" && b.cancelReason && (
                            <div className="mt-3 p-2.5 rounded-control bg-status-cancelled/10 border border-status-cancelled/25 text-xs text-status-cancelled">
                              <span className="font-semibold">Pesan Pembatalan:</span> {b.cancelReason}
                            </div>
                          )}

                          {b.facilities.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {b.facilities.map((f, idx) => (
                                <span
                                  key={`${b.id}-fac-${idx}`}
                                  className="px-2 py-0.5 rounded-control bg-background border border-line text-xs text-muted"
                                >
                                  + {f.quantity && f.quantity > 1 ? `${f.quantity}x ` : ""}{f.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <span className="text-xs text-muted block">Total Biaya</span>
                            <span className="text-base font-bold font-mono tabular-nums text-foreground">
                              Rp {b.totalPrice.toLocaleString("id-ID")}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveTicket(b)}
                              className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
                            >
                              Lihat E-Tiket
                            </button>
                            {b.status !== "DIBATALKAN" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelNotice(null);
                                  setCancelReason("");
                                  setCancelTarget(b);
                                }}
                                className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 rounded-control border border-status-cancelled/50 bg-status-cancelled/10 text-status-cancelled hover:bg-status-cancelled/20 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Batalkan
                              </button>
                            )}
                            <Link
                              href={`/workspace/${b.workspaceSlug}?room=${b.roomId}`}
                              className="inline-flex min-h-10 items-center justify-center px-3.5 py-2 rounded-control border border-transparent bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-semibold transition-colors"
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
                <span className="text-xs font-mono text-accent font-semibold">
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
              <span className="text-xs font-semibold text-accent">
                {activeTicket.workspaceName}
              </span>
              <p className="text-base font-bold text-foreground">{activeTicket.roomName}</p>
              <p className="text-xs text-muted">
                {activeTicket.workspaceAddress}, {activeTicket.workspaceCity}
              </p>
            </div>

            {activeTicket.status === "DIBATALKAN" && activeTicket.cancelReason && (
              <div className="p-3 rounded-control bg-status-cancelled/10 border border-status-cancelled/30 text-xs text-status-cancelled">
                <span className="font-bold block">Pesanan Dibatalkan</span>
                {activeTicket.cancelReason}
              </div>
            )}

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
                  {activeTicket.startTime} – {activeTicket.endTime} ({formatDurationHours(activeTicket.durationHours)} jam)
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
                <dt className="text-foreground">
                  {activeTicket.status === "DIBATALKAN"
                    ? "Status: Dibatalkan"
                    : `Total Lunas (${formatPaymentLabel(activeTicket.paymentMethod)})`}
                </dt>
                <dd className="font-mono text-accent tabular-nums">
                  Rp {activeTicket.totalPrice.toLocaleString("id-ID")}
                </dd>
              </div>
            </dl>

            <div className="pt-2 flex justify-end">
              <Link
                href={`/workspace/${activeTicket.workspaceSlug}`}
                className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors"
              >
                Buka Halaman Mitra
              </Link>
            </div>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-own-booking-title"
        >
          <form
            onSubmit={handleCancelBooking}
            className="w-full max-w-md space-y-4 rounded-panel border border-line bg-surface p-6 shadow-xl"
          >
            <div className="border-b border-line pb-3">
              <span className="text-xs font-semibold uppercase text-status-cancelled">
                Pembatalan Pesanan
              </span>
              <h3 id="cancel-own-booking-title" className="mt-0.5 text-lg font-bold text-foreground">
                Batalkan {cancelTarget.title}
              </h3>
              <p className="mt-1 text-xs text-muted">
                {cancelTarget.workspaceName} · {cancelTarget.roomName} · {cancelTarget.date} ·{" "}
                {cancelTarget.startTime}–{cancelTarget.endTime}
              </p>
            </div>

            <div>
              <label htmlFor="cancel-own-reason" className="mb-1.5 block text-xs font-semibold text-muted">
                Alasan Pembatalan (opsional)
              </label>
              <textarea
                id="cancel-own-reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={3}
                placeholder="Contoh: agenda berubah, peserta kurang, dsb."
                className="w-full rounded-control border border-line bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </div>

            {cancelNotice && (
              <p
                className={`text-xs font-semibold ${
                  cancelNotice.type === "ok" ? "text-status-done" : "text-status-cancelled"
                }`}
              >
                {cancelNotice.text}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-control border border-line px-3 py-2 text-xs font-semibold text-foreground"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="rounded-control bg-status-cancelled px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {cancelling ? "Membatalkan..." : "Ya, Batalkan Pesanan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
