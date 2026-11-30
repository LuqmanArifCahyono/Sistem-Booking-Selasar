"use client";

import React from "react";

interface BookingRecapItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  roomName: string;
  customerName: string;
  customerEmail: string;
  totalPrice: number;
  platformFee: number;
  vendorNet: number;
  paymentStatus: string;
  invoiceNumber?: string | null;
  facilityNames: string[];
}

interface MitraFinancialRecapProps {
  workspaceName: string;
  grossRevenue: number;
  platformFeeCut: number;
  netRevenue: number;
  subscriptionFee: number;
  subscriptionStatus: string;
  bookingRecap: BookingRecapItem[];
}

export function MitraFinancialRecap({
  workspaceName,
  grossRevenue,
  platformFeeCut,
  netRevenue,
  subscriptionFee,
  subscriptionStatus,
  bookingRecap,
}: MitraFinancialRecapProps) {
  return (
    <div className="space-y-6 my-6">
      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Omzet Kotor */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Omzet Kotor Sewa
            </span>
            <span className="text-base">💰</span>
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            Rp {grossRevenue.toLocaleString("id-ID")}
          </div>
          <p className="text-[11px] text-muted mt-1">Total biaya sewa ruang & fasilitas</p>
        </div>

        {/* Potongan Komisi 10% */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-500 uppercase tracking-wider">
              Komisi Platform (10%)
            </span>
            <span className="text-base">✂️</span>
          </div>
          <div className="mt-2 text-2xl font-black text-amber-500">
            -Rp {platformFeeCut.toLocaleString("id-ID")}
          </div>
          <p className="text-[11px] text-muted mt-1">Dipotong otomatis untuk platform</p>
        </div>

        {/* Pendapatan Bersih Mitra 90% */}
        <div className="p-5 rounded-2xl bg-surface border border-emerald-500/30 bg-emerald-500/5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Hak Bersih Mitra (90%)
            </span>
            <span className="text-base">🏆</span>
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            Rp {netRevenue.toLocaleString("id-ID")}
          </div>
          <p className="text-[11px] text-emerald-600/70 dark:text-emerald-400/70 mt-1">
            Dana siap dicairkan / ditransfer
          </p>
        </div>

        {/* Biaya Langganan SaaS Bulanan */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider">
              Langganan SaaS
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-500">
              {subscriptionStatus}
            </span>
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            Rp {subscriptionFee.toLocaleString("id-ID")}
            <span className="text-xs font-normal text-muted">/bln</span>
          </div>
          <p className="text-[11px] text-muted mt-1">Biaya lisensi portal & multi-tenant</p>
        </div>
      </div>

      {/* Rekapitulasi Riwayat Peminjaman Khusus Mitra Ini */}
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Rekap & Riwayat Transaksi {workspaceName}
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Hanya menampilkan data sewa di bawah wewenang workspace Anda.
            </p>
          </div>
          <span className="text-xs font-bold text-accent px-3 py-1 rounded-lg bg-accent/10 border border-accent/20">
            Total {bookingRecap.length} Transaksi Tercatat
          </span>
        </div>

        {bookingRecap.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            Belum ada data peminjaman di workspace ini.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line text-muted font-bold">
                  <th className="py-2.5 px-3">No. Invoice</th>
                  <th className="py-2.5 px-3">Kegiatan & Penyewa</th>
                  <th className="py-2.5 px-3">Ruangan</th>
                  <th className="py-2.5 px-3">Waktu Sewa</th>
                  <th className="py-2.5 px-3">Fasilitas Tambahan</th>
                  <th className="py-2.5 px-3 text-right">Biaya Kotor</th>
                  <th className="py-2.5 px-3 text-right">Hak Bersih (90%)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {bookingRecap.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-accent">
                      {item.invoiceNumber || "INV-CAMPUS"}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-foreground block">{item.title}</span>
                      <span className="text-[11px] text-muted">{item.customerName}</span>
                    </td>
                    <td className="py-3 px-3 font-medium text-foreground">
                      {item.roomName}
                    </td>
                    <td className="py-3 px-3 text-muted">
                      {item.date} <br />
                      <span className="font-medium text-foreground">{item.startTime} – {item.endTime}</span>
                    </td>
                    <td className="py-3 px-3">
                      {item.facilityNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {item.facilityNames.map((fn, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded bg-surface-muted text-[10px] text-muted border border-line"
                            >
                              {fn}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted/60">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-foreground">
                      Rp {item.totalPrice.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      Rp {item.vendorNet.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        LUNAS
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
