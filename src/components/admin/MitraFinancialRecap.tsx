"use client";

import React, { useState } from "react";
import { buildStraightLinePath, type SvgPoint } from "@/components/analytics/lineChartUtils";

export interface BookingRecapItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  roomId: string;
  roomName: string;
  customerName: string;
  customerEmail: string;
  totalPrice: number;
  platformFee: number;
  vendorNet: number;
  paymentStatus: string;
  status: string;
  cancelReason?: string | null;
  invoiceNumber?: string | null;
  facilityNames: string[];
}

export interface RoomRevenueSummary {
  roomId: string;
  roomName: string;
  sessions: number;
  hours: number;
  grossRevenue: number;
  vendorNet: number;
}

interface MitraFinancialRecapProps {
  workspaceName: string;
  grossRevenue: number;
  platformFeeCut: number;
  netRevenue: number;
  subscriptionFee: number;
  subscriptionStatus: string;
  roomBreakdown: RoomRevenueSummary[];
  bookingRecap: BookingRecapItem[];
  onCancelBooking?: (booking: BookingRecapItem) => void;
}

export function MitraFinancialRecap({
  workspaceName,
  grossRevenue,
  platformFeeCut,
  netRevenue,
  subscriptionFee,
  subscriptionStatus,
  roomBreakdown,
  bookingRecap,
  onCancelBooking,
}: MitraFinancialRecapProps) {
  const [selectedRoomIdx, setSelectedRoomIdx] = useState<number | null>(null);
  const [hoveredRoomIdx, setHoveredRoomIdx] = useState<number | null>(null);
  const activeRoomIdx = hoveredRoomIdx ?? selectedRoomIdx;

  const maxRoomRevenue = Math.max(10000, ...roomBreakdown.map((r) => r.grossRevenue));
  const chartW = Math.max(540, roomBreakdown.length * 140);
  const chartH = 240;
  const padL = 80;
  const padR = 32;
  const padT = 32;
  const padB = 54;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const linePts: SvgPoint[] = roomBreakdown.map((rm, idx) => ({
    x:
      roomBreakdown.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (roomBreakdown.length - 1)) * plotW,
    y: padT + plotH - (rm.grossRevenue / maxRoomRevenue) * plotH,
  }));

  return (
    <div className="space-y-6">
      {/* Kartu Ringkasan Keuangan Mitra */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-panel bg-surface border border-line">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider block">
            Omzet Kotor Sewa
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-foreground">
            Rp {grossRevenue.toLocaleString("id-ID")}
          </div>
          <p className="text-xs text-muted mt-1">Total sewa ruang & fasilitas</p>
        </div>

        <div className="p-5 rounded-panel bg-surface border border-line">
          <span className="text-xs font-semibold text-status-expired uppercase tracking-wider block">
            Komisi Platform (10%)
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-status-expired">
            -Rp {platformFeeCut.toLocaleString("id-ID")}
          </div>
          <p className="text-xs text-muted mt-1">Potongan otomatis tiap transaksi</p>
        </div>

        <div className="p-5 rounded-panel bg-surface border border-status-done/40">
          <span className="text-xs font-semibold text-status-done uppercase tracking-wider block">
            Hak Bersih Mitra (90%)
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-status-done">
            Rp {netRevenue.toLocaleString("id-ID")}
          </div>
          <p className="text-xs text-muted mt-1">Pendapatan bersih pengelola</p>
        </div>

        <div className="p-5 rounded-panel bg-surface border border-line">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Langganan SaaS
            </span>
            <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-status-done/10 text-status-done border border-status-done/25">
              {subscriptionStatus}
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-foreground">
            Rp {subscriptionFee.toLocaleString("id-ID")}
            <span className="text-xs font-normal text-muted">/bln</span>
          </div>
          <p className="text-xs text-muted mt-1">Biaya lisensi sistem bulanan</p>
        </div>
      </div>

      {/* Grafik Garis Pendapatan & Okupansi per Ruangan di Workspace Ini */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Grafik Garis Performa Ruangan - {workspaceName}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Perbandingan omzet kotor dan total jam pemakaian tiap ruangan Anda.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-accent">
            {roomBreakdown.length} Ruangan Aktif
          </span>
        </div>

        {roomBreakdown.length === 0 ? (
          <p className="text-xs text-muted py-4">Belum ada ruangan terdaftar pada workspace ini.</p>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto no-scrollbar rounded-control border border-line bg-background/60 p-3">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[460px] h-[220px]"
                role="img"
                aria-label={`Grafik garis performa ruangan ${workspaceName}`}
              >
                <text
                  x={16}
                  y={padT + plotH / 2}
                  transform={`rotate(-90 16 ${padT + plotH / 2})`}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="2"
                  fill="#6B7280"
                >
                  OMZET
                </text>
                <line
                  x1={padL}
                  y1={padT}
                  x2={padL}
                  y2={padT + plotH}
                  stroke="currentColor"
                  strokeOpacity={0.55}
                  strokeWidth="1.5"
                />
                <line
                  x1={padL}
                  y1={padT + plotH}
                  x2={chartW - padR}
                  y2={padT + plotH}
                  stroke="currentColor"
                  strokeOpacity={0.55}
                  strokeWidth="1.5"
                />
                {[0, 0.5, 1].map((t) => {
                  const y = padT + plotH - t * plotH;
                  return (
                    <g key={t}>
                      {t > 0 && (
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="#6B7280"
                          strokeOpacity={0.14}
                          strokeDasharray="3 4"
                        />
                      )}
                      <line
                        x1={padL - 4}
                        y1={y}
                        x2={padL + 4}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity={0.6}
                        strokeWidth="1.4"
                      />
                      <text
                        x={padL - 10}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#6B7280"
                        fontFamily="ui-monospace, monospace"
                      >
                        {t === 0
                          ? "0"
                          : `Rp ${Math.round((maxRoomRevenue * t) / 1000).toLocaleString("id-ID")}rb`}
                      </text>
                    </g>
                  );
                })}
                {linePts.length > 0 && (
                  <path
                    d={buildStraightLinePath(linePts)}
                    fill="none"
                    stroke="#FFBA00"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                )}
                {roomBreakdown.map((rm, idx) => {
                  const pt = linePts[idx];
                  const isActive = activeRoomIdx === idx;
                  return (
                    <g
                      key={rm.roomId}
                      onMouseEnter={() => setHoveredRoomIdx(idx)}
                      onMouseLeave={() => setHoveredRoomIdx(null)}
                      onClick={() => setSelectedRoomIdx((prev) => (prev === idx ? null : idx))}
                      className="cursor-pointer"
                    >
                      <line
                        x1={pt.x}
                        y1={padT + plotH - 3.5}
                        x2={pt.x}
                        y2={padT + plotH + 4}
                        stroke="currentColor"
                        strokeOpacity={0.55}
                        strokeWidth="1.2"
                      />
                      <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6.5 : 4.8}
                        fill="var(--surface, #FFFFFF)"
                        className="fill-surface"
                        stroke="#FFBA00"
                        strokeWidth={isActive ? 3 : 2.2}
                      />
                      {isActive && <circle cx={pt.x} cy={pt.y} r={2.5} fill="#FFBA00" />}
                      <text
                        x={pt.x}
                        y={Math.max(14, pt.y - 11)}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill="#B45309"
                        fontFamily="ui-monospace, monospace"
                      >
                        {rm.sessions}x · Rp {Math.round(rm.grossRevenue / 1000)}rb
                      </text>
                      <text
                        x={pt.x}
                        y={padT + plotH + 17}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#6B7280"
                      >
                        {rm.roomName.length > 20 ? `${rm.roomName.slice(0, 19)}…` : rm.roomName}
                      </text>
                    </g>
                  );
                })}
                <g transform={`translate(${padL + plotW / 2 - 46}, ${chartH - 10})`}>
                  <line x1={0} y1={-4} x2={34} y2={-4} stroke="#6B7280" strokeWidth="1.2" />
                  <polyline points="29,-7 35,-4 29,-1" fill="none" stroke="#6B7280" strokeWidth="1.2" />
                  <text x={42} y={0} fontSize="10" fontWeight="600" fill="#6B7280">
                    Ruangan
                  </text>
                </g>
              </svg>
            </div>
            {activeRoomIdx !== null && roomBreakdown[activeRoomIdx] && (
              <div className="rounded-control border border-[#FFBA00]/45 bg-surface px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-foreground">
                    {roomBreakdown[activeRoomIdx].roomName}
                  </span>{" "}
                  <span className="text-muted font-mono">
                    · {roomBreakdown[activeRoomIdx].sessions} sesi ·{" "}
                    {Math.round(roomBreakdown[activeRoomIdx].hours * 100) / 100} jam · Omzet Rp{" "}
                    {roomBreakdown[activeRoomIdx].grossRevenue.toLocaleString("id-ID")} (Bersih Rp{" "}
                    {roomBreakdown[activeRoomIdx].vendorNet.toLocaleString("id-ID")})
                  </span>
                </div>
                {selectedRoomIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedRoomIdx(null)}
                    className="text-[11px] font-semibold text-muted hover:text-foreground cursor-pointer"
                  >
                    Tutup
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {roomBreakdown.map((rm) => (
                <div
                  key={rm.roomId}
                  className="rounded-control border border-line bg-background p-3 text-xs space-y-1"
                >
                  <div className="font-bold text-foreground truncate">{rm.roomName}</div>
                  <div className="font-mono font-bold text-accent">
                    Rp {rm.grossRevenue.toLocaleString("id-ID")}
                  </div>
                  <div className="text-[11px] text-muted tabular-nums">
                    {rm.sessions} sesi ·{" "}
                    {(Math.round(rm.hours * 100) / 100).toLocaleString("id-ID", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    jam · Bersih Rp {rm.vendorNet.toLocaleString("id-ID")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tabel Rekap & Riwayat Transaksi Khusus Mitra Ini */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Rekap & Riwayat Peminjaman {workspaceName}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Data transaksi terisolasi khusus untuk pengelola workspace ini.
            </p>
          </div>
          <span className="text-xs font-semibold text-status-expired px-3 py-1 rounded-control bg-status-expired/15 border border-status-expired/30 tabular-nums">
            {bookingRecap.length} Transaksi Tercatat
          </span>
        </div>

        {bookingRecap.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            Belum ada data peminjaman di workspace ini.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line text-muted font-semibold">
                  <th className="py-2.5 px-3">No. Invoice</th>
                  <th className="py-2.5 px-3">Kegiatan & Penyewa</th>
                  <th className="py-2.5 px-3">Ruangan</th>
                  <th className="py-2.5 px-3">Waktu Sewa</th>
                  <th className="py-2.5 px-3">Fasilitas Tambahan</th>
                  <th className="py-2.5 px-3 text-right">Omzet Kotor</th>
                  <th className="py-2.5 px-3 text-right">Hak Bersih (90%)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {bookingRecap.map((item) => {
                  const isCancelled = item.status === "DIBATALKAN";
                  return (
                    <tr key={item.id} className="hover:bg-surface-muted/50 transition-colors">
                      <td className="align-top py-3 px-3 font-mono font-semibold text-status-expired whitespace-nowrap">
                        {item.invoiceNumber || "INV-CAMPUS"}
                      </td>
                      <td className="align-top py-3 px-3">
                        <span className="font-semibold text-foreground block">{item.title}</span>
                        <span className="text-xs text-muted">{item.customerName}</span>
                        {isCancelled && item.cancelReason && (
                          <span className="block text-[11px] text-status-cancelled mt-0.5">
                            Alasan: {item.cancelReason}
                          </span>
                        )}
                      </td>
                      <td className="align-top py-3 px-3 font-medium text-foreground whitespace-nowrap">
                        {item.roomName}
                      </td>
                      <td className="align-top py-3 px-3 text-muted font-mono tabular-nums whitespace-nowrap">
                        <span>{item.date}</span>
                        <br />
                        <span className="font-semibold text-foreground">
                          {item.startTime} – {item.endTime}
                        </span>
                      </td>
                      <td className="align-top py-3 px-3">
                        {item.facilityNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.facilityNames.map((fName, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-control bg-transparent border border-line text-xs text-foreground"
                              >
                                {fName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted">Tanpa Add-on</span>
                        )}
                      </td>
                      <td className="align-top py-3 px-3 text-right font-mono font-semibold text-foreground tabular-nums whitespace-nowrap">
                        Rp {item.totalPrice.toLocaleString("id-ID")}
                      </td>
                      <td className="align-top py-3 px-3 text-right font-mono font-bold text-status-done tabular-nums whitespace-nowrap">
                        {isCancelled ? "-" : `Rp ${item.vendorNet.toLocaleString("id-ID")}`}
                      </td>
                      <td className="align-top py-3 px-3 text-center whitespace-nowrap">
                        {isCancelled ? (
                          <span className="px-2 py-0.5 rounded-control bg-status-cancelled/10 text-status-cancelled font-semibold border border-status-cancelled/25">
                            DIBATALKAN
                          </span>
                        ) : (
                          <span className="font-semibold text-status-done">
                                                      {item.paymentStatus}
                                                    </span>
                        )}
                      </td>
                      <td className="align-top py-3 px-3 text-right whitespace-nowrap">
                        {!isCancelled && item.status === "DIJADWALKAN" && onCancelBooking ? (
                          <button
                            type="button"
                            onClick={() => onCancelBooking(item)}
                            className="px-2.5 py-1 rounded-control border border-red-500 bg-red-600 text-white hover:bg-red-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Batalkan
                          </button>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
