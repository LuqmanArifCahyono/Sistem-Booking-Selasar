"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { MitraProfileInfo } from "@/lib/mitra-profile";
import { WorkspaceBookingModal } from "./WorkspaceBookingModal";

interface RoomReviewItem {
  id: string;
  roomId: string;
  rating: number;
  reasonTag: string;
  sentiment: string;
  comment: string;
  createdAt: string;
  userName: string;
  userImageUrl?: string | null;
}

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
  reviewCount?: number;
  avgRating?: number;
  reviews?: RoomReviewItem[];
}

interface FacilityItem {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
  description?: string | null;
  servings?: number | null;
  imageUrl?: string | null;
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
    logoUrl?: string | null;
    colorHex: string;
    profileInfo?: MitraProfileInfo;
    rooms: RoomItem[];
    facilities: FacilityItem[];
  };
  bookings: BookingItem[];
  todayIso: string;
  initialTab?: "rooms" | "menu" | "calendar" | "facilities" | "about";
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

function formatTimeDot(time: string): string {
  return time.replace(/:/g, ".");
}

function chunkAutoLayout<T>(
  items: T[],
  maxPerRow = 3,
): Array<{ items: T[]; rowClass: string; itemClass: string }> {
  const result: Array<{ items: T[]; rowClass: string; itemClass: string }> = [];
  if (items.length === 0) return result;
  let offset = 0;
  while (offset < items.length) {
    const remaining = items.length - offset;
    const isLast = remaining <= maxPerRow;
    const take = isLast ? remaining : maxPerRow;
    const chunk = items.slice(offset, offset + take);
    if (isLast && chunk.length === 1) {
      result.push({
        items: chunk,
        rowClass: "flex justify-center",
        itemClass: "w-full md:w-2/3 lg:w-1/2",
      });
    } else if (isLast && chunk.length === 2) {
      result.push({
        items: chunk,
        rowClass: "grid grid-cols-1 md:grid-cols-2",
        itemClass: "",
      });
    } else {
      result.push({
        items: chunk,
        rowClass: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
        itemClass: "",
      });
    }
    offset += take;
  }
  return result;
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
  const [activeTab, setActiveTab] = useState<"rooms" | "menu" | "calendar" | "facilities" | "about">(
    initialTab,
  );

  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [reviewsByRoomId, setReviewsByRoomId] = useState<Record<string, RoomReviewItem[]>>(() => {
    const map: Record<string, RoomReviewItem[]> = {};
    for (const r of workspace.rooms) {
      map[r.id] = r.reviews ?? [];
    }
    return map;
  });
  const [reviewModalRoomId, setReviewModalRoomId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewReasonTag, setReviewReasonTag] = useState<string>("Suasana Hening & Fokus");
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewSubmitting, setReviewSubmitting] = useState<boolean>(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);
  const [bookingsList, setBookingsList] = useState<BookingItem[]>(bookings);
  const [prevBookingsProp, setPrevBookingsProp] = useState(bookings);
  if (bookings !== prevBookingsProp) {
    setPrevBookingsProp(bookings);
    setBookingsList(bookings);
  }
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
    () => bookingsList.filter((b) => b.date === calendarDate),
    [bookingsList, calendarDate],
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
        <div className="absolute bottom-6 left-0 right-0 z-10 max-w-[1340px] mx-auto px-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFBA00] text-[#1C1C1C] uppercase tracking-wider shadow-sm">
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

          <div className="flex items-center gap-3.5">
            {workspace.logoUrl && (
              <img
                src={workspace.logoUrl}
                alt={`Logo ${workspace.shortName}`}
                className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl object-cover border border-white/25 bg-black/40 shadow-lg shrink-0"
              />
            )}
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              {workspace.name}
            </h1>
          </div>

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
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-6">
        {/* Ringkasan workspace ringkas tanpa card bertumpuk */}
        <section className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-center">
          <div className="max-w-3xl space-y-2">
            {workspace.description && (
              <p className="text-sm sm:text-base leading-relaxed text-foreground/85">{workspace.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
              <span>{workspace.city}</span>
              <span aria-hidden="true">•</span>
              <span>★ {workspace.rating.toFixed(1)} rating</span>
              <span aria-hidden="true">•</span>
              <span>{workspace.rooms.length} pilihan ruangan</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleOpenBooking()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-[#FFBA00] px-6 py-2.5 text-sm font-bold text-[#1C1C1C] shadow-[0_6px_18px_rgba(255,186,0,0.22)] transition-colors hover:bg-[#FFD04D] cursor-pointer"
          >
            Cari waktu booking <span className="ml-2" aria-hidden="true">↗</span>
          </button>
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
              { id: "calendar", label: `Kalender Ketersediaan (${bookingsList.length})` },
              {
                id: "facilities",
                label: `Fasilitas Peralatan (${equipmentFacilities.length})`,
              },
              { id: "about", label: "Tentang Mitra" },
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
                        {formatTimeDot(room.openTime)} – {formatTimeDot(room.closeTime)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl border border-line bg-background/70 px-3 py-2 text-xs space-y-1">
                    {(() => {
                      const list = reviewsByRoomId[room.id] ?? room.reviews ?? [];
                      const count = list.length;
                      const avg =
                        count > 0
                          ? (list.reduce((s, rv) => s + rv.rating, 0) / count).toFixed(1)
                          : null;
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#B45309] dark:text-[#FFBA00]">
                              {avg ? `★ ${avg} (${count} ulasan)` : "Belum ada ulasan"}
                            </span>
                            {list[0]?.reasonTag && (
                              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-foreground truncate max-w-[160px]">
                                {list[0].reasonTag}
                              </span>
                            )}
                          </div>
                          {list[0]?.comment && (
                            <p className="text-[11px] text-muted italic line-clamp-2">
                              &ldquo;{list[0].comment}&rdquo;
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="mt-4 pt-4 border-t border-line flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[15px] font-extrabold text-foreground tracking-[-0.01em] tabular-nums block">
                        Rp {Number(room.pricePerHour).toLocaleString("id-ID")}
                        <span className="text-muted font-semibold"> /jam</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewModalRoomId(room.id);
                          setReviewError(null);
                          setReviewSuccess(null);
                        }}
                        className="inline-flex min-h-10 items-center justify-center px-3 py-2 rounded-full border border-line bg-background hover:bg-surface-muted text-foreground text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Ulasan ({(reviewsByRoomId[room.id] ?? room.reviews ?? []).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenBooking(room.id, calendarDate)}
                        className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-full bg-[#FFBA00] text-[#1C1C1C] text-sm font-semibold hover:bg-[#FFD04D] transition-colors cursor-pointer active:scale-[0.99]"
                      >
                        Sewa Ruang
                      </button>
                    </div>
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
                  className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-control bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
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
                          {pkg.imageUrl && (
                            <div className="-mx-5 -mt-5 aspect-[4/3] w-[calc(100%+2.5rem)] overflow-hidden bg-surface-muted">
                              <img
                                src={pkg.imageUrl}
                                alt={pkg.name}
                                loading="lazy"
                                className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent tabular-nums">
                                {pkg.servings ? `Untuk ${pkg.servings} orang` : "Paket hemat"}
                              </span>
                              <span className="font-mono text-sm font-bold text-foreground tabular-nums">Rp {Number(pkg.price).toLocaleString("id-ID")}</span>
                            </div>

                            <h4 className="mt-4 text-lg font-bold tracking-[-.025em] text-foreground">{pkg.name}</h4>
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
                            className="px-3 py-2 rounded-control bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-semibold transition-colors cursor-pointer"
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
                        className="p-4 sm:p-5 rounded-panel bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        {item.imageUrl && (
                          <div className="w-full sm:w-36 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-surface-muted border border-line">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              className="h-full w-full object-cover object-center"
                            />
                          </div>
                        )}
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
                              className="text-xs font-semibold text-[#FFBA00] hover:underline cursor-pointer"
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
                    <p className="mt-1.5 max-w-xl text-sm text-background/65">Lihat slot kosong per ruangan. Ruangan lain pada jam yang sama tetap dapat dipesan selama slotnya tersedia.</p>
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
                    <button key={qd.value} type="button" onClick={() => setCalendarDate(qd.value)} className={`min-h-11 rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer ${calendarDate === qd.value ? "border-[#FFBA00] bg-[#FFBA00] text-[#1C1C1C]" : "border-line bg-background text-foreground hover:border-[#FFBA00] hover:bg-[#FFBA00]/10"}`}>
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
                <div className="p-4 sm:px-6"><p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-foreground">08.00 - 21.00</p><p className="mt-1 text-xs text-muted">Jam operasional</p></div>
              </div>
            </div>

            {/* Kartu slot per ruangan - 1 ruangan = 1 baris penuh */}
            <div className="grid grid-cols-1 gap-4">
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
                      <button type="button" onClick={() => handleOpenBooking(room.id, calendarDate)} className="min-h-11 shrink-0 rounded-full bg-[#FFBA00] px-4 text-xs font-bold text-[#1C1C1C] transition-colors hover:bg-[#FFD04D] cursor-pointer">Pesan</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
                      {HOURS.map((hour) => {
                        const slotStart = hour * 60;
                        const slotEnd = (hour + 1) * 60;
                        const overlapping = roomDayBookings.find((b) => toMinutes(b.startTime) < slotEnd && toMinutes(b.endTime) > slotStart);
                        const label = `${String(hour).padStart(2, "0")}.00`;
                        return overlapping ? (
                          <div key={hour} title={`Sudah dipesan: ${overlapping.title} (${formatTimeDot(overlapping.startTime)}–${formatTimeDot(overlapping.endTime)})`} className="min-h-[68px] rounded-[14px] border border-red-500/30 bg-red-500/10 p-3">
                            <span className="block font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">{label}</span><span className="mt-2 block truncate text-[11px] font-semibold text-red-600 dark:text-red-400">Sudah Dipesan</span>
                          </div>
                        ) : (
                          <button key={hour} type="button" onClick={() => handleOpenBooking(room.id, calendarDate, hour)} title={`Tersedia pukul ${label} - klik untuk memesan`} className="min-h-[68px] rounded-[14px] border border-[#FFBA00]/25 bg-[#FFBA00]/5 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#FFBA00] hover:bg-[#FFBA00]/15 cursor-pointer">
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
              {bookingsList.length === 0 ? (
                <div className="p-8 text-center rounded-panel bg-surface border border-line text-muted text-sm">
                  Belum ada jadwal terisi. Seluruh jam operasional tersedia untuk dipesan.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {bookingsList.map((b) => (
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
                            {formatTimeDot(b.startTime)} – {formatTimeDot(b.endTime)} (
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
              <div className="space-y-4">
                {chunkAutoLayout(equipmentFacilities, 3).map((row, rowIdx) => (
                  <div key={rowIdx} className={`${row.rowClass} gap-4`}>
                    {row.items.map((fac) => {
                      const idx = equipmentFacilities.indexOf(fac);
                      return (
                        <div key={fac.id} className={row.itemClass || undefined}>
                          <article className="group flex h-full min-h-[230px] flex-col justify-between rounded-[20px] border border-line bg-surface p-5 transition-all hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-[0_12px_28px_rgba(13,13,13,0.08)]">
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/10 font-mono text-sm font-bold text-accent">{String(idx + 1).padStart(2, "0")}</span>
                                <span className="rounded-full border border-accent/25 bg-accent/5 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-accent">+Rp {Number(fac.price).toLocaleString("id-ID")}</span>
                              </div>
                              <p className="mt-6 text-[11px] font-bold uppercase tracking-[.13em] text-muted">{fac.category.replace(/_/g, " ")} · per sesi</p>
                              <h4 className="mt-2 text-lg font-bold tracking-[-.025em] text-foreground">{fac.name}</h4>
                              {fac.description && <p className="mt-2 text-sm leading-relaxed text-muted">{fac.description}</p>}
                            </div>
                            <button type="button" onClick={() => handleOrderWithFacility(fac.id)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#FFBA00] px-4 text-xs font-bold text-[#1C1C1C] transition-colors hover:bg-[#FFD04D] cursor-pointer">Tambahkan ke pesanan <span className="ml-2" aria-hidden="true">+</span></button>
                          </article>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 5: TENTANG MITRA */}
        {activeTab === "about" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Kiri: Cerita Brand, Tag Suasana & Akses Lokasi */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      {workspace.logoUrl ? (
                        <img
                          src={workspace.logoUrl}
                          alt={`Logo ${workspace.shortName}`}
                          className="h-12 w-12 rounded-2xl object-cover border border-line bg-surface-muted shrink-0"
                        />
                      ) : (
                        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1C1C1C] text-sm font-extrabold text-[#FFBA00]">
                          {workspace.shortName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFBA00]">
                          PROFIL WORKSPACE MITRA
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold text-foreground truncate">
                          Tentang {workspace.name}
                        </h3>
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-muted shrink-0">
                      {workspace.city || "Surabaya"}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                    {workspace.profileInfo?.aboutStory ||
                      workspace.description ||
                      `${workspace.name} menghadirkan ruang kerja dan kolaborasi yang nyaman dengan fasilitas pendukung lengkap.`}
                  </p>

                  {workspace.profileInfo?.vibeTags && workspace.profileInfo.vibeTags.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                        Suasana &amp; Cocok Untuk
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {workspace.profileInfo.vibeTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-3 py-1.5 rounded-full bg-[#FFBA00]/15 text-xs font-semibold text-foreground border border-[#FFBA00]/30"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {(workspace.profileInfo?.accessNote || workspace.address) && (
                    <div className="rounded-2xl bg-surface-muted/60 p-4 space-y-1.5 border border-line/60">
                      <span className="text-xs font-bold text-foreground block">
                        Akses Lokasi &amp; Parkir
                      </span>
                      <p className="text-xs leading-relaxed text-muted">
                        {workspace.profileInfo?.accessNote ||
                          `${workspace.address}, ${workspace.city}`}
                      </p>
                    </div>
                  )}
                </div>

                {/* Fasilitas Gedung & Kenyamanan Bersama */}
                {workspace.profileInfo?.buildingAmenities &&
                  workspace.profileInfo.buildingAmenities.length > 0 && (
                    <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-7 space-y-4">
                      <div>
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFBA00]">
                          KENYAMANAN BERSAMA
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-foreground">
                          Fasilitas Gedung &amp; Area Publik
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {workspace.profileInfo.buildingAmenities.map((item) => (
                          <div
                            key={item}
                            className="flex items-center gap-2.5 rounded-xl border border-line bg-background px-3.5 py-2.5 text-xs font-semibold text-foreground"
                          >
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFBA00] text-[#1C1C1C]">
                              <svg aria-hidden="true" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            </span>
                            <span className="truncate">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Kanan: Jam Operasional, Kontak & Tata Tertib */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-[24px] border border-line bg-surface p-6 space-y-4">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFBA00]">
                      OPERASIONAL &amp; KONTAK
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-foreground">
                      Jam Buka &amp; Informasi Hubungi Mitra
                    </h3>
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
                      <dt className="font-semibold text-muted">Senin – Jumat</dt>
                      <dd className="font-mono font-bold text-foreground">
                        {workspace.profileInfo?.operatingHours.weekdays || "08.00 – 21.00 WIB"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
                      <dt className="font-semibold text-muted">Sabtu – Minggu</dt>
                      <dd className="font-mono font-bold text-foreground">
                        {workspace.profileInfo?.operatingHours.weekend || "09.00 – 21.00 WIB"}
                      </dd>
                    </div>
                    {workspace.profileInfo?.operatingHours.holidayNote && (
                      <p className="text-[11px] text-muted leading-relaxed px-1">
                        {workspace.profileInfo.operatingHours.holidayNote}
                      </p>
                    )}
                  </dl>

                  <div className="border-t border-line pt-4 space-y-2.5 text-xs">
                    {workspace.profileInfo?.contact.whatsapp && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">WhatsApp Admin</span>
                        <span className="font-mono font-bold text-foreground">
                          {workspace.profileInfo.contact.whatsapp}
                        </span>
                      </div>
                    )}
                    {workspace.profileInfo?.contact.instagram && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Instagram</span>
                        <span className="font-semibold text-foreground">
                          {workspace.profileInfo.contact.instagram}
                        </span>
                      </div>
                    )}
                    {workspace.profileInfo?.contact.email && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Email Mitra</span>
                        <span className="font-mono text-foreground truncate max-w-[200px]">
                          {workspace.profileInfo.contact.email}
                        </span>
                      </div>
                    )}
                    {workspace.profileInfo?.contact.mapsUrl && (
                      <a
                        href={workspace.profileInfo.contact.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full border border-line bg-background hover:bg-surface-muted text-xs font-bold text-foreground transition-colors"
                      >
                        Buka Lokasi di Google Maps ↗
                      </a>
                    )}
                  </div>
                </div>

                {workspace.profileInfo?.houseRules &&
                  workspace.profileInfo.houseRules.length > 0 && (
                    <div className="rounded-[24px] border border-line bg-surface p-6 space-y-3.5">
                      <div>
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFBA00]">
                          KEBIJAKAN RUANG
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-foreground">
                          Tata Tertib Pengguna
                        </h3>
                      </div>
                      <ol className="space-y-2.5 text-xs text-muted leading-relaxed">
                        {workspace.profileInfo.houseRules.map((rule, idx) => (
                          <li key={`rule-${idx}`} className="flex items-start gap-2.5">
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[10px] font-bold text-foreground border border-line mt-0.5">
                              {idx + 1}
                            </span>
                            <span className="text-foreground/90">{rule}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
              </div>
            </div>

            {/* Galeri Suasana Tempat */}
            {workspace.profileInfo?.galleryUrls &&
              workspace.profileInfo.galleryUrls.length > 0 && (
                <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFBA00]">
                        GALERI SUASANA
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-foreground">
                        Foto Area &amp; Sudut Kerja {workspace.shortName}
                      </h3>
                    </div>
                    <span className="text-xs text-muted">
                      Klik foto untuk memperbesar
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {workspace.profileInfo.galleryUrls.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxImage(url)}
                        className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-surface-muted cursor-pointer"
                      >
                        <img
                          src={url}
                          alt={`Galeri ${workspace.shortName} ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </section>
        )}
      </main>

      {/* Lightbox Foto Galeri */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto galeri"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs pt-20 sm:pt-24 pb-6 px-4"
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Tutup foto"
              className="absolute -top-11 right-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1C1C1C] cursor-pointer"
            >
              Tutup ×
            </button>
            <img
              src={lightboxImage}
              alt="Foto penuh galeri mitra"
              className="w-full max-h-[75dvh] object-contain rounded-2xl border border-white/15 bg-black"
            />
          </div>
        </div>
      )}

      {/* Modal Ulasan & Alasan Pemilihan Ruangan */}
      {reviewModalRoomId && (() => {
        const activeRoom = workspace.rooms.find((r) => r.id === reviewModalRoomId);
        if (!activeRoom) return null;
        const activeReviews = reviewsByRoomId[activeRoom.id] ?? activeRoom.reviews ?? [];
        const avg =
          activeReviews.length > 0
            ? (activeReviews.reduce((s, r) => s + r.rating, 0) / activeReviews.length).toFixed(1)
            : "0.0";
        const PRESET_TAGS = [
          "Suasana Hening & Fokus",
          "Tarif Ekonomis & Pas",
          "Lokasi Strategis & Nyaman",
          "Fasilitas Rapat Lengkap",
          "Tarif Relatif Tinggi",
          "Kurang Kedap Suara",
        ];

        async function handleSubmitReview(e: React.FormEvent) {
          e.preventDefault();
          if (!activeRoom) return;
          setReviewError(null);
          setReviewSuccess(null);
          setReviewSubmitting(true);
          try {
            const res = await fetch(`/api/rooms/${activeRoom.id}/reviews`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                rating: reviewRating,
                reasonTag: reviewReasonTag,
                comment: reviewComment,
              }),
            });
            const json = (await res.json()) as {
              ok: boolean;
              data?: RoomReviewItem;
              error?: string;
            };
            if (!res.ok || !json.ok || !json.data) {
              setReviewError(json.error || "Gagal menyimpan ulasan ruangan.");
            } else {
              const savedReview = json.data;
              setReviewsByRoomId((prev) => ({
                ...prev,
                [activeRoom.id]: [savedReview, ...(prev[activeRoom.id] ?? [])],
              }));
              setReviewComment("");
              setReviewSuccess("Terima kasih! Ulasan Anda berhasil disimpan.");
            }
          } catch {
            setReviewError("Terjadi gangguan koneksi saat mengirim ulasan.");
          } finally {
            setReviewSubmitting(false);
          }
        }

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Ulasan ${activeRoom.name}`}
            onClick={() => setReviewModalRoomId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs pt-20 pb-6 px-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[82dvh] overflow-y-auto rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    Ulasan &amp; Penilaian Ruangan
                  </span>
                  <h3 className="text-lg font-extrabold text-foreground mt-0.5">
                    {activeRoom.name}
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    ★ {avg} · {activeReviews.length} ulasan · Rp{" "}
                    {activeRoom.pricePerHour.toLocaleString("id-ID")}/jam
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewModalRoomId(null)}
                  className="rounded-full border border-line px-3 py-1 text-xs font-bold text-foreground hover:bg-surface-muted cursor-pointer"
                >
                  Tutup ×
                </button>
              </div>

              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {activeReviews.length === 0 ? (
                  <p className="text-xs text-muted py-3">
                    Belum ada ulasan penyewa untuk ruangan ini.
                  </p>
                ) : (
                  activeReviews.map((rv) => (
                    <div
                      key={rv.id}
                      className="rounded-xl border border-line bg-background p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">{rv.userName}</span>
                          <span className="rounded-full bg-[#FFBA00]/15 px-2 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FFBA00]">
                            ★ {rv.rating}/5
                          </span>
                          <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-foreground">
                            {rv.reasonTag}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-mono text-muted">
                          {new Date(rv.createdAt).toLocaleDateString("id-ID")}
                        </span>
                      </div>
                      <p className="text-foreground/85 leading-relaxed">{rv.comment}</p>
                    </div>
                  ))
                )}
              </div>

              {currentUser ? (
                <form onSubmit={handleSubmitReview} className="pt-3 border-t border-line space-y-3">
                  <h4 className="text-sm font-bold text-foreground">
                    Tambah Ulasan Anda
                  </h4>
                  {reviewError && (
                    <p className="text-xs text-status-cancelled bg-status-cancelled/10 border border-status-cancelled/30 rounded-lg px-3 py-2">
                      {reviewError}
                    </p>
                  )}
                  {reviewSuccess && (
                    <p className="text-xs text-status-done bg-status-done/10 border border-status-done/30 rounded-lg px-3 py-2">
                      {reviewSuccess}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted mr-1">Rating:</span>
                    {[5, 4, 3, 2, 1].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                          reviewRating === star
                            ? "bg-[#FFBA00] border-[#FFBA00] text-[#1C1C1C]"
                            : "bg-background border-line text-muted hover:text-foreground"
                        }`}
                      >
                        ★ {star}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-muted block">
                      Alasan Utama:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setReviewReasonTag(tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                            reviewReasonTag === tag
                              ? "bg-foreground text-background border-foreground"
                              : "bg-background text-muted border-line hover:text-foreground"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Bagikan pengalaman Anda (kenyamanan, tarif, fasilitas, suasana, dsb.)..."
                    className="w-full rounded-control border border-line bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="px-4 py-2 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-bold disabled:opacity-60 cursor-pointer"
                    >
                      {reviewSubmitting ? "Menyimpan..." : "Kirim Ulasan"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="pt-3 border-t border-line text-xs text-muted">
                  Silakan masuk akun terlebih dahulu untuk menambahkan ulasan ruangan ini.
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Modal Booking & Simulasi Pembayaran */}
      <WorkspaceBookingModal
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        workspaceSlug={workspace.slug}
        rooms={workspace.rooms}
        facilities={workspace.facilities}
        existingBookings={bookingsList}
        initialRoomId={selectedRoomId}
        initialDate={modalDate}
        initialStartTime={modalStartTime}
        initialEndTime={modalEndTime}
        initialFacilityQtys={menuCartQtys}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onBooked={(newBooking) => {
          setBookingsList((prev) => [...prev, newBooking]);
          setCalendarDate(newBooking.date);
          setMenuCartQtys({});
        }}
        currentUser={currentUser}
      />
    </div>
  );
}
