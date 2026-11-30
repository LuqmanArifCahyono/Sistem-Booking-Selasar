"use client";

import React, { useState } from "react";
import Link from "next/link";

export interface WrappedWorkspaceStat {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  faculty: string;
  sessions: number;
  hours: number;
  revenue: number;
  rating: number;
}

export interface WrappedRoomStat {
  id: string;
  name: string;
  workspaceName: string;
  workspaceSlug: string;
  capacity: number;
  pricePerHour: number;
  sessions: number;
  hours: number;
}

export interface WrappedFacilityStat {
  name: string;
  workspaceName: string;
  count: number;
  price: number;
}

interface CampusWrappedClientProps {
  workspaces: WrappedWorkspaceStat[];
  rooms: WrappedRoomStat[];
  facilities: WrappedFacilityStat[];
  totalSessions: number;
  totalHours: number;
}

export function CampusWrappedClient({
  workspaces,
  rooms,
  facilities,
  totalSessions,
  totalHours,
}: CampusWrappedClientProps) {
  const [activeSlide, setActiveSlide] = useState(0);

  const topWorkspace = workspaces[0] ?? null;
  const topRoom = rooms[0] ?? null;
  const topFacility = facilities[0] ?? null;
  const maxWsHours = Math.max(1, ...workspaces.map((w) => w.hours));
  const maxRoomHours = Math.max(1, ...rooms.map((r) => r.hours));

  const slides = [
    {
      eyebrow: "Slide 01 · Venue Paling Populer",
      title: topWorkspace ? topWorkspace.name : "NugasSpace Study & Work Lounge",
      statValue: topWorkspace ? `${topWorkspace.hours} Jam` : "0 Jam",
      statSub: topWorkspace
        ? `${topWorkspace.sessions} sesi pemesanan terkonfirmasi di ${topWorkspace.city}`
        : "Belum ada transaksi tercatat",
      description:
        "Menjadi tempat kerja dan belajar dengan total durasi sewa paling tinggi dibandingkan empat mitra lainnya di Surabaya.",
      ctaHref: topWorkspace ? `/workspace/${topWorkspace.slug}` : "/#katalog",
      ctaLabel: "Kunjungi Halaman Venue #1",
    },
    {
      eyebrow: "Slide 02 · Ruangan Paling Banyak Dipesan",
      title: topRoom ? topRoom.name : "Ruangan Favorit",
      statValue: topRoom ? `${topRoom.hours} Jam` : "0 Jam",
      statSub: topRoom
        ? `${topRoom.workspaceName} · Kapasitas ${topRoom.capacity} org`
        : "Belum ada data ruangan",
      description:
        "Ruangan dengan jam pakai tertinggi di seluruh jaringan CampusSpace untuk kebutuhan fokus individu, diskusi, dan workshop.",
      ctaHref: topRoom ? `/workspace/${topRoom.workspaceSlug}` : "/#katalog",
      ctaLabel: "Pesan Ruangan Ini",
    },
    {
      eyebrow: "Slide 03 · Total Jam Produktif Komunitas",
      title: `${totalHours} Jam Ruang Terpakai`,
      statValue: `${totalSessions} Sesi`,
      statSub: `Tersebar di ${workspaces.length} mitra workspace Surabaya`,
      description:
        "Akumulasi seluruh jam belajar, rapat organisasi, dan produksi kreatif mahasiswa tanpa perlu antre chat admin manual.",
      ctaHref: "/kalender",
      ctaLabel: "Lihat Jadwal Ketersediaan",
    },
    {
      eyebrow: "Slide 04 · Add-On Fasilitas Favorit",
      title: topFacility ? topFacility.name : "Proyektor & Paket Kopi",
      statValue: topFacility ? `${topFacility.count}x Dipilih` : "0x",
      statSub: topFacility
        ? `Tersedia di ${topFacility.workspaceName} · Rp ${topFacility.price.toLocaleString("id-ID")}`
        : "Belum ada fasilitas add-on dipesan",
      description:
        "Fasilitas tambahan yang paling sering dipasangkan bersama penyewaan ruangan untuk menunjang presentasi dan kenyamanan acara.",
      ctaHref: "/#katalog",
      ctaLabel: "Jelajahi Semua Fasilitas",
    },
  ];

  const current = slides[activeSlide];

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Kilas Balik Data Nyata 2026
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mt-1">
            CampusSpace Wrapped
          </h1>
          <p className="text-sm text-muted mt-1.5 max-w-[65ch]">
            Rekap tempat, ruangan, dan fasilitas yang paling sering disewa berdasarkan transaksi terkonfirmasi di database.
          </p>
        </div>

        <Link
          href="/#katalog"
          className="inline-flex min-h-11 items-center px-4 py-2 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs sm:text-sm font-semibold text-foreground transition-colors shrink-0 self-start"
        >
          Kembali ke Katalog
        </Link>
      </div>

      {/* Interactive Story Deck (Spotify Wrapped Style) */}
      <section aria-label="Sorotan Interaktif CampusSpace Wrapped" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Main Story Card */}
        <div className="lg:col-span-8 rounded-panel border border-line bg-surface p-6 sm:p-8 flex flex-col justify-between min-h-[320px]">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {current.eyebrow}
              </span>
              <span className="text-xs font-mono text-muted tabular-nums">
                {activeSlide + 1} / {slides.length}
              </span>
            </div>

            <div className="pt-2">
              <h2 className="text-2xl sm:text-4xl font-bold text-foreground tracking-tight text-balance">
                {current.title}
              </h2>
              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="text-3xl sm:text-5xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {current.statValue}
                </span>
                <span className="text-sm font-medium text-muted">{current.statSub}</span>
              </div>
              <p className="mt-4 text-sm text-muted max-w-[58ch] leading-relaxed">
                {current.description}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="pt-6 mt-6 border-t border-line flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
              >
                Berikutnya
              </button>
            </div>

            <Link
              href={current.ctaHref}
              className="inline-flex min-h-10 items-center px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
            >
              {current.ctaLabel}
            </Link>
          </div>
        </div>

        {/* Slide Index Selector */}
        <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
          {slides.map((slide, idx) => (
            <button
              key={slide.eyebrow}
              type="button"
              onClick={() => setActiveSlide(idx)}
              className={`p-4 rounded-panel border text-left transition-colors cursor-pointer ${
                activeSlide === idx
                  ? "border-amber-500 bg-amber-500/10"
                  : "border-line bg-surface hover:bg-surface-muted/60"
              }`}
            >
              <span className="text-xs font-mono text-muted block">0{idx + 1}</span>
              <span className="text-sm font-bold text-foreground block mt-0.5 truncate">
                {slide.title}
              </span>
              <span className="text-xs font-mono text-amber-700 dark:text-amber-400 block mt-1 tabular-nums">
                {slide.statValue}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Grafik Peringkat 5 Mitra Workspace */}
      <section className="rounded-panel border border-line bg-surface p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground tracking-tight">
              Grafik Okupansi 5 Mitra Workspace (Berdasarkan Total Jam Terpakai)
            </h2>
            <p className="text-xs text-muted mt-1">
              Menjawab tempat mana yang paling sering dipilih penyewa di Surabaya.
            </p>
          </div>
          <span className="text-xs font-mono text-muted tabular-nums">
            Total {totalSessions} sesi · {totalHours} jam
          </span>
        </div>

        <div className="space-y-4">
          {workspaces.map((ws, idx) => {
            const pct = Math.round((ws.hours / maxWsHours) * 100);
            return (
              <div key={ws.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-control flex items-center justify-center text-xs font-bold font-mono tabular-nums shrink-0 ${
                        idx === 0
                          ? "bg-amber-500 text-slate-950"
                          : "bg-surface-muted text-foreground border border-line"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <Link
                      href={`/workspace/${ws.slug}`}
                      className="font-bold text-foreground hover:text-amber-700 dark:hover:text-amber-400 transition-colors truncate"
                    >
                      {ws.name}
                    </Link>
                    <span className="text-xs text-muted hidden sm:inline">({ws.city})</span>
                  </div>

                  <div className="font-mono text-xs text-foreground tabular-nums shrink-0">
                    <span className="font-bold">{ws.hours} jam</span>
                    <span className="text-muted ml-2">({ws.sessions} sesi)</span>
                  </div>
                </div>

                <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      idx === 0 ? "bg-amber-500" : "bg-foreground/35"
                    }`}
                    style={{ width: `${Math.max(6, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Peringkat Ruangan & Fasilitas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Grafik Ruangan Paling Sering Digunakan */}
        <section className="lg:col-span-8 rounded-panel border border-line bg-surface p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-foreground tracking-tight">
              Ruangan Paling Sering Disewa
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Perbandingan pemakaian seluruh ruangan dari 5 mitra workspace.
            </p>
          </div>

          <div className="divide-y divide-line">
            {rooms.map((room, idx) => {
              const barPct = Math.round((room.hours / maxRoomHours) * 100);
              return (
                <div key={room.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-muted tabular-nums">
                          #{idx + 1}
                        </span>
                        <Link
                          href={`/workspace/${room.workspaceSlug}?room=${room.id}`}
                          className="text-sm font-bold text-foreground hover:text-amber-700 dark:hover:text-amber-400 transition-colors truncate"
                        >
                          {room.name}
                        </Link>
                      </div>
                      <p className="text-xs text-muted mt-0.5 tabular-nums">
                        {room.workspaceName} · Kapasitas {room.capacity} org · Rp{" "}
                        {room.pricePerHour.toLocaleString("id-ID")}/jam
                      </p>
                    </div>

                    <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                      <span className="font-bold text-foreground block">{room.hours} jam</span>
                      <span className="text-muted">{room.sessions} sesi</span>
                    </div>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? "bg-amber-500" : "bg-foreground/25"
                      }`}
                      style={{ width: `${Math.max(4, barPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Fasilitas Terfavorit */}
        <section className="lg:col-span-4 rounded-panel border border-line bg-surface p-6 space-y-4 self-start">
          <div>
            <h2 className="text-lg font-bold text-foreground tracking-tight">
              Add-On Terpopuler
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Fasilitas pendukung yang paling sering ditambahkan penyewa.
            </p>
          </div>

          {facilities.length === 0 ? (
            <p className="text-sm text-muted py-4">Belum ada fasilitas add-on yang dipesan.</p>
          ) : (
            <div className="divide-y divide-line">
              {facilities.map((fac, idx) => (
                <div key={`${fac.name}-${idx}`} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{fac.name}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {fac.workspaceName} · Rp {fac.price.toLocaleString("id-ID")}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-control bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-xs font-bold tabular-nums shrink-0">
                    {fac.count}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
