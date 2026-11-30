"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface RoomOption {
  id: string;
  name: string;
  type: string;
  capacity: number;
  pricePerHour: number;
  imageUrl?: string | null;
}

interface FacilityOption {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
}

interface WorkspaceBookingModalProps {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  rooms: RoomOption[];
  facilities: FacilityOption[];
  initialRoomId?: string;
  initialDate?: string;
  initialStartTime?: string;
  initialEndTime?: string;
  isOpen: boolean;
  onClose: () => void;
  currentUser?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export function WorkspaceBookingModal({
  workspaceId,
  workspaceName,
  rooms,
  facilities,
  initialRoomId,
  initialDate,
  initialStartTime,
  initialEndTime,
  isOpen,
  onClose,
  currentUser,
}: WorkspaceBookingModalProps) {
  const router = useRouter();

  const [selectedRoomId, setSelectedRoomId] = useState(initialRoomId || rooms[0]?.id || "");
  const [date, setDate] = useState(() => {
    if (initialDate) return initialDate;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const dd = String(tomorrow.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  });
  const [startTime, setStartTime] = useState(initialStartTime || "10:00");
  const [endTime, setEndTime] = useState(initialEndTime || "13:00");
  const [title, setTitle] = useState("");
  const [pjName, setPjName] = useState(currentUser?.name || "");
  const [pjContact, setPjContact] = useState("081234567890");
  const [purpose, setPurpose] = useState("");
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("QRIS_SIMULASI");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInvoice, setSuccessInvoice] = useState<any | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialRoomId) setSelectedRoomId(initialRoomId);
    if (initialDate) setDate(initialDate);
    if (initialStartTime) setStartTime(initialStartTime);
    if (initialEndTime) setEndTime(initialEndTime);
    setError(null);
  }, [isOpen, initialRoomId, initialDate, initialStartTime, initialEndTime]);

  if (!isOpen) return null;

  // Selected room details
  const currentRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  // Calculate hours
  const [startHour, startMin] = startTime.split(":").map(Number);
  const [endHour, endMin] = endTime.split(":").map(Number);
  const durationHours = Math.max(0.5, (endHour * 60 + endMin - (startHour * 60 + startMin)) / 60);

  // Financial calculations
  const pricePerHour = currentRoom ? Number(currentRoom.pricePerHour) : 0;
  const basePrice = Math.round(durationHours * pricePerHour);

  const addonPrice = selectedFacilityIds.reduce((sum, fId) => {
    const f = facilities.find((fac) => fac.id === fId);
    return sum + (f ? Number(f.price) : 0);
  }, 0);

  const totalPrice = basePrice + addonPrice;
  const platformFee = Math.round(totalPrice * 0.1); // 10% platform commission
  const vendorNet = totalPrice - platformFee; // 90% vendor net

  function toggleFacility(fId: string) {
    setSelectedFacilityIds((prev) =>
      prev.includes(fId) ? prev.filter((id) => id !== fId) : [...prev, fId],
    );
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!currentUser) {
      setError("Silakan masuk dengan akun penyewa terlebih dahulu untuk memesan.");
      return;
    }

    if (!title.trim()) {
      setError("Isi nama kegiatan atau judul pemesanan.");
      return;
    }

    if (durationHours <= 0) {
      setError("Jam selesai harus lebih akhir daripada jam mulai.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          organizationId: workspaceId,
          roomId: selectedRoomId,
          date,
          startTime,
          endTime,
          pjName: pjName.trim() || currentUser.name,
          pjContact: pjContact.trim(),
          purpose: purpose.trim() || undefined,
          facilityIds: selectedFacilityIds,
          paymentMethod,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error?.message || "Gagal membuat reservasi.");
      }

      setSuccessInvoice({
        ...result.data,
        workspaceName,
        roomName: currentRoom?.name,
        totalPrice,
        platformFee,
        vendorNet,
      });

      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan pada server.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 text-slate-100 shadow-2xl p-6 sm:p-8 my-8 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          ✕
        </button>

        {successInvoice ? (
          /* SUCCESS INVOICE MODAL */
          <div className="space-y-6 text-center py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center text-2xl font-bold mx-auto">
              OK
            </div>

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-control border border-emerald-500/30">
                Pembayaran Simulasi Berhasil
              </span>
              <h2 className="text-2xl font-bold text-white mt-3">
                Reservasi Terkonfirmasi
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Jadwal Anda telah tercatat di sistem {workspaceName} dan siap digunakan.
              </p>
            </div>

            {/* Official E-Receipt Box */}
            <div className="p-5 rounded-xl bg-slate-950/80 border border-slate-800 text-left space-y-3.5 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">No. Invoice</span>
                  <span className="font-mono font-bold text-amber-400 text-sm">
                    {successInvoice.invoiceNumber || "INV-CAMPUS-2026"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Status</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                    LUNAS (SIMULASI)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500 block">Workspace:</span>
                  <span className="font-semibold text-white">{workspaceName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Ruangan:</span>
                  <span className="font-semibold text-white">{currentRoom?.name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tanggal & Waktu:</span>
                  <span className="font-semibold text-white">
                    {date} ({startTime} – {endTime})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Metode Pembayaran:</span>
                  <span className="font-semibold text-white">{paymentMethod.replace("_", " ")}</span>
                </div>
              </div>

              {/* Financial Split for BDL transparency */}
              <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Sewa Ruang ({durationHours} jam)</span>
                  <span>Rp {basePrice.toLocaleString("id-ID")}</span>
                </div>
                {addonPrice > 0 && (
                  <div className="flex justify-between text-slate-400">
                    <span>Fasilitas Tambahan</span>
                    <span>Rp {addonPrice.toLocaleString("id-ID")}</span>
                  </div>
                )}
                <div className="flex justify-between text-amber-400 font-bold pt-2 border-t border-slate-800 text-sm">
                  <span>Total Terbayar</span>
                  <span>Rp {totalPrice.toLocaleString("id-ID")}</span>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-slate-300 mt-2 space-y-0.5">
                  <span className="font-bold text-amber-300 block">Rincian Bagi Hasil Platform:</span>
                  <div className="flex justify-between text-slate-400">
                    <span>Hak Bersih Mitra (90%):</span>
                    <span className="text-emerald-400 font-semibold">Rp {vendorNet.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Komisi Platform (10%):</span>
                    <span className="text-amber-400 font-semibold">Rp {platformFee.toLocaleString("id-ID")}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-center pt-2">
              <Link
                href="/profile"
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-colors shadow-md"
              >
                Lihat di Profil & Total Sewa
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs hover:bg-slate-700 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          /* BOOKING FORM */
          <form onSubmit={handleBookingSubmit} className="space-y-5">
            <div>
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Reservasi Ruangan
              </span>
              <h2 className="text-2xl font-bold text-white mt-1">
                Sewa di {workspaceName}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pilih ruangan, atur durasi, dan tambahkan fasilitas yang Anda butuhkan.
              </p>
            </div>

            {!currentUser && (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
                <span>Anda belum masuk ke akun penyewa.</span>
                <Link href="/login" className="font-bold underline hover:text-white">
                  Masuk Sekarang →
                </Link>
              </div>
            )}

            {/* Room Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Pilih Ruangan yang Disewakan
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {rooms.map((r) => {
                  const isSelected = r.id === selectedRoomId;
                  return (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => setSelectedRoomId(r.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-amber-500 bg-amber-500/10 ring-1 ring-amber-500"
                          : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-white">{r.name}</span>
                        <span className="text-[11px] font-bold text-amber-400">
                          Rp {Number(r.pricePerHour).toLocaleString("id-ID")}/jam
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-1">
                        Kapasitas: {r.capacity} orang • Tipe: {r.type}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Time Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Tanggal Sewa
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            {/* Event Title & PJ Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Judul Pemesanan / Nama Kegiatan
                </label>
                <input
                  type="text"
                  placeholder="Misal: Diskusi Nugas Akhir Semester"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  No. WhatsApp Penanggung Jawab
                </label>
                <input
                  type="text"
                  placeholder="081234567890"
                  value={pjContact}
                  onChange={(e) => setPjContact(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            {/* Add-on Facilities Checkbox */}
            {facilities.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Fasilitas Tambahan (Opsional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {facilities.map((fac) => {
                    const isChecked = selectedFacilityIds.includes(fac.id);
                    return (
                      <label
                        key={fac.id}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                          isChecked
                            ? "border-amber-500/80 bg-amber-500/10 text-white"
                            : "border-slate-800 bg-slate-950/40 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleFacility(fac.id)}
                            className="rounded border-slate-700 text-amber-500 focus:ring-0"
                          />
                          <span className="font-medium text-[11px]">{fac.name}</span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-400 shrink-0">
                          +Rp {Number(fac.price).toLocaleString("id-ID")}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Payment Method Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Pilih Metode Pembayaran (Simulasi BDL)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("QRIS_SIMULASI")}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                    paymentMethod === "QRIS_SIMULASI"
                      ? "border-amber-500 bg-amber-500/15 text-white"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <span className="text-xl">📱</span>
                  <div>
                    <span className="text-xs font-bold block text-white">QRIS Instan</span>
                    <span className="text-[10px] text-slate-400">Verifikasi instan otomatis</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("VA_SIMULASI")}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                    paymentMethod === "VA_SIMULASI"
                      ? "border-amber-500 bg-amber-500/15 text-white"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <span className="text-xl">🏦</span>
                  <div>
                    <span className="text-xs font-bold block text-white">Virtual Account</span>
                    <span className="text-[10px] text-slate-400">BCA, Mandiri, BNI</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>
                  Sewa {currentRoom?.name} ({durationHours} jam @ Rp {pricePerHour.toLocaleString("id-ID")})
                </span>
                <span>Rp {basePrice.toLocaleString("id-ID")}</span>
              </div>
              {addonPrice > 0 && (
                <div className="flex justify-between text-slate-400">
                  <span>Fasilitas Tambahan</span>
                  <span>Rp {addonPrice.toLocaleString("id-ID")}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-white pt-2 border-t border-slate-800 text-sm">
                <span>Total Tagihan</span>
                <span className="text-amber-400">Rp {totalPrice.toLocaleString("id-ID")}</span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !currentUser}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-sm transition-all shadow-lg shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting
                ? "Memproses Pembayaran Simulasi..."
                : `Bayar Sekarang Rp ${totalPrice.toLocaleString("id-ID")} (Mode Simulasi)`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
