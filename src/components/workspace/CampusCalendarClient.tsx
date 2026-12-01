"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";

export interface CalendarRoom {
  id: string;
  name: string;
  slug: string;
  capacity: number;
  pricePerHour: number;
  type: string;
  openTime: string;
  closeTime: string;
}

export interface CalendarWorkspace {
  id: string;
  name: string;
  slug: string;
  shortName: string;
  city: string;
  colorHex: string;
  rooms: CalendarRoom[];
}

export interface CalendarBooking {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: string;
  purpose?: string | null;
  pjName: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  roomId: string;
  roomName: string;
}

interface CampusCalendarClientProps {
  todayIso: string;
  workspaces: CalendarWorkspace[];
  bookings: CalendarBooking[];
}

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 - 21:00
const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

function shiftDate(iso: string, offsetDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  return `${dayNames[dt.getDay()]}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function CampusCalendarClient({
  todayIso,
  workspaces,
  bookings,
}: CampusCalendarClientProps) {
  const [viewMode, setViewMode] = useState<"harian" | "bulanan">("harian");
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>("all");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string>(() => shiftDate(todayIso, 1));
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [inspectBooking, setInspectBooking] = useState<CalendarBooking | null>(null);

  // Filter daftar workspace dan ruangan aktif
  const visibleWorkspaces = useMemo(() => {
    const base =
      selectedWorkspaceId === "all"
        ? workspaces
        : workspaces.filter((w) => w.id === selectedWorkspaceId);

    if (selectedRoomId === "all") return base;

    return base
      .map((w) => ({
        ...w,
        rooms: w.rooms.filter((r) => r.id === selectedRoomId),
      }))
      .filter((w) => w.rooms.length > 0);
  }, [workspaces, selectedWorkspaceId, selectedRoomId]);

  const availableRoomsForDropdown = useMemo(() => {
    if (selectedWorkspaceId === "all") {
      return workspaces.flatMap((w) =>
        w.rooms.map((r) => ({ ...r, wsShortName: w.shortName })),
      );
    }
    const found = workspaces.find((w) => w.id === selectedWorkspaceId);
    return found ? found.rooms.map((r) => ({ ...r, wsShortName: found.shortName })) : [];
  }, [workspaces, selectedWorkspaceId]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (selectedWorkspaceId !== "all" && b.organizationId !== selectedWorkspaceId) {
        return false;
      }
      if (selectedRoomId !== "all" && b.roomId !== selectedRoomId) {
        return false;
      }
      return true;
    });
  }, [bookings, selectedWorkspaceId, selectedRoomId]);

  const dayBookings = useMemo(
    () => filteredBookings.filter((b) => b.date === selectedDate),
    [filteredBookings, selectedDate],
  );

  // Grid bulanan (Senin - Minggu)
  const monthGrid = useMemo(() => {
    const firstDay = new Date(monthCursor.year, monthCursor.month, 1);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
    // Konversi Minggu=0 -> 6, Senin=1 -> 0
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ iso: string; dayNumber: number; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const dt = new Date(monthCursor.year, monthCursor.month, -i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate(),
      ).padStart(2, "0")}`;
      cells.push({ iso, dayNumber: dt.getDate(), inMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, "0")}-${String(
        d,
      ).padStart(2, "0")}`;
      cells.push({ iso, dayNumber: d, inMonth: true });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let t = 1; t <= trailing; t++) {
      const dt = new Date(monthCursor.year, monthCursor.month + 1, t);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate(),
      ).padStart(2, "0")}`;
      cells.push({ iso, dayNumber: dt.getDate(), inMonth: false });
    }

    return cells;
  }, [monthCursor]);

  const handleSelectWorkspace = (wsId: string) => {
    setSelectedWorkspaceId(wsId);
    setSelectedRoomId("all");
  };

  const shiftMonth = (offset: number) => {
    const dt = new Date(monthCursor.year, monthCursor.month + offset, 1);
    setMonthCursor({ year: dt.getFullYear(), month: dt.getMonth() });
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Jadwal Real-Time Lima Mitra Surabaya
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mt-1">
            Kalender Ketersediaan Workspace
          </h1>
          <p className="text-sm text-muted mt-1.5 max-w-[65ch]">
            Pantau slot jam kosong dan terisi di seluruh ruangan NugasSpace, NalarTemu, Selasar Koridor, Kolega, dan Sinergi Lab. Klik jam kosong untuk langsung memesan.
          </p>
        </div>

        {/* Mode Tampilan Switcher */}
        <div className="inline-flex rounded-control border border-line bg-surface p-1 shrink-0 self-start">
          <button
            type="button"
            onClick={() => setViewMode("harian")}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "harian"
                ? "bg-amber-500 text-slate-950"
                : "text-muted hover:text-foreground"
            }`}
          >
            Linimasa Harian
          </button>
          <button
            type="button"
            onClick={() => setViewMode("bulanan")}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "bulanan"
                ? "bg-amber-500 text-slate-950"
                : "text-muted hover:text-foreground"
            }`}
          >
            Kalender Bulanan
          </button>
        </div>
      </div>

      {/* Filter Bar: Workspace + Ruangan + Tanggal/Bulan */}
      <section
        aria-label="Filter kalender workspace"
        className="rounded-panel border border-line bg-surface p-4 sm:p-5 space-y-4"
      >
        {/* Filter Pills Workspace */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectWorkspace("all")}
            className={`px-3.5 py-2 rounded-control text-xs font-semibold border transition-colors cursor-pointer ${
              selectedWorkspaceId === "all"
                ? "bg-amber-500 border-amber-500 text-slate-950"
                : "bg-background border-line text-foreground hover:bg-surface-muted"
            }`}
          >
            Semua Mitra ({workspaces.length})
          </button>
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => handleSelectWorkspace(ws.id)}
              className={`px-3.5 py-2 rounded-control text-xs font-semibold border transition-colors cursor-pointer ${
                selectedWorkspaceId === ws.id
                  ? "bg-amber-500 border-amber-500 text-slate-950"
                  : "bg-background border-line text-foreground hover:bg-surface-muted"
              }`}
            >
              {ws.shortName}
            </button>
          ))}
        </div>

        {/* Kontrol Ruangan & Periode */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-line">
          {/* Select Ruangan */}
          <div className="flex items-center gap-3">
            <label htmlFor="room-filter" className="text-xs font-semibold text-muted shrink-0">
              Filter Ruangan
            </label>
            <select
              id="room-filter"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="rounded-control border border-line bg-background px-3 py-2 text-xs font-medium text-foreground min-w-[220px]"
            >
              <option value="all">Semua Ruangan ({availableRoomsForDropdown.length})</option>
              {availableRoomsForDropdown.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.wsShortName} — {r.name} ({r.capacity} org)
                </option>
              ))}
            </select>
          </div>

          {/* Kontrol Tanggal / Bulan */}
          {viewMode === "harian" ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
                className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className={`px-3 py-2 rounded-control border text-xs font-semibold cursor-pointer ${
                  selectedDate === todayIso
                    ? "bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300"
                    : "border-line bg-background text-foreground hover:bg-surface-muted"
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
                className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Berikutnya
              </button>
              <input
                type="date"
                aria-label="Pilih tanggal jadwal"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="px-3 py-1.5 rounded-control border border-line bg-background text-xs font-mono text-foreground"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Bulan Lalu
              </button>
              <span className="px-3 py-1.5 text-sm font-bold text-foreground min-w-[140px] text-center">
                {MONTH_NAMES[monthCursor.month]} {monthCursor.year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Bulan Depan
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Legenda Status */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="font-semibold text-foreground">
          {viewMode === "harian"
            ? `Menampilkan ketersediaan untuk: ${formatReadableDate(selectedDate)}`
            : `Jadwal terkonfirmasi bulan ${MONTH_NAMES[monthCursor.month]} ${monthCursor.year}`}
        </div>
        <div className="flex items-center gap-5 text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-status-done/20 border border-status-done/50 inline-block" />
            Tersedia (klik untuk pesan)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-status-cancelled/20 border border-status-cancelled/50 inline-block" />
            Terisi (klik untuk detail)
          </span>
        </div>
      </div>

      {/* VIEW 1: LINIMASA HARIAN PER WORKSPACE & RUANGAN */}
      {viewMode === "harian" ? (
        <div className="space-y-6">
          {visibleWorkspaces.length === 0 ? (
            <div className="p-10 rounded-panel border border-line bg-surface text-center">
              <p className="text-base font-semibold text-foreground">
                Tidak ada ruangan yang cocok dengan filter saat ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedWorkspaceId("all");
                  setSelectedRoomId("all");
                }}
                className="mt-3 px-4 py-2 rounded-control bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            visibleWorkspaces.map((ws) => (
              <section
                key={ws.id}
                className="rounded-panel border border-line bg-surface overflow-hidden"
              >
                {/* Header Mitra Workspace */}
                <div className="px-5 py-4 border-b border-line bg-surface-muted/40 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-foreground">{ws.name}</h2>
                    <p className="text-xs text-muted">{ws.city} · {ws.rooms.length} ruangan aktif</p>
                  </div>

                  <Link
                    href={`/workspace/${ws.slug}`}
                    className="inline-flex items-center px-3.5 py-1.5 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
                  >
                    Buka Halaman Mitra
                  </Link>
                </div>

                {/* Baris Ruangan & Slot Jam 08:00 - 21:00 */}
                <div className="divide-y divide-line">
                  {ws.rooms.map((room) => {
                    const roomBookings = dayBookings.filter((b) => b.roomId === room.id);

                    return (
                      <div key={room.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-sm font-bold text-foreground">{room.name}</span>
                            <span className="text-xs text-muted ml-2.5 tabular-nums">
                              Kapasitas {room.capacity} org · Rp{" "}
                              {room.pricePerHour.toLocaleString("id-ID")}/jam
                            </span>
                          </div>
                          <Link
                            href={`/workspace/${ws.slug}?room=${room.id}&date=${selectedDate}&tab=calendar`}
                            className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                          >
                            Pesan {room.name}
                          </Link>
                        </div>

                        {/* Grid 14 Slot Jam */}
                        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                          {HOURS.map((hour) => {
                            const slotStart = hour * 60;
                            const slotEnd = (hour + 1) * 60;
                            const match = roomBookings.find((b) => {
                              const bStart = toMinutes(b.startTime);
                              const bEnd = toMinutes(b.endTime);
                              return bStart < slotEnd && bEnd > slotStart;
                            });
                            const hourLabel = `${String(hour).padStart(2, "0")}:00`;

                            if (match) {
                              return (
                                <button
                                  key={hour}
                                  type="button"
                                  onClick={() => setInspectBooking(match)}
                                  title={`${match.title} (${match.startTime}–${match.endTime})`}
                                  className="p-2 rounded-control border border-status-cancelled/35 bg-status-cancelled/10 hover:bg-status-cancelled/20 text-center transition-colors cursor-pointer"
                                >
                                  <span className="block font-mono text-xs font-semibold text-status-cancelled tabular-nums">
                                    {hourLabel}
                                  </span>
                                  <span className="block text-[11px] font-medium text-status-cancelled truncate mt-0.5">
                                    Terisi
                                  </span>
                                </button>
                              );
                            }

                            return (
                              <Link
                                key={hour}
                                href={`/workspace/${ws.slug}?room=${room.id}&date=${selectedDate}&start=${hourLabel}&tab=calendar`}
                                title={`Pesan ${room.name} pukul ${hourLabel}`}
                                className="p-2 rounded-control border border-status-done/30 bg-status-done/10 hover:bg-amber-500/20 hover:border-amber-500 text-center transition-colors block"
                              >
                                <span className="block font-mono text-xs font-semibold text-foreground tabular-nums">
                                  {hourLabel}
                                </span>
                                <span className="block text-[11px] font-medium text-status-done mt-0.5">
                                  Kosong
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      ) : (
        /* VIEW 2: KALENDER BULANAN */
        <section className="rounded-panel border border-line bg-surface overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface-muted/40">
            {DAY_HEADERS.map((dayName) => (
              <div
                key={dayName}
                className="py-3 text-center text-xs font-semibold text-muted uppercase tracking-wider"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-line">
            {monthGrid.map((cell) => {
              const items = filteredBookings.filter((b) => b.date === cell.iso);
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;

              return (
                <div
                  key={cell.iso}
                  className={`min-h-[110px] sm:min-h-[130px] p-2 flex flex-col gap-1.5 transition-colors ${
                    !cell.inMonth
                      ? "bg-surface-muted/30 text-muted/60"
                      : isSelected
                        ? "bg-amber-500/5"
                        : "bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(cell.iso);
                        setViewMode("harian");
                      }}
                      className={`w-7 h-7 rounded-control text-xs font-mono font-bold flex items-center justify-center cursor-pointer transition-colors ${
                        isToday
                          ? "bg-amber-500 text-slate-950"
                          : "hover:bg-surface-muted text-foreground"
                      }`}
                      title={`Lihat linimasa ${cell.iso}`}
                    >
                      {cell.dayNumber}
                    </button>
                    {items.length > 0 && (
                      <span className="text-[11px] font-mono text-muted tabular-nums">
                        {items.length} sesi
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {items.slice(0, 3).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setInspectBooking(b)}
                        className="w-full text-left px-2 py-1 rounded text-[11px] bg-amber-500/15 hover:bg-amber-500/25 text-foreground border border-amber-500/25 truncate cursor-pointer"
                      >
                        <span className="font-mono font-semibold mr-1">{b.startTime}</span>
                        <span>{b.roomName}</span>
                      </button>
                    ))}
                    {items.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(cell.iso);
                          setViewMode("harian");
                        }}
                        className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline px-1 cursor-pointer"
                      >
                        +{items.length - 3} lainnya
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal Detail Sesi Terisi */}
      {inspectBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-detail-title"
        >
          <div className="w-full max-w-md rounded-panel bg-surface border border-line p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {inspectBooking.organizationName} · {inspectBooking.roomName}
                </span>
                <h3 id="session-detail-title" className="text-lg font-bold text-foreground mt-0.5">
                  {inspectBooking.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectBooking(null)}
                aria-label="Tutup detail"
                className="px-2.5 py-1 rounded-control border border-line text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Tanggal</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {inspectBooking.date}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jam Pemakaian</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {inspectBooking.startTime} – {inspectBooking.endTime} (
                  {(Math.round(inspectBooking.durationHours * 100) / 100).toLocaleString(
                    "id-ID",
                    { maximumFractionDigits: 2 },
                  )}{" "}
                  jam)
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Pemesan / PJ</dt>
                <dd className="font-semibold text-foreground">{inspectBooking.pjName}</dd>
              </div>
              {inspectBooking.purpose && (
                <div className="pt-2 border-t border-line">
                  <dt className="text-xs text-muted mb-1">Keperluan</dt>
                  <dd className="text-sm text-foreground">{inspectBooking.purpose}</dd>
                </div>
              )}
            </dl>

            <div className="pt-3 border-t border-line flex items-center justify-end gap-2">
              <Link
                href={`/workspace/${inspectBooking.organizationSlug}?date=${inspectBooking.date}&tab=calendar`}
                className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Cek Jam Kosong Lainnya di Mitra Ini
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
