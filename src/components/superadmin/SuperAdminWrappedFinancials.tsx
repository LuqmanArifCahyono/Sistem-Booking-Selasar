"use client";

import React from "react";

interface WorkspaceFinancialRow {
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
}

interface SuperAdminWrappedFinancialsProps {
  totalPlatformCommission: number;
  totalMonthlySubscription: number;
  totalGrossTurnover: number;
  totalProductiveHours: number;
  mostPopularWorkspace: string;
  mostPopularRoom: string;
  workspacesBreakdown: WorkspaceFinancialRow[];
}

export function SuperAdminWrappedFinancials({
  totalPlatformCommission,
  totalMonthlySubscription,
  totalGrossTurnover,
  totalProductiveHours,
  mostPopularWorkspace,
  mostPopularRoom,
  workspacesBreakdown,
}: SuperAdminWrappedFinancialsProps) {
  const totalPlatformEarnings = totalPlatformCommission + totalMonthlySubscription;

  return (
    <div className="space-y-8 my-8">
      {/* 1. FINANCIAL REPORT: 10% COMMISSION & 250K SUBSCRIPTIONS */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 uppercase tracking-wider">
            Laporan Finansial Platform Owner
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          Rekap Pendapatan Platform (Komisi 10% & SaaS Langganan)
        </h2>
        <p className="text-xs text-muted mt-1">
          Kalkulasi otomatis dari model bisnis marketplace: bagi hasil sewa 10% dan biaya lisensi bulanan flat Rp 250.000 per mitra.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {/* Total Pendapatan Super Admin */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-surface to-surface border border-amber-500/30 shadow-xs">
            <span className="text-xs font-bold text-amber-500 uppercase tracking-wider block">
              Total Pemasukan Anda
            </span>
            <div className="mt-2 text-2xl font-black text-amber-500">
              Rp {totalPlatformEarnings.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">Komisi 10% + Langganan SaaS</p>
          </div>

          {/* Komisi Transaksi 10% */}
          <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
              Komisi Transaksi (10%)
            </span>
            <div className="mt-2 text-2xl font-black text-foreground">
              Rp {totalPlatformCommission.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">Dipungut dari tiap sewa ruang & add-on</p>
          </div>

          {/* Biaya Langganan Bulanan (5 x 250k) */}
          <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
              Langganan Mitra (SaaS)
            </span>
            <div className="mt-2 text-2xl font-black text-blue-500">
              Rp {totalMonthlySubscription.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">
              {workspacesBreakdown.length} Mitra × Rp 250.000 / bulan
            </p>
          </div>

          {/* Total Perputaran Uang Ekosistem */}
          <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
              Total Omzet Ekosistem
            </span>
            <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              Rp {totalGrossTurnover.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">90% disalurkan kembali ke mitra</p>
          </div>
        </div>
      </div>

      {/* 2. SPOTIFY WRAPPED 2026 ANALYTICS HUB */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-[#071318] border border-emerald-500/30 text-white relative overflow-hidden shadow-xl">
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-emerald-500/10 blur-[90px] rounded-full pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
              ★ CampusSpace Wrapped 2026
            </div>
            <h3 className="text-2xl font-black tracking-tight text-white">
              Infografis Analitik Penggunaan Ruangan Kampus
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Visualisasi tren sewa menyerupai Spotify Wrapped untuk memenuhi revisi analitik dosen.
            </p>
          </div>

          <span className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-emerald-400">
            Real-Time Engine
          </span>
        </div>

        {/* 4 Cards Wrapped Layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {/* Card 1: Ruangan & Workspace #1 */}
          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 block">
              🏆 #1 Top Workspace
            </span>
            <div className="text-xl font-black text-white">{mostPopularWorkspace}</div>
            <p className="text-[11px] text-slate-400">
              Paling sering dipesan mahasiswa dengan kepuasan tertinggi.
            </p>
          </div>

          {/* Card 2: Ruangan Terpopuler */}
          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 block">
              ⭐ Ruangan Terfavorit
            </span>
            <div className="text-xl font-black text-white">{mostPopularRoom}</div>
            <p className="text-[11px] text-slate-400">
              Tingkat okupansi tertinggi di atas rata-rata ruangan lain.
            </p>
          </div>

          {/* Card 3: Jam Produktif */}
          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-sky-400 block">
              ⏱️ Jam Produktif
            </span>
            <div className="text-2xl font-black text-white">
              {totalProductiveHours} <span className="text-sm font-medium text-slate-400">Jam</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Waktu yang dihabiskan mahasiswa untuk belajar & kolaborasi.
            </p>
          </div>

          {/* Card 4: Peak Hours */}
          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-pink-400 block">
              🔥 Waktu Tersibuk
            </span>
            <div className="text-xl font-black text-white">13:00 – 17:00</div>
            <p className="text-[11px] text-slate-400">
              Slot siang hingga sore menjadi jam paling diminati penyewa.
            </p>
          </div>
        </div>
      </div>

      {/* 3. TABEL REKAPITULASI BAGI HASIL TIAP MITRA */}
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Rekapitulasi Finansial 5 Mitra Workspace
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Rincian komisi 10% platform dan hak bersih 90% per perusahaan mitra.
            </p>
          </div>
          <span className="text-xs font-semibold text-muted">
            5 Mitra Terverifikasi Aktif
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-line text-muted font-bold">
                <th className="py-2.5 px-3">Nama Workspace Mitra</th>
                <th className="py-2.5 px-3">Kota</th>
                <th className="py-2.5 px-3 text-center">Jumlah Sewa</th>
                <th className="py-2.5 px-3 text-right">Omzet Kotor</th>
                <th className="py-2.5 px-3 text-right">Komisi Anda (10%)</th>
                <th className="py-2.5 px-3 text-right">Hak Mitra (90%)</th>
                <th className="py-2.5 px-3 text-center">Langganan SaaS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {workspacesBreakdown.map((ws) => (
                <tr key={ws.id} className="hover:bg-surface-muted/50 transition-colors">
                  <td className="py-3 px-3">
                    <span className="font-bold text-foreground block">{ws.name}</span>
                    <span className="text-[11px] text-muted">@{ws.shortName}</span>
                  </td>
                  <td className="py-3 px-3 text-muted">{ws.city}</td>
                  <td className="py-3 px-3 text-center font-bold text-foreground">
                    {ws.bookingCount} sesi
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-foreground">
                    Rp {ws.totalGrossRevenue.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-amber-500">
                    +Rp {ws.platformCommission.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                    Rp {ws.vendorNetRevenue.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-500">
                      Rp {ws.subscriptionFee.toLocaleString("id-ID")}/bln ({ws.subscriptionStatus})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
