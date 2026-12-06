"use client";

import React from "react";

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
  const maxRoomRevenue = Math.max(1, ...roomBreakdown.map((r) => r.grossRevenue));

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
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">
            Komisi Platform (10%)
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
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

      {/* Grafik Pendapatan & Okupansi per Ruangan di Workspace Ini */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Performa Ruangan — {workspaceName}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Perbandingan omzet kotor dan total jam pemakaian tiap ruangan Anda.
            </p>
          </div>
        </div>

        {roomBreakdown.length === 0 ? (
          <p className="text-xs text-muted py-4">Belum ada ruangan terdaftar pada workspace ini.</p>
        ) : (
          <div className="space-y-3.5">
            {roomBreakdown.map((rm) => {
              const pct = Math.round((rm.grossRevenue / maxRoomRevenue) * 100);
              return (
                <div key={rm.roomId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-foreground">{rm.roomName}</span>
                    <div className="font-mono tabular-nums text-muted">
                      <span className="text-foreground font-semibold">
                        Rp {rm.grossRevenue.toLocaleString("id-ID")}
                      </span>
                      <span className="ml-2">
                        ({rm.sessions} sesi ·{" "}
                        {(Math.round(rm.hours * 100) / 100).toLocaleString("id-ID", {
                          maximumFractionDigits: 2,
                        })}{" "}
                        jam)
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-500"
                      style={{ width: `${rm.grossRevenue > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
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
          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 px-3 py-1 rounded-control bg-amber-500/15 border border-amber-500/30 tabular-nums">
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
                      <td className="align-top py-3 px-3 font-mono font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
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
                                className="px-2 py-0.5 rounded-control bg-background border border-line text-xs text-foreground"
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
                            className="px-2.5 py-1 rounded-control border border-status-cancelled/50 bg-status-cancelled/10 text-status-cancelled hover:bg-status-cancelled/20 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Batalkan
                          </button>
                        ) : (
                          <span className="text-muted">—</span>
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
