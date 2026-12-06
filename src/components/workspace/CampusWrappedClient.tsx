"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";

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
}

export function CampusWrappedClient({
  workspaces,
  rooms,
  facilities,
  totalSessions,
}: CampusWrappedClientProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [slideDirection, setSlideDirection] = useState<"next" | "previous">("next");

  const topWorkspace = workspaces[0] ?? null;
  const topRoom = rooms[0] ?? null;
  const topFacility = facilities[0] ?? null;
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
              <h1 className="text-4xl font-semibold leading-[.94] tracking-[-.06em] sm:text-6xl lg:text-7xl">VeteranSpace <span className="text-[#6D9773] dark:text-[#FFBA00]">Wrapped</span></h1>
            </div>
            <Link href="/#katalog" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-[0_8px_20px_rgba(12,59,46,0.18)] transition hover:-translate-y-0.5 hover:bg-accent-hover dark:shadow-[0_8px_20px_rgba(255,186,0,0.2)]">Booking ruang <span className="ml-2">→</span></Link>
          </div>
        </header>

        <section className="mt-8 grid gap-4 lg:grid-cols-12 lg:gap-5">
          <article className="relative flex flex-col justify-center overflow-hidden rounded-[28px] bg-[#0C3B2E] p-6 text-white shadow-[0_14px_38px_rgba(12,59,46,0.16)] sm:p-9 lg:col-span-7">
            <ParallaxLayer speed={-0.12} maxOffset={60} className="pointer-events-none absolute -right-16 -top-16">
              <div className="h-64 w-64 rounded-full bg-[#6D9773]/25 blur-2xl" />
            </ParallaxLayer>
            <div className="relative flex min-h-[350px] flex-col justify-center lg:min-h-0">
              <div key={activeSlide} className={slideDirection === "next" ? "animate-wrapped-slide-next" : "animate-wrapped-slide-previous"}>
                <div className="flex items-start justify-between">
                  <p className="text-[10px] font-bold tracking-[.18em] text-[#B0E454]">{current.eyebrow.replace(/Slide 0\d · /, "")}</p>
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
                    className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition duration-200 hover:-translate-y-0.5 hover:border-[#B0E454] hover:bg-[#B0E454] hover:text-[#0C3B2E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B0E454] active:translate-y-0"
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
                    className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#B0E454] bg-[#B0E454] text-[#0C3B2E] shadow-[0_6px_16px_rgba(176,228,84,.28)] transition duration-200 hover:-translate-y-0.5 hover:border-[#FFBA00] hover:bg-[#FFBA00] hover:shadow-[0_8px_20px_rgba(255,186,0,.32)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFBA00] active:translate-y-0"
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
                <Link href={current.ctaHref} className="text-sm font-semibold hover:text-[#B0E454]">{current.ctaLabel} ↗</Link>
              </div>
            </div>
          </article>
          <aside className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <div className="rounded-[28px] bg-[#FFBA00] p-6 text-[#0C3B2E] shadow-[0_12px_30px_rgba(255,186,0,0.22)] sm:p-7"><p className="text-[10px] font-bold tracking-[.17em] text-[#0C3B2E]">DENYUT KOLABORASI</p><div className="mt-6 grid grid-cols-2 border-y border-[#0C3B2E]/15 py-4"><div><p className="text-4xl font-semibold tracking-[-.06em]">{format(totalSessions)}</p><p className="mt-1 text-xs text-[#0C3B2E]/80">Total sesi</p></div><div className="border-l border-[#0C3B2E]/15 pl-4"><p className="text-4xl font-semibold tracking-[-.06em]">{format(totalHours)}j</p><p className="mt-1 text-xs text-[#0C3B2E]/80">Kolaborasi</p></div></div><p className="mt-3 text-sm leading-relaxed text-[#0C3B2E]">Waktu yang dialokasikan untuk fokus, diskusi, dan membuat sesuatu bergerak.</p></div>
            <div className="flex flex-col justify-between rounded-[28px] bg-surface-muted p-6 shadow-[0_8px_28px_rgba(12,59,46,0.06)] sm:p-7"><div><p className="text-[10px] font-bold tracking-[.17em] text-[#FFBA00] dark:text-[#FFBA00]">RUANG TERFAVORIT</p><h3 className="mt-3 text-2xl font-semibold leading-tight tracking-[-.04em]">{topRoom?.name ?? "Menunggu sesi pertama"}</h3><p className="mt-2 text-sm text-muted">{topRoom ? `${topRoom.workspaceName} · ${topRoom.capacity} orang` : "Ruangan favorit akan tampil di sini."}</p></div>{topRoom && <Link href={`/workspace/${topRoom.workspaceSlug}?room=${topRoom.id}`} className="mt-5 text-sm font-semibold text-accent hover:underline">Lihat detail ruang →</Link>}</div>
          </aside>
        </section>

        <section className="mt-5 rounded-[28px] bg-surface p-5 shadow-[0_10px_32px_rgba(12,59,46,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] sm:p-8"><div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-bold tracking-[.17em] text-[#6D9773] dark:text-[#FFBA00]">PERINGKAT AKTIVITAS MITRA</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Ruang yang paling banyak menghidupkan hari</h2></div><p className="font-mono text-xs text-muted">TOTAL {format(totalSessions)} SESI</p></div><div className="mt-2 divide-y divide-line">{workspaces.map((ws,index)=>{const pct=Math.round(ws.sessions/maxWsSessions*100);return <Link key={ws.id} href={`/workspace/${ws.slug}`} className="group grid grid-cols-[38px_minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[56px_minmax(0,1fr)_120px] sm:gap-5 sm:py-5"><span className={`font-mono text-sm ${index===0?"text-[#FFBA00] dark:text-[#FFBA00]":"text-muted"}`}>0{index+1}.</span><span className="min-w-0"><span className="block truncate text-base font-semibold tracking-[-.02em] group-hover:text-accent sm:text-lg">{ws.name}</span><span className="mt-1 block text-xs text-muted">{ws.city} · {ws.faculty}</span><span className="mt-3 block h-1.5 max-w-[460px] overflow-hidden rounded-full bg-surface-muted"><span className={`block h-full rounded-full ${index===0?"bg-[#FFBA00]":"bg-[#6D9773]"}`} style={{width:`${ws.sessions?Math.max(5,pct):0}%`}} /></span></span><span className="text-right font-mono text-sm font-semibold">{format(ws.sessions)}<span className="mt-1 block text-[11px] font-normal text-muted">sesi ↗</span></span></Link>})}</div></section>

        <section className="mt-5 grid gap-5 lg:grid-cols-12"><article className="rounded-[28px] bg-surface p-5 shadow-[0_10px_32px_rgba(12,59,46,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] sm:p-8 lg:col-span-7"><p className="text-[10px] font-bold tracking-[.17em] text-[#6D9773] dark:text-[#FFBA00]">TIPE RUANGAN TERFAVORIT</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Ruang yang paling sering dikunci</h2><div className="mt-6 space-y-4">{rooms.slice(0,5).map((room,index)=>{const pct=Math.round(room.sessions/maxRoomSessions*100);return <Link key={room.id} href={`/workspace/${room.workspaceSlug}?room=${room.id}`} className="group grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3"><span className="font-mono text-xs text-muted">0{index+1}.</span><span className="min-w-0"><span className="block truncate text-sm font-semibold group-hover:text-accent">{room.name}</span><span className="mt-1 block text-xs text-muted">{room.workspaceName} · {room.capacity} orang · Rp {format(room.pricePerHour)}/jam</span><span className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-muted"><span className="block h-full rounded-full bg-[#6D9773] dark:bg-[#FFBA00]" style={{width:`${room.sessions?Math.max(5,pct):0}%`}} /></span></span><span className="font-mono text-xs font-semibold text-[#FFBA00] dark:text-[#FFBA00]">{format(room.sessions)}×</span></Link>})}</div></article><article className="rounded-[28px] bg-[#0C3B2E] p-5 text-white shadow-[0_14px_38px_rgba(12,59,46,0.16)] sm:p-8 lg:col-span-5"><p className="text-[10px] font-bold tracking-[.17em] text-[#FFBA00]">FASILITAS & MENU FAVORIT</p><h2 className="mt-2 text-2xl font-semibold tracking-[-.04em]">Pelengkap sesi yang paling dicari</h2><div className="mt-6 space-y-2.5">{facilities.slice(0,4).map((fac,index)=><div key={`${fac.name}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[.08] p-3.5"><div className="min-w-0"><p className="truncate text-sm font-semibold">{fac.name}</p><p className="mt-1 truncate text-xs text-white/65">{fac.workspaceName} · Rp {format(fac.price)}</p></div><span className="rounded-full bg-[#FFBA00] px-2.5 py-1 font-mono text-xs font-bold text-[#0C3B2E]">{format(fac.count)}×</span></div>)}</div><Link href="/#katalog" className="mt-7 inline-flex text-sm font-semibold text-[#FFBA00] hover:text-white">Cari ruang dan fasilitas →</Link></article></section>
        <p className="mt-8 text-center text-xs text-muted">Data finansial dan detail pribadi pemesan tidak ditampilkan pada mode publik.</p>
      </div>
    </main>
  );
}
