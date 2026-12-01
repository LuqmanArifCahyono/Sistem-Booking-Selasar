// [FRONTEND CHANGE START: Modal Detail Jadwal Panel Sub-Admin - Milestone 1]
"use client";

import React, { useState } from "react";
import { AdminTimelineSlot } from "@/types/admin";
import { DAY_NAMES_ID } from "@/constants/admin";

function formatSlotDateWithDay(dateStr: string): string {
  if (!dateStr) return "-";
  let d: Date | null = null;
  if (dateStr.includes("/")) {
    const [day, month, year] = dateStr.split("/").map(Number);
    d = new Date(year, month - 1, day);
  } else if (dateStr.includes("-")) {
    const [year, month, day] = dateStr.split("-").map(Number);
    d = new Date(year, month - 1, day);
  }
  if (!d || isNaN(d.getTime())) return dateStr;
  return `${DAY_NAMES_ID[d.getDay()]}, ${dateStr}`;
}

interface AdminSlotDetailModalProps {
  slot: AdminTimelineSlot | null;
  onClose: () => void;
  userRole?: string;
  onEditBooking?: (slot: AdminTimelineSlot) => void;
  onDeleteBooking?: (slot: AdminTimelineSlot) => void;
  onCancelBooking?: (slot: AdminTimelineSlot) => void;
}

export function AdminSlotDetailModal({
  slot,
  onClose,
  userRole,
  onEditBooking,
  onDeleteBooking,
  onCancelBooking,
}: AdminSlotDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Render-time state reset when slot changes
  const [prevSlotId, setPrevSlotId] = useState(slot?.id);
  if (slot?.id !== prevSlotId) {
    setPrevSlotId(slot?.id);
    setConfirmDelete(false);
  }

  if (!slot) return null;

  const isBentrok = slot.status === "bentrok";
  const isDipesan = slot.status === "dipesan";
  const isTersedia = slot.status === "tersedia";
  const isSuperAdmin = userRole === "SUPER_ADMIN";

  const handleDeleteClick = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDeleteBooking?.(slot);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-slot-title"
        className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl shadow-xl p-5 sm:p-6 transition-all"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-[#1E293B]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 dark:bg-[#93C5FD]/10 border border-[#2563EB]/20 flex items-center justify-center text-[#2563EB] dark:text-[#93C5FD]">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 id="modal-slot-title" className="text-base font-bold text-[#0F172B] dark:text-[#F8FAFC]">
                Detail Jadwal Selasar
              </h3>
              <p className="text-xs text-[#62748E] dark:text-[#94A3B8]">
                Informasi lengkap slot dan peminjam ormawa
              </p>
            </div>
          </div>

          {/* Badge Status */}
          <div>
            {isDipesan && (
              <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                Dipesan
              </span>
            )}
            {isBentrok && (
              <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-red-100 text-red-700 border border-red-300">
                Bentrok
              </span>
            )}
            {isTersedia && (
              <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                Tersedia
              </span>
            )}
          </div>
        </div>

        {/* Isi Rincian Kegiatan */}
        <div className="mt-4 space-y-3.5 text-xs">
          {/* Organisasi & Event */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
              <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider block">
                Organisasi Penyelenggara
              </span>
              <span className="text-xs font-bold text-[#0F172B] dark:text-[#F8FAFC] mt-1 block">
                {slot.organizationName || "Selasar Umum"}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
              <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider block">
                Nama Agenda / Event
              </span>
              <span className="text-xs font-bold text-[#0F172B] dark:text-[#F8FAFC] mt-1 block">
                {slot.eventName}
              </span>
            </div>
          </div>

          {/* Tanggal & Waktu */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
              <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider block">
                Tanggal Terpilih
              </span>
              <span className="text-xs font-semibold text-[#0F172B] dark:text-[#F8FAFC] mt-1 block">
                {formatSlotDateWithDay(slot.date)}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
              <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider block">
                Waktu Pelaksanaan
              </span>
              <span className="text-xs font-bold text-[#2563EB] dark:text-[#93C5FD] mt-1 block">
                {slot.timeSlot}
              </span>
            </div>
          </div>

          {/* Penanggung Jawab & Kontak */}
          <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider">
                Penanggung Jawab (PJ)
              </span>
              <span className="text-[11px] text-[#2563EB] dark:text-[#93C5FD] font-mono">
                {slot.contactPJ || "Kontak tersedia di akun ormawa"}
              </span>
            </div>
            <span className="text-xs font-semibold text-[#0F172B] dark:text-[#F8FAFC] mt-1 block">
              {slot.personInCharge || "Belum ditentukan"}
            </span>
          </div>

          {/* Keperluan Peminjaman */}
          <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B]">
            <span className="text-[10px] font-bold text-[#62748E] dark:text-[#94A3B8] uppercase tracking-wider block mb-1">
              Keperluan Peminjaman
            </span>
            <p className="text-xs text-[#314158] dark:text-[#CBD5E1] leading-relaxed">
              {slot.purpose || "Pemesanan ruang kerja/meeting melalui sistem CampusSpace."}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-foreground">
            <strong>Kontrol Pengelola:</strong> Anda dapat mengubah jadwal atau membatalkan pesanan ini. Jika dibatalkan, pesan alasan akan dikirim otomatis sebagai notifikasi ke akun penyewa.
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 flex-wrap">
          {isDipesan && (isSuperAdmin || userRole === "ADMIN") ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditBooking?.(slot);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer"
              >
                Ubah Jadwal
              </button>

              {onCancelBooking ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCancelBooking(slot);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-400/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                >
                  Batalkan & Kirim Pesan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    confirmDelete
                      ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                      : "border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  }`}
                >
                  {confirmDelete ? "Yakin Hapus Jadwal?" : "Hapus Jadwal"}
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          {/* Tombol Tutup */}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0F172B] dark:bg-[#1E293B] hover:bg-[#334155] text-white transition-all cursor-pointer shadow-xs"
          >
            Tutup Detail
          </button>
        </div>
      </div>
    </div>
  );
}
// [FRONTEND CHANGE END: Modal Detail Jadwal Panel Sub-Admin - Milestone 1]
