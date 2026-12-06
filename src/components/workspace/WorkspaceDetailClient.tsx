"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { WorkspaceBookingModal } from "./WorkspaceBookingModal";

interface RoomItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  capacity: number;
  type: string;
  pricePerHour: number;
  imageUrl?: string | null;
  openTime: string;
  closeTime: string;
}

interface FacilityItem {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
  description?: string | null;
  servings?: number | null;
}

interface BookingItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  roomName: string;
  roomId: string;
  durationHours?: number;
  totalPrice?: number;
}

interface WorkspaceDetailClientProps {
  workspace: {
    id: string;
    name: string;
    slug: string;
    shortName: string;
    faculty: string;
    description?: string | null;
    address?: string | null;
    city?: string;
    rating: number;
    imageUrl?: string | null;
    colorHex: string;
    rooms: RoomItem[];
    facilities: FacilityItem[];
  };
  bookings: BookingItem[];
  todayIso: string;
  initialTab?: "rooms" | "menu" | "calendar" | "facilities";
  initialRoomId?: string;
  initialDate?: string;
  initialStartTime?: string;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  } | null;
}

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 - 21:00

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

function addOffsetDays(baseIso: string, offset: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offset);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function WorkspaceDetailClient({
  workspace,
  bookings,
  todayIso,
  initialTab = "rooms",
  initialRoomId,
  initialDate,
  initialStartTime,
  currentUser,
}: WorkspaceDetailClientProps) {
  const [activeTab, setActiveTab] = useState<"rooms" | "menu" | "calendar" | "facilities">(
    initialTab,
  );
  // Cukup ?room=... untuk membuka modal (dipakai tombol "Pesan Lagi").
  const [isModalOpen, setIsModalOpen] = useState(Boolean(initialRoomId));
  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    initialRoomId || workspace.rooms[0]?.id || "",
  );
  const [menuCartQtys, setMenuCartQtys] = useState<Record<string, number>>({});
  const [calendarDate, setCalendarDate] = useState<string>(
    initialDate || addOffsetDays(todayIso, 1),
  );
  const [modalDate, setModalDate] = useState<string>(
    initialDate || addOffsetDays(todayIso, 1),
  );
  const [modalStartTime, setModalStartTime] = useState<string>(initialStartTime || "10:00");
  const [modalEndTime, setModalEndTime] = useState<string>(() => {
    if (initialStartTime) {
      const h = Math.min(22, parseInt(initialStartTime.split(":")[0], 10) + 2);
      return `${String(h).padStart(2, "0")}:00`;
    }
    return "12:00";
  });

  const menuPackages = useMemo(
    () =>
      workspace.facilities
        .filter((f) => f.category === "MENU_PACKAGE")
        .sort((a, b) => (a.servings ?? 0) - (b.servings ?? 0)),
    [workspace.facilities],
  );

  const menuItems = useMemo(
    () =>
      workspace.facilities.filter(
        (f) => f.category === "MENU" || f.category === "BEVERAGE",
      ),
    [workspace.facilities],
  );

  const equipmentFacilities = useMemo(
    () =>
      workspace.facilities.filter(
        (f) =>
          f.category !== "MENU_PACKAGE" &&
          f.category !== "MENU" &&
          f.category !== "BEVERAGE",
      ),
    [workspace.facilities],
  );

  const menuCartSummary = useMemo(() => {
    let totalCount = 0;
    let totalPrice = 0;
    for (const [id, qty] of Object.entries(menuCartQtys)) {
      if (qty <= 0) continue;
      const item = workspace.facilities.find((f) => f.id === id);
      if (!item) continue;
      totalCount += qty;
      totalPrice += Number(item.price) * qty;
    }
    return { totalCount, totalPrice };
  }, [menuCartQtys, workspace.facilities]);

  function adjustCartQty(facilityId: string, delta: number) {
    setMenuCartQtys((prev) => {
      const nextQty = Math.max(0, Math.min(50, (prev[facilityId] ?? 0) + delta));
      const updated = { ...prev };
      if (nextQty === 0) {
        delete updated[facilityId];
      } else {
        updated[facilityId] = nextQty;
      }
      return updated;
    });
  }

  function handleOrderWithFacility(facilityId: string) {
    setMenuCartQtys((prev) => ({
      ...prev,
      [facilityId]: Math.max(1, prev[facilityId] ?? 0),
    }));
    setIsModalOpen(true);
  }

  function handleOpenBooking(roomId?: string, dateStr?: string, startHour?: number) {
    if (roomId) setSelectedRoomId(roomId);
    if (dateStr) setModalDate(dateStr);
    if (typeof startHour === "number") {
      const endHour = Math.min(22, startHour + 2);
      setModalStartTime(`${String(startHour).padStart(2, "0")}:00`);
      setModalEndTime(`${String(endHour).padStart(2, "0")}:00`);
    }
    setIsModalOpen(true);
  }

  const dayBookings = useMemo(
    () => bookings.filter((b) => b.date === calendarDate),
    [bookings, calendarDate],
  );

  const quickDates = useMemo(
    () => [
      { label: "Hari Ini", value: todayIso },
      { label: "Besok", value: addOffsetDays(todayIso, 1) },
      { label: "Lusa", value: addOffsetDays(todayIso, 2) },
    ],
    [todayIso],
  );

  return (
    <div className="flex-1 flex flex-col">
      {/* Banner Workspace */}
      <div className="relative h-72 sm:h-[420px] w-full overflow-hidden bg-surface-muted border-b border-line">
        {workspace.imageUrl ? (
          <img
            src={workspace.imageUrl}
            alt={workspace.name}
            className="w-full h-full object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-black/55" />

        {/* Back link */}
        <div className="absolute top-5 left-4 sm:left-8 z-10">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/35 bg-white px-4 py-2.5 text-sm font-bold text-[#0D0D0D] shadow-[0_8px_20px_rgba(0,0,0,0.2)] transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Kembali ke Katalog
          </Link>
        </div>

        {/* Hero info */}
        <div className="absolute bottom-6 left-4 sm:left-8 right-4 sm:right-8 z-10 max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className="px-2.5 py-1 rounded-control text-xs font-semibold bg-accent text-slate-950 uppercase tracking-wider">
              {workspace.faculty.replace(/_/g, " ")}
            </span>
            <span className="px-2.5 py-1 rounded-control text-xs font-semibold bg-black/55 text-white border border-white/20 inline-flex items-center gap-1 tabular-nums">
              <svg
                aria-hidden="true"
                className="w-3.5 h-3.5 text-white fill-white"
                viewBox="0 0 20 20"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              {workspace.rating.toFixed(1)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            {workspace.name}
          </h1>

          <p className="text-xs sm:text-sm text-slate-200 mt-1.5 flex items-center gap-1.5 max-w-2xl">
            <svg
              aria-hidden="true"
              className="w-4 h-4 shrink-0 text-slate-300"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
              />
            </svg>
            <span>
              {workspace.address}, {workspace.city}
            </span>
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Profil mitra workspace */}
        <section className="relative overflow-hidden rounded-[24px] border border-line bg-surface p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full border-[24px] border-accent/10" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                <h2 className="text-xs font-bold uppercase tracking-[.14em] text-accent">Profil Mitra Workspace</h2>
              </div>
              <p className="text-base leading-relaxed text-foreground/80">{workspace.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-muted">
                <span className="rounded-full border border-line px-3 py-1.5">{workspace.city}</span>
                <span className="rounded-full border border-line px-3 py-1.5">★ {workspace.rating.toFixed(1)} rating</span>
                <span className="rounded-full border border-line px-3 py-1.5">{workspace.rooms.length} pilihan ruangan</span>
              </div>
            </div>
            <button type="button" onClick={() => handleOpenBooking()} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent-hover cursor-pointer">
              Cari waktu booking <span className="ml-2" aria-hidden="true">↗</span>
            </button>
          </div>
        </section>

        {/* Tab Navigation */}
        <div
          role="tablist"
          aria-label="Menu detail workspace"
          className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-line"
        >
          {(
            [
              { id: "rooms", label: `Pilihan Ruangan (${workspace.rooms.length})` },
              {
                id: "menu",
                label: `Menu & Paket Rekomendasi (${menuPackages.length + menuItems.length})`,
              },
              { id: "calendar", label: `Kalender Ketersediaan (${bookings.length})` },
              {
                id: "facilities",
                label: `Fasilitas Peralatan (${equipmentFacilities.length})`,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`group relative min-h-11 shrink-0 px-1 pt-1 pb-3.5 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: DAFTAR RUANGAN */}
        {activeTab === "rooms" && (
          <div
            className={`grid grid-cols-1 gap-6 ${
              workspace.rooms.length === 2
                ? "md:grid-cols-2"
                : "md:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {workspace.rooms.map((room) => (
              <div
                key={room.id}
                className="rounded-[20px] border border-line bg-surface overflow-hidden flex flex-col hover:border-accent/40 transition-colors group"
              >
                <div className="relative w-full aspect-[4/3] bg-surface-muted overflow-hidden">
                  {room.imageUrl ? (
                    <img
                      src={room.imageUrl}
                      alt={room.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted font-semibold text-sm">
                      {room.name}
                    </div>
                  )}
                  <span className="absolute left-3.5 top-3.5 inline-flex min-h-8 items-center rounded-full border border-white/35 bg-[#0D0D0D]/90 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[.09em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.35)] backdrop-blur-sm">
                                      {room.type.replace(/_/g, " ")}
                                    </span>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex-1">
                    <h3 className="text-[17px] font-bold text-foreground tracking-[-0.02em] leading-snug group-hover:text-accent transition-colors">
                      {room.name}
                    </h3>
                    <p className="text-sm text-muted mt-1 line-clamp-2 leading-relaxed">
                      {room.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-sm text-muted tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <svg
                          aria-hidden="true"
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.75}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                          />
                        </svg>
                        Kapasitas {room.capacity} orang
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <svg
                          aria-hidden="true"
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.75}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        {room.openTime} – {room.closeTime}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-line flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[15px] font-extrabold text-foreground tracking-[-0.01em] tabular-nums block">
                        Rp {Number(room.pricePerHour).toLocaleString("id-ID")}
                        <span className="text-muted font-semibold"> /jam</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenBooking(room.id, calendarDate)}
                      className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-full bg-accent text-white text-sm font-semibold hover:bg-accent/85 transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      Sewa Ruang
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB: MENU & PAKET REKOMENDASI */}
        {activeTab === "menu" && (
          <div className="space-y-8">
            {menuCartSummary.totalCount > 0 && (
              <div className="p-4 sm:p-5 rounded-panel bg-accent/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Pesanan Menu Siap Digabung dengan Ruangan
                  </span>
                  <p className="text-sm font-bold text-foreground mt-0.5 tabular-nums">
                    {menuCartSummary.totalCount} item dipilih · Estimasi tambahan Rp{" "}
                    {menuCartSummary.totalPrice.toLocaleString("id-ID")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenBooking()}
                  className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Lanjutkan Pilih Ruangan &amp; Bayar
                </button>
              </div>
            )}

            {/* Paket Rekomendasi Berdasarkan Jumlah Orang */}
            <section className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[.14em] text-accent">Siap untuk kelompok</p>
                  <h3 className="mt-1 text-xl font-bold tracking-[-.03em] text-foreground">Paket yang cocok untuk sesi Anda</h3>
                  <p className="mt-1 text-sm text-muted">Bundling makanan dan minuman praktis untuk rapat atau diskusi.</p>
                </div>
                <span className="w-fit rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted">{menuPackages.length} paket tersedia</span>
              </div>

              {menuPackages.length === 0 ? (
                <div className="p-6 rounded-panel bg-surface border border-line text-sm text-muted">
                  Mitra belum menambahkan paket menu rekomendasi.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {menuPackages.map((pkg) => {
                    const qty = menuCartQtys[pkg.id] ?? 0;
                    return (
                      <article
                        key={pkg.id}
                        className="group relative flex flex-col gap-5 overflow-hidden rounded-[20px] border border-line bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-[0_12px_28px_rgba(13,13,13,0.08)]"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-full bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent tabular-nums">
                              {pkg.servings ? `Untuk ${pkg.servings} orang` : "Paket hemat"}
                            </span>
                            <span className="font-mono text-sm font-bold text-foreground tabular-nums">Rp {Number(pkg.price).toLocaleString("id-ID")}</span>
                          </div>

                          <h4 className="mt-5 text-lg font-bold tracking-[-.025em] text-foreground">{pkg.name}</h4>
                          {pkg.description && (
                            <p className="text-xs sm:text-sm text-muted mt-1.5 leading-relaxed">
                              {pkg.description}
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-control border border-line bg-background">
                            <button
                              type="button"
                              aria-label={`Kurangi jumlah ${pkg.name}`}
                              onClick={() => adjustCartQty(pkg.id, -1)}
                              disabled={qty === 0}
                              className="w-8 h-8 flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center text-xs font-mono font-bold tabular-nums text-foreground">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah jumlah ${pkg.name}`}
                              onClick={() => adjustCartQty(pkg.id, 1)}
                              className="w-8 h-8 flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted cursor-pointer"
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOrderWithFacility(pkg.id)}
                            className="px-3 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Pesan Paket Ini
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Daftar Menu Satuan Kafe Mitra */}
            <section className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  Daftar Menu Kafe &amp; Hidangan Tambahan
                </h3>
                <p className="text-xs sm:text-sm text-muted mt-0.5">
                  Pesan minuman dan makanan favorit langsung dari dapur {workspace.shortName} untuk menemani sesi kerja Anda.
                </p>
              </div>

              {menuItems.length === 0 ? (
                <div className="p-6 rounded-panel bg-surface border border-line text-sm text-muted">
                  Mitra belum menambahkan daftar menu satuan.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {menuItems.map((item) => {
                    const qty = menuCartQtys[item.id] ?? 0;
                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:p-5 rounded-panel bg-surface border border-line flex items-start justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm sm:text-base font-bold text-foreground">
                              {item.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-control text-[11px] font-medium bg-background border border-line text-muted uppercase">
                              Menu Satuan
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-muted mt-1 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                          <p className="text-sm font-bold font-mono text-accent mt-2 tabular-nums">
                            Rp {Number(item.price).toLocaleString("id-ID")}{" "}
                            <span className="text-xs font-sans font-normal text-muted">
                              / porsi
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <div className="inline-flex items-center rounded-control border border-line bg-background">
                            <button
                              type="button"
                              aria-label={`Kurangi ${item.name}`}
                              onClick={() => adjustCartQty(item.id, -1)}
                              disabled={qty === 0}
                              className="w-8 h-8 flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center text-xs font-mono font-bold tabular-nums text-foreground">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah ${item.name}`}
                              onClick={() => adjustCartQty(item.id, 1)}
                              className="w-8 h-8 flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                          {qty === 0 && (
                            <button
                              type="button"
                              onClick={() => handleOrderWithFacility(item.id)}
                              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                            >
                              + Pesan dengan Ruang
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: KALENDER KETERSEDIAAN INTERAKTIF PER RUANGAN */}
        {activeTab === "calendar" && (
          <div className="space-y-6">
            {/* Toolbar tanggal dan ringkasan ketersediaan */}
            <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-[0_12px_35px_rgba(13,13,13,0.06)]">
              <div className="bg-foreground px-5 py-5 text-background sm:px-7">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[.16em] text-accent">Live availability</p>
                    <h3 className="mt-2 text-xl font-bold tracking-[-.03em]">Pilih waktu terbaik untuk booking</h3>
                    <p className="mt-1.5 max-w-xl text-sm text-background/65">Lihat slot kosong per ruangan. Klik slot hijau untuk langsung membuka formulir pemesanan.</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 rounded-full border border-background/15 px-3 py-2 text-xs text-background/70">
                    <span className="h-2 w-2 rounded-full bg-accent" /> Sinkron dengan jadwal aktif
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.12em] text-muted">Tanggal terpilih</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-foreground">{new Date(`${calendarDate}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {quickDates.map((qd) => (
                    <button key={qd.value} type="button" onClick={() => setCalendarDate(qd.value)} className={`min-h-11 rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer ${calendarDate === qd.value ? "border-accent bg-accent text-accent-foreground" : "border-line bg-background text-foreground hover:border-accent hover:bg-accent/10"}`}>
                      {qd.label}
                    </button>
                  ))}
                  <input type="date" aria-label="Pilih tanggal ketersediaan" value={calendarDate} onChange={(e) => setCalendarDate(e.target.value)} className="min-h-11 rounded-full border border-line bg-background px-4 text-xs font-mono text-foreground" />
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-line border-b border-line sm:grid-cols-4">
                <div className="p-4 sm:px-6"><p className="font-mono text-2xl font-bold tabular-nums text-foreground">{workspace.rooms.length}</p><p className="mt-1 text-xs text-muted">Ruangan tersedia</p></div>
                <div className="p-4 sm:px-6"><p className="font-mono text-2xl font-bold tabular-nums text-accent">{HOURS.length * workspace.rooms.length - dayBookings.length}</p><p className="mt-1 text-xs text-muted">Slot potensial kosong</p></div>
                <div className="p-4 sm:px-6"><p className="font-mono text-2xl font-bold tabular-nums text-status-cancelled">{dayBookings.length}</p><p className="mt-1 text-xs text-muted">Jadwal terisi</p></div>
                <div className="p-4 sm:px-6"><p className="font-mono text-2xl font-bold tabular-nums text-foreground">08–21</p><p className="mt-1 text-xs text-muted">Jam operasional</p></div>
              </div>
            </div>

            {/* Kartu slot per ruangan */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {workspace.rooms.map((room) => {
                const roomDayBookings = dayBookings.filter((b) => b.roomId === room.id);
                return (
                  <div key={room.id} className="overflow-hidden rounded-[22px] border border-line bg-surface transition-shadow hover:shadow-[0_12px_30px_rgba(13,13,13,0.08)]">
                    <div className="flex items-start justify-between gap-3 border-b border-line p-5">
                      <div className="min-w-0">
                        <div className="mb-2 flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-accent" /><span className="font-mono text-[10px] font-bold uppercase tracking-[.14em] text-accent">{roomDayBookings.length ? `${roomDayBookings.length} jadwal aktif` : "Hari ini masih longgar"}</span></div>
                        <h4 className="truncate text-base font-bold tracking-[-.02em] text-foreground">{room.name}</h4>
                        <p className="mt-1 text-xs text-muted">Kapasitas {room.capacity} orang <span className="mx-1 text-line">·</span> Rp {Number(room.pricePerHour).toLocaleString("id-ID")}/jam</p>
                      </div>
                      <button type="button" onClick={() => handleOpenBooking(room.id, calendarDate)} className="min-h-11 shrink-0 rounded-full bg-accent px-4 text-xs font-bold text-accent-foreground transition-colors hover:bg-accent-hover cursor-pointer">Pesan</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
                      {HOURS.map((hour) => {
                        const slotStart = hour * 60;
                        const slotEnd = (hour + 1) * 60;
                        const overlapping = roomDayBookings.find((b) => toMinutes(b.startTime) < slotEnd && toMinutes(b.endTime) > slotStart);
                        const label = `${String(hour).padStart(2, "0")}:00`;
                        return overlapping ? (
                          <div key={hour} title={`Terisi: ${overlapping.title} (${overlapping.startTime}–${overlapping.endTime})`} className="min-h-[68px] rounded-[14px] border border-status-cancelled/25 bg-status-cancelled/10 p-3">
                            <span className="block font-mono text-xs font-bold tabular-nums text-status-cancelled">{label}</span><span className="mt-2 block truncate text-[11px] font-semibold text-status-cancelled">Terisi</span>
                          </div>
                        ) : (
                          <button key={hour} type="button" onClick={() => handleOpenBooking(room.id, calendarDate, hour)} title={`Tersedia pukul ${label} — klik untuk memesan`} className="min-h-[68px] rounded-[14px] border border-accent/20 bg-accent/5 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-accent hover:bg-accent/15 cursor-pointer">
                            <span className="block font-mono text-xs font-bold tabular-nums text-foreground">{label}</span><span className="mt-2 block text-[11px] font-semibold text-accent">Tersedia <span aria-hidden="true">↗</span></span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Daftar Agenda Terjadwal */}
            <div className="pt-2">
              <h4 className="text-sm font-bold text-foreground mb-3">
                Daftar Sesi Terjadwal di {workspace.shortName}
              </h4>
              {bookings.length === 0 ? (
                <div className="p-8 text-center rounded-panel bg-surface border border-line text-muted text-sm">
                  Belum ada jadwal terisi. Seluruh jam operasional tersedia untuk dipesan.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-panel bg-surface border border-line flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-accent/15 text-accent border border-accent/30">
                            {b.roomName}
                          </span>
                          <span className="text-sm font-semibold text-foreground truncate">
                            {b.title}
                          </span>
                        </div>
                        <div className="text-xs text-muted mt-2 flex flex-wrap items-center gap-3 font-mono tabular-nums">
                          <span>{b.date}</span>
                          <span>
                            {b.startTime} – {b.endTime} (
                            {(Math.round((b.durationHours ?? 1) * 100) / 100).toLocaleString(
                              "id-ID",
                              { maximumFractionDigits: 2 },
                            )}{" "}
                            jam)
                          </span>
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-control text-xs font-semibold bg-status-done/10 text-status-done border border-status-done/25 shrink-0">
                        Terkonfirmasi
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FASILITAS PERALATAN & KENYAMANAN */}
        {activeTab === "facilities" && (
          <section className="space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[.14em] text-accent">Lengkapi sesi Anda</p>
                <h3 className="mt-1 text-xl font-bold tracking-[-.03em] text-foreground">Peralatan siap pakai di lokasi</h3>
                <p className="mt-1 text-sm text-muted">Tambahkan kebutuhan pendukung saat memilih ruangan.</p>
              </div>
              <span className="w-fit rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted">{equipmentFacilities.length} fasilitas tambahan</span>
            </div>
            {equipmentFacilities.length === 0 ? (
              <div className="rounded-[20px] border border-line bg-surface p-8 text-center text-sm text-muted">Tidak ada peralatan tambahan terpisah untuk workspace ini.</div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {equipmentFacilities.map((fac, index) => (
                  <article key={fac.id} className="group flex min-h-[230px] flex-col justify-between rounded-[20px] border border-line bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-[0_12px_28px_rgba(13,13,13,0.08)]">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/10 font-mono text-sm font-bold text-accent">{String(index + 1).padStart(2, "0")}</span>
                        <span className="rounded-full border border-accent/25 bg-accent/5 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-accent">+Rp {Number(fac.price).toLocaleString("id-ID")}</span>
                      </div>
                      <p className="mt-6 text-[11px] font-bold uppercase tracking-[.13em] text-muted">{fac.category.replace(/_/g, " ")} · per sesi</p>
                      <h4 className="mt-2 text-lg font-bold tracking-[-.025em] text-foreground">{fac.name}</h4>
                      {fac.description && <p className="mt-2 text-sm leading-relaxed text-muted">{fac.description}</p>}
                    </div>
                    <button type="button" onClick={() => handleOrderWithFacility(fac.id)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-line bg-background px-4 text-xs font-bold text-foreground transition-colors hover:border-accent hover:bg-accent/10 cursor-pointer">Tambahkan ke pesanan <span className="ml-2" aria-hidden="true">+</span></button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Modal Booking & Simulasi Pembayaran */}
      <WorkspaceBookingModal
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        workspaceSlug={workspace.slug}
        rooms={workspace.rooms}
        facilities={workspace.facilities}
        initialRoomId={selectedRoomId}
        initialDate={modalDate}
        initialStartTime={modalStartTime}
        initialEndTime={modalEndTime}
        initialFacilityQtys={menuCartQtys}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
