"use client";

import React, { useState } from "react";
import { buildStraightLinePath, type SvgPoint } from "@/components/analytics/lineChartUtils";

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

interface RegionFinancialRow {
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

interface SuperAdminWrappedFinancialsProps {
  totalPlatformCommission: number;
  totalMonthlySubscription: number;
  totalGrossTurnover: number;
  totalProductiveHours: number;
  mostPopularWorkspace: string;
  mostPopularRoom: string;
  workspacesBreakdown: WorkspaceFinancialRow[];
  regionsBreakdown: RegionFinancialRow[];
}

const EXPANSION_CITIES = [
  "Surabaya",
  "Sidoarjo",
  "Mojokerto",
  "Malang",
  "Gresik",
  "Pasuruan",
  "Lamongan",
];

export function SuperAdminWrappedFinancials({
  totalPlatformCommission,
  totalMonthlySubscription,
  totalGrossTurnover,
  totalProductiveHours,
  mostPopularWorkspace,
  mostPopularRoom,
  workspacesBreakdown,
  regionsBreakdown,
}: SuperAdminWrappedFinancialsProps) {
  const [selectedRegionIdx, setSelectedRegionIdx] = useState<number | null>(null);
  const [hoveredRegionIdx, setHoveredRegionIdx] = useState<number | null>(null);
  const activeRegionIdx = hoveredRegionIdx ?? selectedRegionIdx;

  const totalPlatformEarnings = totalPlatformCommission + totalMonthlySubscription;
  const maxRegionHours = Math.max(1, ...regionsBreakdown.map((r) => r.productiveHours));
  const maxRegionSessions = Math.max(1, ...regionsBreakdown.map((r) => r.bookingCount));
  const activeCitySet = new Set(regionsBreakdown.map((r) => r.city.toLowerCase()));
  const expansionTargets = EXPANSION_CITIES.filter((c) => !activeCitySet.has(c.toLowerCase()));

  const regW = Math.max(540, regionsBreakdown.length * 160);
  const regH = 232;
  const rPadL = 70;
  const rPadR = 40;
  const rPadT = 30;
  const rPadB = 50;
  const rPlotW = regW - rPadL - rPadR;
  const rPlotH = regH - rPadT - rPadB;
  const regPtsHours: SvgPoint[] = regionsBreakdown.map((r, i) => ({
    x: regionsBreakdown.length <= 1 ? rPadL + rPlotW / 2 : rPadL + (i / (regionsBreakdown.length - 1)) * rPlotW,
    y: rPadT + rPlotH - (r.productiveHours / maxRegionHours) * rPlotH,
  }));
  const regPtsSessions: SvgPoint[] = regionsBreakdown.map((r, i) => ({
    x: regionsBreakdown.length <= 1 ? rPadL + rPlotW / 2 : rPadL + (i / (regionsBreakdown.length - 1)) * rPlotW,
    y: rPadT + rPlotH - (r.bookingCount / maxRegionSessions) * rPlotH,
  }));

  return (
    <div className="space-y-8 my-8">
      {/* 1. FINANCIAL REPORT: 10% COMMISSION & 250K SUBSCRIPTIONS */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">
          Rekap Pendapatan Platform (Komisi 10% & SaaS Langganan)
        </h2>
        <p className="text-xs text-muted mt-1">
          Kalkulasi otomatis dari model bisnis marketplace: bagi hasil sewa 10% dan biaya lisensi bulanan flat Rp 250.000 per mitra.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {/* Total Pendapatan Super Admin */}
          <div className="p-5 rounded-2xl bg-accent-lime-soft border border-accent-lime/40 shadow-xs">
            <span className="text-xs font-bold text-accent-lime-ink uppercase tracking-wider block">
              Total Pemasukan Anda
            </span>
            <div className="mt-2 text-2xl font-black text-accent">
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
            <div className="mt-2 text-2xl font-black text-accent">
              Rp {totalMonthlySubscription.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">
              {workspacesBreakdown.length} mitra aktif · akumulasi biaya lisensi
            </p>
          </div>

          {/* Total Perputaran Uang Ekosistem */}
          <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
              Total Omzet Ekosistem
            </span>
            <div className="mt-2 text-2xl font-black text-foreground">
              Rp {totalGrossTurnover.toLocaleString("id-ID")}
            </div>
            <p className="text-[11px] text-muted mt-1">90% disalurkan kembali ke mitra</p>
          </div>
        </div>
      </div>

      {/* 2. SPOTIFY WRAPPED 2026 ANALYTICS HUB */}
      <div className="p-6 sm:p-8 rounded-panel bg-[#0D0D0D] border border-white/10 text-white space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-control bg-accent-lime border border-accent-lime/50 text-accent-lime-ink text-xs font-semibold uppercase tracking-wider mb-2">
              VeteranSpace Wrapped 2026
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Analitik Penggunaan Workspace & Ruangan
            </h3>
            <p className="text-xs text-white/60 mt-1">
              Ringkasan tren penyewaan lintas {workspacesBreakdown.length} mitra workspace di{" "}
              {regionsBreakdown.length} wilayah.
            </p>
          </div>

          <span className="px-3 py-1.5 rounded-control bg-white/5 border border-white/15 text-xs font-mono text-accent-lime">
            Data Real-Time
          </span>
        </div>

        {/* 4 Cards Wrapped Layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-panel bg-white/[0.04] border border-white/10 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-lime block">
              #1 Top Workspace
            </span>
            <div className="text-lg font-bold text-white">{mostPopularWorkspace}</div>
            <p className="text-xs text-white/55">
              Paling sering dipesan penyewa dengan total sesi tertinggi.
            </p>
          </div>

          <div className="p-5 rounded-panel bg-white/[0.04] border border-white/10 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-lime block">
              Ruangan Terfavorit
            </span>
            <div className="text-lg font-bold text-white">{mostPopularRoom}</div>
            <p className="text-xs text-white/55">
              Tingkat okupansi tertinggi dibanding ruangan lainnya.
            </p>
          </div>

          <div className="p-5 rounded-panel bg-white/[0.04] border border-white/10 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-lime block">
              Jam Produktif
            </span>
            <div className="text-2xl font-bold font-mono tabular-nums text-white">
              {totalProductiveHours.toLocaleString("id-ID")}{" "}
              <span className="text-sm font-normal text-white/55">Jam</span>
            </div>
            <p className="text-xs text-white/55">
              Total jam sewa ruang kerja, diskusi, dan studio.
            </p>
          </div>

          <div className="p-5 rounded-panel bg-white/[0.04] border border-white/10 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-lime block">
              Waktu Tersibuk
            </span>
            <div className="text-xl font-bold font-mono tabular-nums text-white">13:00 – 17:00</div>
            <p className="text-xs text-white/55">
              Slot siang hingga sore paling banyak dipilih penyewa.
            </p>
          </div>
        </div>
      </div>

      {/* 2B. ANALITIK PENGGUNAAN WORKSPACE BERDASARKAN WILAYAH */}
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
              Analitik Regional
            </span>
            <h3 className="text-base sm:text-lg font-bold text-foreground mt-0.5">
              Penggunaan Workspace Berdasarkan Wilayah ({regionsBreakdown.length} Kota Aktif)
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Perbandingan okupansi sesi, jam produktif, jumlah ruang, serta kontribusi omzet di setiap kota.
            </p>
          </div>
          {expansionTargets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted mr-1">Target ekspansi:</span>
              {expansionTargets.map((cityName) => (
                <span
                  key={cityName}
                  className="rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-muted"
                >
                  {cityName} (0 mitra)
                </span>
              ))}
            </div>
          )}
        </div>

        {regionsBreakdown.length > 0 && (
          <div className="rounded-xl border border-line bg-background p-3.5 overflow-x-auto no-scrollbar space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span className="font-semibold text-foreground">
                Grafik Garis Tren Wilayah Aktif
              </span>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="w-3.5 h-0.5 bg-[#FFBA00] inline-block" /> Jam Produktif
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <span className="w-3.5 h-0.5 bg-[#10B981] inline-block" /> Total Sesi
                </span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${regW} ${regH}`}
              className="w-full min-w-[440px] h-[215px]"
              role="img"
              aria-label="Grafik garis penggunaan workspace per wilayah"
            >
              <text
                x={16}
                y={rPadT + rPlotH / 2}
                transform={`rotate(-90 16 ${rPadT + rPlotH / 2})`}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                letterSpacing="1.8"
                fill="#6B7280"
              >
                JAM &amp; SESI
              </text>
              <line
                x1={rPadL}
                y1={rPadT}
                x2={rPadL}
                y2={rPadT + rPlotH}
                stroke="currentColor"
                strokeOpacity={0.55}
                strokeWidth="1.5"
              />
              <line
                x1={rPadL}
                y1={rPadT + rPlotH}
                x2={regW - rPadR}
                y2={rPadT + rPlotH}
                stroke="currentColor"
                strokeOpacity={0.55}
                strokeWidth="1.5"
              />
              {[0, 0.5, 1].map((t) => {
                const y = rPadT + rPlotH - t * rPlotH;
                return (
                  <g key={t}>
                    {t > 0 && (
                      <line
                        x1={rPadL}
                        y1={y}
                        x2={regW - rPadR}
                        y2={y}
                        stroke="#6B7280"
                        strokeOpacity={0.14}
                        strokeDasharray="3 4"
                      />
                    )}
                    <line
                      x1={rPadL - 4}
                      y1={y}
                      x2={rPadL + 4}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.6}
                      strokeWidth="1.4"
                    />
                    <text x={rPadL - 10} y={y + 4} textAnchor="end" fontSize="10" fill="#6B7280">
                      {Math.round(maxRegionHours * t)} j
                    </text>
                  </g>
                );
              })}
              <path
                d={buildStraightLinePath(regPtsHours)}
                fill="none"
                stroke="#FFBA00"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d={buildStraightLinePath(regPtsSessions)}
                fill="none"
                stroke="#10B981"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {regionsBreakdown.map((r, i) => {
                const isActive = activeRegionIdx === i;
                return (
                  <g
                    key={r.city}
                    onMouseEnter={() => setHoveredRegionIdx(i)}
                    onMouseLeave={() => setHoveredRegionIdx(null)}
                    onClick={() => setSelectedRegionIdx((prev) => (prev === i ? null : i))}
                    className="cursor-pointer"
                  >
                    <line
                      x1={regPtsHours[i].x}
                      y1={rPadT + rPlotH - 3.5}
                      x2={regPtsHours[i].x}
                      y2={rPadT + rPlotH + 4}
                      stroke="currentColor"
                      strokeOpacity={0.55}
                      strokeWidth="1.2"
                    />
                    <circle cx={regPtsHours[i].x} cy={regPtsHours[i].y} r={11} fill="transparent" />
                    <circle cx={regPtsSessions[i].x} cy={regPtsSessions[i].y} r={10} fill="transparent" />
                    <circle
                      cx={regPtsSessions[i].x}
                      cy={regPtsSessions[i].y}
                      r={isActive ? 5.5 : 4.2}
                      fill="var(--surface, #FFFFFF)"
                      className="fill-surface"
                      stroke="#10B981"
                      strokeWidth={isActive ? 2.6 : 1.8}
                    />
                    <circle
                      cx={regPtsHours[i].x}
                      cy={regPtsHours[i].y}
                      r={isActive ? 6.5 : 4.8}
                      fill="var(--surface, #FFFFFF)"
                      className="fill-surface"
                      stroke="#FFBA00"
                      strokeWidth={isActive ? 3 : 2.2}
                    />
                    {isActive && <circle cx={regPtsHours[i].x} cy={regPtsHours[i].y} r={2.5} fill="#FFBA00" />}
                    <text
                      x={regPtsHours[i].x}
                      y={Math.max(14, regPtsHours[i].y - 11)}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#B45309"
                    >
                      {r.productiveHours}j · {r.bookingCount} sesi
                    </text>
                    <text
                      x={regPtsHours[i].x}
                      y={rPadT + rPlotH + 17}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill="#6B7280"
                    >
                      {r.city}
                    </text>
                  </g>
                );
              })}
              <g transform={`translate(${rPadL + rPlotW / 2 - 44}, ${regH - 9})`}>
                <line x1={0} y1={-4} x2={34} y2={-4} stroke="#6B7280" strokeWidth="1.2" />
                <polyline points="29,-7 35,-4 29,-1" fill="none" stroke="#6B7280" strokeWidth="1.2" />
                <text x={42} y={0} fontSize="10" fontWeight="600" fill="#6B7280">
                  Wilayah
                </text>
              </g>
            </svg>
            {activeRegionIdx !== null && regionsBreakdown[activeRegionIdx] && (
              <div className="rounded-lg border border-[#FFBA00]/45 bg-surface px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-foreground">
                    {regionsBreakdown[activeRegionIdx].city}
                  </strong>{" "}
                  · Unggulan:{" "}
                  <strong className="text-foreground">
                    {regionsBreakdown[activeRegionIdx].topWorkspaceName}
                  </strong>{" "}
                  · {regionsBreakdown[activeRegionIdx].bookingCount} sesi (
                  {regionsBreakdown[activeRegionIdx].productiveHours} jam) · Rp{" "}
                  {regionsBreakdown[activeRegionIdx].grossRevenue.toLocaleString("id-ID")}
                </span>
                {selectedRegionIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedRegionIdx(null)}
                    className="text-[11px] font-semibold text-muted hover:text-foreground cursor-pointer"
                  >
                    Tutup
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {regionsBreakdown.map((reg, idx) => {
            const hoursPercent = Math.round((reg.productiveHours / maxRegionHours) * 100);
            return (
              <div
                key={reg.city}
                className="rounded-2xl border border-line bg-background p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Wilayah #{idx + 1}
                    </span>
                    <h4 className="text-base font-extrabold text-foreground">{reg.city}</h4>
                  </div>
                  <span className="rounded-full bg-[#FFBA00]/15 px-2.5 py-1 text-[11px] font-bold text-[#B45309] dark:text-[#FFBA00] tabular-nums">
                    {reg.bookingSharePercent}% Pangsa
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-surface-muted/70 px-3 py-2">
                    <span className="block text-[10px] text-muted">Mitra &amp; Ruang</span>
                    <span className="font-bold text-foreground">
                      {reg.partnerCount} mitra · {reg.roomCount} ruang
                    </span>
                  </div>
                  <div className="rounded-xl bg-surface-muted/70 px-3 py-2">
                    <span className="block text-[10px] text-muted">Total Pemakaian</span>
                    <span className="font-bold font-mono text-foreground">
                      {reg.bookingCount} sesi ({reg.productiveHours} jam)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>Porsi Jam Produktif</span>
                  <span className="font-mono font-semibold text-foreground">{hoursPercent}%</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
                  <span className="text-muted">
                    Unggulan: <strong className="text-foreground">{reg.topWorkspaceName}</strong>
                  </span>
                  <span className="font-mono font-bold text-accent">
                    Rp {reg.grossRevenue.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. TABEL REKAPITULASI BAGI HASIL TIAP MITRA */}
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Rekapitulasi Finansial {workspacesBreakdown.length} Mitra Workspace
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Rincian komisi 10% platform dan hak bersih 90% per perusahaan mitra.
            </p>
          </div>
          <span className="text-xs font-semibold text-muted">
            {workspacesBreakdown.length} Mitra Terverifikasi Aktif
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
                  <td className="py-3 px-3 text-right font-bold text-accent">
                    +Rp {ws.platformCommission.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-foreground">
                    Rp {ws.vendorNetRevenue.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent-lime-soft text-accent-lime-ink">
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
