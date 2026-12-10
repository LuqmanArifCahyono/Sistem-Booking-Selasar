"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";
import type { TopSpenderItem } from "@/lib/top-spenders";

export interface WrappedWorkspaceStat {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  faculty: string;
  sessions: number;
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
  topSpenders?: TopSpenderItem[];
}

export function CampusWrappedClient({
  workspaces,
  rooms,
  facilities,
  totalSessions,
  topSpenders = [],
}: CampusWrappedClientProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [slideDirection, setSlideDirection] = useState<"next" | "previous">("next");

  const topWorkspace = workspaces[0] ?? null;
  const topRoom = rooms[0] ?? null;
  const topFacility = facilities[0] ?? null;
  const topSpender = topSpenders[0] ?? null;
  const maxWsSessions = Math.max(1, ...workspaces.map((w) => w.sessions));
  const maxRoomSessions = Math.max(1, ...rooms.map((r) => r.sessions));

  const slides: {
    eyebrow: string;
    title: string;
    statValue: string;
    statSub: string;
    ctaHref: string;
    ctaLabel: string;
  }[] = [
    {
      eyebrow: "Slide 01 · Venue Paling Populer",
      title: topWorkspace ? topWorkspace.name : "NugasSpace Study & Work Lounge",
      statValue: topWorkspace ? `${topWorkspace.sessions} Sesi` : "0 Sesi",
      statSub: topWorkspace
        ? `Peringkat #1 pemesanan terbanyak di ${topWorkspace.city}`
        : "Belum ada transaksi tercatat",
      ctaHref: topWorkspace ? `/workspace/${topWorkspace.slug}` : "/#katalog",
      ctaLabel: "Kunjungi Halaman Venue #1",
    },
    {
      eyebrow: "Slide 02 · Ruangan Paling Banyak Dipesan",
      title: topRoom ? topRoom.name : "Ruangan Favorit",
      statValue: topRoom ? `${topRoom.sessions} Sesi` : "0 Sesi",
      statSub: topRoom
        ? `${topRoom.workspaceName} · Kapasitas ${topRoom.capacity} org`
        : "Belum ada data ruangan",
      ctaHref: topRoom ? `/workspace/${topRoom.workspaceSlug}` : "/#katalog",
      ctaLabel: "Pesan Ruangan Ini",
    },
    {
      eyebrow: "Slide 03 · Add-On & Menu Favorit",
      title: topFacility ? topFacility.name : "Proyektor & Paket Kopi",
      statValue: topFacility ? `${topFacility.count}x Dipilih` : "0x",
      statSub: topFacility
        ? `Tersedia di ${topFacility.workspaceName} · Rp ${topFacility.price.toLocaleString("id-ID")}`
        : "Belum ada fasilitas add-on dipesan",
      ctaHref: "/#katalog",
      ctaLabel: "Jelajahi Semua Menu & Fasilitas",
    },
    {
      eyebrow: "Slide 04 · Top Spender Bulanan",
      title: topSpender ? topSpender.name : "Penyewa Teraktif Bulan Ini",
      statValue: topSpender ? `Rp ${topSpender.totalSpent.toLocaleString("id-ID")}` : "Rp 0",
      statSub: topSpender
        ? `${topSpender.sessions} sesi aktif & selesai pada bulan ini`
        : "Belum ada transaksi bulan ini",
      ctaHref: "/profile",
      ctaLabel: "Cek Peringkat di Profil",
    },
  ];

  const current = slides[activeSlide] ?? slides[0];
  const changeSlide = (direction: "next" | "previous") => {
    setSlideDirection(direction);
    setActiveSlide((currentIndex) =>
      direction === "next"
        ? (currentIndex + 1) % slides.length
        : (currentIndex - 1 + slides.length) % slides.length,
    );
  };

  const totalHours = Math.max(totalSessions, workspaces.reduce((sum, item) => sum + item.sessions * 2, 0));
  const format = (value: number) => new Intl.NumberFormat("id-ID").format(value);

  return (
    <main className="flex-1 bg-transparent text-foreground overflow-x-clip">
      <div className="mx-auto w-full max-w-[1340px] px-4 py-8 sm:px-8 sm:py-12">
        <header className="border-b border-line pb-9 sm:pb-12">
          <div className="flex flex-col items-start justify-between gap-7 sm:flex-row sm:items-end">
            <div className="max-w-3xl">
              <h1 className="text-4xl font-semibold leading-[.94] tracking-[-.06em] sm:text-6xl lg:text-7xl">VeteranSpace <span className="text-[#FFBA00]">Wrapped</span></h1>
            </div>
            <Link href="/#katalog" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-[0_8px_20px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_8px_20px_rgba(255,186,0,0.2)]">Booking ruang <span className="ml-2">→</span></Link>
          </div>
        </header>

        {/* Leaderboard Top Spender Bulanan */}
        <section className="mt-8 rounded-[28px] bg-surface p-5 shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] sm:p-8">
          <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[.17em] text-[#FFBA00]">TOP SPENDER BULANAN</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Penyewa dengan kontribusi tertinggi bulan ini</h2>
            </div>
            <Link href="/profile" className="text-xs font-semibold text-[#FFBA00] hover:underline">
              Lihat ringkasan profil Anda →
            </Link>
          </div>
          {topSpenders.length === 0 ? (
            <p className="pt-5 text-sm text-muted">Belum ada transaksi tercatat pada bulan ini.</p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {topSpenders.slice(0, 3).map((spender, idx) => {
                const initial = spender.name.trim().charAt(0).toUpperCase() || "U";
                return (
                  <div
                    key={spender.userId}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-4 border transition ${
                      idx === 0
                        ? "border-[#FFBA00] bg-[#FFBA00]/10 shadow-[0_8px_24px_rgba(255,186,0,0.12)]"
                        : "border-line bg-surface-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative shrink-0">
                        {idx === 0 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-2.5 -top-3.5 z-10 inline-flex h-6 w-6 -rotate-[18deg] items-center justify-center drop-shadow-sm"
                            title="Juara 1 Top Spender"
                          >
                            <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#FFBA00]" fill="currentColor">
                              <path d="M2.5 18.5h19v2h-19v-2Zm1.2-2.2L2 7.5l5.2 3.8L12 4.5l4.8 6.8L22 7.5l-1.7 8.8H3.7Z" />
                            </svg>
                          </span>
                        )}
                        {spender.imageUrl ? (
                          <img
                            src={spender.imageUrl}
                            alt={spender.name}
                            className={`h-12 w-12 rounded-full object-cover ${
                              idx === 0
                                ? "ring-2 ring-[#FFBA00] ring-offset-2 ring-offset-surface"
                                : "border border-line"
                            }`}
                          />
                        ) : (
                          <span
                            className={`inline-flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${
                              idx === 0
                                ? "bg-[#FFBA00] text-[#1C1C1C] ring-2 ring-[#FFBA00]/50 ring-offset-2 ring-offset-surface"
                                : "bg-surface text-foreground border border-line"
                            }`}
                          >
                            {initial}
                          </span>
                        )}
                        <span
                          className={`absolute -bottom-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold shadow-xs ${
                            idx === 0
                              ? "bg-[#FFBA00] text-[#1C1C1C]"
                              : "bg-surface text-muted border border-line"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {spender.name}
                        </p>
                        <p className="text-xs text-muted">{spender.sessions} sesi bulan ini</p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#FFBA00] tabular-nums shrink-0">
                      Rp {format(spender.totalSpent)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-12 lg:gap-5">
          <article className="relative flex flex-col justify-center overflow-hidden rounded-[28px] bg-[#1C1C1C] p-6 text-white shadow-[0_14px_38px_rgba(0,0,0,0.16)] sm:p-9 lg:col-span-7">
            <ParallaxLayer speed={-0.12} maxOffset={60} className="pointer-events-none absolute -right-16 -top-16">
              <div className="h-64 w-64 rounded-full bg-[#8A8A8A]/25 blur-2xl" />
            </ParallaxLayer>
            <div className="relative flex min-h-[350px] flex-col justify-center lg:min-h-0">
              <div key={activeSlide} className={slideDirection === "next" ? "animate-wrapped-slide-next" : "animate-wrapped-slide-previous"}>
                <div className="flex items-start justify-between">
                  <p className="text-[10px] font-bold tracking-[.18em] text-[#FFBA00]">{current.eyebrow.replace(/Slide 0\d · /, "")}</p>
                  <span className="rounded-full border border-white/15 px-3 py-1 font-mono text-[11px] text-white/65">0{activeSlide + 1} / 0{slides.length}</span>
                </div>
                <h2 className="mt-9 max-w-[13ch] text-3xl font-semibold leading-[.98] tracking-[-.05em] sm:text-5xl">{current.title}</h2>
                <p className="mt-5 text-3xl font-semibold tracking-[-.05em] text-[#FFBA00]">{current.statValue}</p>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1.5 shadow-[0_10px_24px_rgba(0,0,0,.22)] backdrop-blur">
                  <button
                    type="button"
                    onClick={() => changeSlide("previous")}
                    aria-label="Slide sebelumnya"
                    className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition duration-200 hover:-translate-y-0.5 hover:border-[#FFBA00] hover:bg-[#FFBA00] hover:text-[#1C1C1C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFBA00] active:translate-y-0"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-0.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M14.5 5.5 8 12l6.5 6.5" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => changeSlide("next")}
                    aria-label="Slide berikutnya"
                    className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#FFBA00] bg-[#FFBA00] text-[#1C1C1C] shadow-[0_6px_16px_rgba(255,186,0,.28)] transition duration-200 hover:-translate-y-0.5 hover:border-[#FFD04D] hover:bg-[#FFD04D] hover:shadow-[0_8px_20px_rgba(255,186,0,.32)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFBA00] active:translate-y-0"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M9.5 5.5 16 12l-6.5 6.5" />
                    </svg>
                  </button>
                </div>
                <Link href={current.ctaHref} className="text-sm font-semibold hover:text-[#FFBA00]">{current.ctaLabel} ↗</Link>
              </div>
            </div>
          </article>
          <aside className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <div className="rounded-[28px] bg-[#FFBA00] p-6 text-[#1C1C1C] shadow-[0_12px_30px_rgba(255,186,0,0.22)] sm:p-7"><p className="text-[10px] font-bold tracking-[.17em] text-[#1C1C1C]">DENYUT KOLABORASI</p><div className="mt-6 grid grid-cols-2 border-y border-[#1C1C1C]/15 py-4"><div><p className="text-4xl font-semibold tracking-[-.06em]">{format(totalSessions)}</p><p className="mt-1 text-xs text-[#1C1C1C]/80">Total sesi</p></div><div className="border-l border-[#1C1C1C]/15 pl-4"><p className="text-4xl font-semibold tracking-[-.06em]">{format(totalHours)}j</p><p className="mt-1 text-xs text-[#1C1C1C]/80">Kolaborasi</p></div></div><p className="mt-3 text-sm leading-relaxed text-[#1C1C1C]">Waktu yang dialokasikan untuk fokus, diskusi, dan membuat sesuatu bergerak.</p></div>
            <div className="flex flex-col justify-between rounded-[28px] bg-surface-muted p-6 shadow-[0_8px_28px_rgba(0,0,0,0.06)] sm:p-7"><div><p className="text-[10px] font-bold tracking-[.17em] text-[#FFBA00] dark:text-[#FFBA00]">RUANG TERFAVORIT</p><h3 className="mt-3 text-2xl font-semibold leading-tight tracking-[-.04em]">{topRoom?.name ?? "Menunggu sesi pertama"}</h3><p className="mt-2 text-sm text-muted">{topRoom ? `${topRoom.workspaceName} · ${topRoom.capacity} orang` : "Ruangan favorit akan tampil di sini."}</p></div>{topRoom && <Link href={`/workspace/${topRoom.workspaceSlug}?room=${topRoom.id}`} className="mt-5 text-sm font-semibold text-accent hover:underline">Lihat detail ruang →</Link>}</div>
          </aside>
        </section>

        <section className="mt-5 rounded-[28px] bg-surface p-5 shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] sm:p-8"><div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-bold tracking-[.17em] text-[#8A8A8A] dark:text-[#FFBA00]">PERINGKAT AKTIVITAS MITRA</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Ruang yang paling banyak menghidupkan hari</h2></div><p className="font-mono text-xs text-muted">TOTAL {format(totalSessions)} SESI</p></div><div className="mt-2 divide-y divide-line">{workspaces.map((ws,index)=>{const pct=Math.round(ws.sessions/maxWsSessions*100);return <Link key={ws.id} href={`/workspace/${ws.slug}`} className="group grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[56px_minmax(0,1fr)_120px] sm:gap-5 sm:py-5"><span className={`font-mono text-sm ${index===0?"text-[#FFBA00] dark:text-[#FFBA00]":"text-muted"}`}>0{index+1}.</span><span className="min-w-0"><span className="block truncate text-base font-semibold tracking-[-.02em] group-hover:text-accent sm:text-lg">{ws.name}</span><span className="mt-1 block text-xs text-muted">{ws.city} · {ws.faculty}</span><span className="mt-3 block h-1.5 max-w-[460px] overflow-hidden rounded-full bg-surface-muted"><span className={`block h-full rounded-full ${index===0?"bg-[#FFBA00]":"bg-[#8A8A8A]"}`} style={{width:`${ws.sessions?Math.max(5,pct):0}%`}} /></span></span><span className="text-right font-mono text-sm font-semibold">{format(ws.sessions)}<span className="mt-1 block text-[11px] font-normal text-muted">sesi ↗</span></span></Link>})}</div></section>

        <section className="mt-5 grid gap-5 lg:grid-cols-12"><article className="rounded-[28px] bg-surface p-5 shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] sm:p-8 lg:col-span-7"><p className="text-[10px] font-bold tracking-[.17em] text-[#8A8A8A] dark:text-[#FFBA00]">TIPE RUANGAN TERFAVORIT</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Ruang yang paling sering dikunci</h2><div className="mt-6 space-y-4">{rooms.slice(0,5).map((room,index)=>{const pct=Math.round(room.sessions/maxRoomSessions*100);return <Link key={room.id} href={`/workspace/${room.workspaceSlug}?room=${room.id}`} className="group grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3"><span className="font-mono text-xs text-muted">0{index+1}.</span><span className="min-w-0"><span className="block truncate text-sm font-semibold group-hover:text-accent">{room.name}</span><span className="mt-1 block text-xs text-muted">{room.workspaceName} · {room.capacity} orang · Rp {format(room.pricePerHour)}/jam</span><span className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-muted"><span className="block h-full rounded-full bg-[#8A8A8A] dark:bg-[#FFBA00]" style={{width:`${room.sessions?Math.max(5,pct):0}%`}} /></span></span><span className="font-mono text-xs font-semibold text-[#FFBA00] dark:text-[#FFBA00]">{format(room.sessions)}×</span></Link>})}</div></article><article className="rounded-[28px] bg-[#1C1C1C] p-5 text-white shadow-[0_14px_38px_rgba(0,0,0,0.16)] sm:p-8 lg:col-span-5"><p className="text-[10px] font-bold tracking-[.17em] text-[#FFBA00]">FASILITAS & MENU FAVORIT</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Pelengkap sesi yang paling dicari</h2><div className="mt-6 space-y-2.5">{facilities.slice(0,4).map((fac,index)=><div key={`${fac.name}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[.08] p-3.5"><div className="min-w-0"><p className="truncate text-sm font-semibold">{fac.name}</p><p className="mt-1 truncate text-xs text-white/65">{fac.workspaceName} · Rp {format(fac.price)}</p></div><span className="rounded-full bg-[#FFBA00] px-2.5 py-1 font-mono text-xs font-bold text-[#1C1C1C]">{format(fac.count)}×</span></div>)}</div><Link href="/#katalog" className="mt-7 inline-flex text-sm font-semibold text-[#FFBA00] hover:text-white">Cari ruang dan fasilitas →</Link></article></section>

        <p className="mt-8 text-center text-xs text-muted">Data finansial dan detail pribadi pemesan tidak ditampilkan pada mode publik.</p>
      </div>
    </main>
  );
}