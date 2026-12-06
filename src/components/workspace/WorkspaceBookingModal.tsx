"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthModal } from "@/components/auth/AuthModalProvider";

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
  description?: string | null;
  servings?: number | null;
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
  initialFacilityQtys?: Record<string, number>;
  isOpen: boolean;
  onClose: () => void;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  } | null;
}

const ROOM_TYPE_LABEL: Record<string, string> = {
  POD: "Focus Pod",
  MEETING_ROOM: "Meeting Room",
  STUDIO: "Studio",
  EVENT_SPACE: "Event Hall",
};

function formatHoursLabel(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return rounded.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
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
  initialFacilityQtys,
  isOpen,
  onClose,
  currentUser,
}: WorkspaceBookingModalProps) {
  const router = useRouter();
  const { openAuthModal } = useAuthModal();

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
  const [endTime, setEndTime] = useState(initialEndTime || "12:00");
  const [title, setTitle] = useState("");
  const [pjName, setPjName] = useState(currentUser?.name || "");
  const [pjContact, setPjContact] = useState(currentUser?.phone || "");
  const [purpose, setPurpose] = useState("");
  const [facilityQtys, setFacilityQtys] = useState<Record<string, number>>(
    initialFacilityQtys ?? {},
  );
  const [paymentMethod, setPaymentMethod] = useState("QRIS_SIMULASI");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInvoice, setSuccessInvoice] = useState<{
    invoiceNumber?: string;
    totalPrice: number;
    platformFee: number;
    vendorNet: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialRoomId) setSelectedRoomId(initialRoomId);
    if (initialDate) setDate(initialDate);
    if (initialStartTime) setStartTime(initialStartTime);
    if (initialEndTime) setEndTime(initialEndTime);
    if (initialFacilityQtys) {
      setFacilityQtys(initialFacilityQtys);
    }
    setError(null);
  }, [
    isOpen,
    initialRoomId,
    initialDate,
    initialStartTime,
    initialEndTime,
    initialFacilityQtys,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  const [startHour, startMin] = startTime.split(":").map(Number);
  const [endHour, endMin] = endTime.split(":").map(Number);

  // Validasi awal: jangan pernah menampilkan total harga untuk rentang waktu terbalik.
  const timeRangeInvalid =
    endHour * 60 + endMin <= startHour * 60 + startMin;
  const durationHours = Math.max(
    0.5,
    (endHour * 60 + endMin - (startHour * 60 + startMin)) / 60,
  );

  const pricePerHour = currentRoom ? Number(currentRoom.pricePerHour) : 0;
  const basePrice = Math.round(durationHours * pricePerHour);

  const selectedLineItems = facilities
    .map((fac) => {
      const qty = facilityQtys[fac.id] ?? 0;
      if (qty <= 0) return null;
      const unitPrice = Number(fac.price) || 0;
      return {
        ...fac,
        quantity: qty,
        unitPrice,
        lineTotal: unitPrice * qty,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const addonPrice = selectedLineItems.reduce((sum, item) => sum + item.lineTotal, 0);

  const menuPackages = facilities
    .filter((f) => f.category === "MENU_PACKAGE")
    .sort((a, b) => (a.servings ?? 0) - (b.servings ?? 0));
  const menuItems = facilities.filter(
    (f) => f.category === "MENU" || f.category === "BEVERAGE",
  );
  const equipmentFacilities = facilities.filter(
    (f) =>
      f.category !== "MENU_PACKAGE" &&
      f.category !== "MENU" &&
      f.category !== "BEVERAGE",
  );

  const totalPrice = basePrice + addonPrice;
  const platformFee = Math.round(totalPrice * 0.1);
  const vendorNet = totalPrice - platformFee;

  function toggleEquipment(facId: string) {
    setFacilityQtys((prev) => {
      const updated = { ...prev };
      if ((updated[facId] ?? 0) > 0) {
        delete updated[facId];
      } else {
        updated[facId] = 1;
      }
      return updated;
    });
  }

  function updateItemQty(facId: string, delta: number) {
    setFacilityQtys((prev) => {
      const next = Math.max(0, Math.min(50, (prev[facId] ?? 0) + delta));
      const updated = { ...prev };
      if (next === 0) {
        delete updated[facId];
      } else {
        updated[facId] = next;
      }
      return updated;
    });
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!currentUser) {
      setError("Silakan masuk ke akun penyewa terlebih dahulu sebelum memesan.");
      return;
    }

    if (!title.trim() || !date || !startTime || !endTime || !currentRoom) {
      setError("Lengkapi judul pemesanan dan jadwal terlebih dahulu.");
      return;
    }

    if (!pjName.trim() || pjName.trim().length < 3) {
      setError("Masukkan nama pemesan / atas nama (minimal 3 karakter).");
      return;
    }

    if (!pjContact.trim() || pjContact.trim().length < 8) {
      setError("Masukkan nomor WhatsApp yang valid (minimal 8 digit).");
      return;
    }

    setIsSubmitting(true);

    try {
      const facilityItems = selectedLineItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
      }));

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          organizationId: workspaceId,
          roomId: currentRoom.id,
          date,
          startTime,
          endTime,
          pjName: pjName.trim() || currentUser.name,
          pjContact: pjContact.trim(),
          purpose: purpose.trim() || `Pemesanan ruangan ${currentRoom.name}`,
          facilityItems,
          paymentMethod,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses pemesanan. Coba cek kembali jadwal.");
      }

      setSuccessInvoice({
        invoiceNumber: json.data?.invoiceNumber,
        totalPrice,
        platformFee,
        vendorNet,
      });

      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan pada server.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl overflow-hidden rounded-[24px] sm:rounded-[28px] border border-line bg-surface text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.28)] max-h-[92dvh] flex flex-col">
        {/* Header Modal — selaras dengan card Profil Mitra Workspace */}
        <div className="relative shrink-0 overflow-hidden border-b border-line bg-surface px-5 py-5 sm:px-7">
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border-[22px] border-accent/10" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-2.5 inline-flex items-center gap-2 rounded-full bg-accent/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[.14em] text-accent">
                <span className="h-2 w-2 rounded-full bg-accent" />
                Reservasi Ruangan
              </div>
              <h2 id="booking-modal-title" className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-snug break-words">
                Rancang sesi di {workspaceName}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Pilih ruangan, tentukan waktu, lalu lengkapi kebutuhan sesi Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela pemesanan"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-background text-muted transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
            >
              <svg
                aria-hidden="true"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Konten Scrollable Tanpa Scrollbar Terlihat */}
        <div className="space-y-6 overflow-y-auto p-5 sm:p-7 no-scrollbar flex-1">
          {successInvoice ? (
            /* INVOICE KONFIRMASI */
            <div className="space-y-6 text-center py-2">
              <div className="w-14 h-14 rounded-2xl bg-status-done/15 border border-status-done/30 text-status-done flex items-center justify-center mx-auto">
                <svg
                  aria-hidden="true"
                  className="w-7 h-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-status-done bg-status-done/10 px-3 py-1 rounded-full border border-status-done/25">
                  Pembayaran Terkonfirmasi
                </span>
                <h3 className="text-2xl font-bold text-foreground mt-3">
                  Reservasi Berhasil Disimpan
                </h3>
                <p className="text-sm text-muted mt-1">
                  Jadwal Anda telah tercatat di sistem {workspaceName}.
                </p>
              </div>

              <div className="p-5 rounded-[20px] bg-background border border-line text-left space-y-4 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <div>
                    <span className="text-xs text-muted block">No. Invoice</span>
                    <span className="font-mono font-bold text-accent text-sm">
                      {successInvoice.invoiceNumber || "INV-CAMPUS-2026"}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-status-done/10 text-status-done font-semibold border border-status-done/25">
                    LUNAS
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3.5 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Workspace</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{workspaceName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Ruangan</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{currentRoom?.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Tanggal &amp; Jam</dt>
                    <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums text-xs sm:text-sm">
                      {date} · {startTime}–{endTime}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Atas Nama</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{pjName.trim()}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">No. WhatsApp</dt>
                    <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums text-xs sm:text-sm">
                      {pjContact.trim()}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Metode Bayar</dt>
                    <dd className="font-semibold text-foreground mt-0.5">
                      {paymentMethod === "QRIS_SIMULASI" ? "QRIS Instan" : "Virtual Account"}
                    </dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-line space-y-1.5 tabular-nums">
                  <div className="flex justify-between text-muted">
                    <span>Sewa Ruang ({formatHoursLabel(durationHours)} jam)</span>
                    <span className="font-mono">Rp {basePrice.toLocaleString("id-ID")}</span>
                  </div>
                  {selectedLineItems.map((item) => (
                    <div key={`inv-${item.id}`} className="flex justify-between gap-3 text-muted">
                      <span>
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-mono">
                        Rp {item.lineTotal.toLocaleString("id-ID")}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between text-foreground font-bold pt-2 border-t border-line text-sm">
                    <span>Total Terbayar</span>
                    <span className="font-mono text-accent">
                      Rp {totalPrice.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 justify-center pt-1">
                <Link
                  href="/profile"
                  className="inline-flex min-h-11 items-center justify-center px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground font-semibold text-sm transition-colors"
                >
                  Lihat di Profil &amp; Total Sewa
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center justify-center px-5 py-2.5 rounded-full border border-line bg-background hover:bg-surface-muted text-foreground font-semibold text-sm transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          ) : (
            /* FORMULIR PEMESANAN */
            <form onSubmit={handleBookingSubmit} className="space-y-6">
              {!currentUser && (
                <div className="p-4 rounded-[20px] bg-accent/10 border border-accent/25 text-xs sm:text-sm flex items-center justify-between gap-3">
                  <span className="text-foreground font-medium">
                    Masuk terlebih dahulu untuk menyelesaikan pemesanan ruangan.
                  </span>
                  <button
                    type="button"
                    onClick={() => openAuthModal("login")}
                    className="px-4 py-2 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground font-semibold text-xs shrink-0 transition-colors cursor-pointer"
                  >
                    Masuk
                  </button>
                </div>
              )}

              {/* Step 01: Pilihan Ruangan */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 font-mono text-xs font-bold text-accent">
                      01
                    </span>
                    <label className="text-sm font-bold text-foreground">
                      Pilih Ruangan
                    </label>
                  </div>
                  <span className="text-xs text-muted">{rooms.length} pilihan tersedia</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {rooms.map((r) => {
                    const isSelected = r.id === selectedRoomId;
                    const typeLabel = ROOM_TYPE_LABEL[r.type] ?? r.type.replace(/_/g, " ");
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => setSelectedRoomId(r.id)}
                        className={`flex flex-col justify-between gap-3 w-full rounded-[20px] border p-4 text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-accent bg-accent/10 shadow-[0_6px_20px_rgba(37,99,235,0.12)]"
                            : "border-line bg-background hover:border-accent/45 hover:bg-accent/5"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3 w-full">
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? "border-accent bg-accent"
                                  : "border-line bg-surface"
                              }`}
                            >
                              {isSelected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-sm text-foreground block truncate">
                                {r.name}
                              </span>
                              <span className="text-xs text-muted block mt-0.5">
                                {typeLabel} · Kapasitas {r.capacity} orang
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-line/70 w-full">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Tarif per jam
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold font-mono tabular-nums shrink-0 ${
                              isSelected ? "text-accent" : "text-foreground"
                            }`}
                          >
                            Rp {Number(r.pricePerHour).toLocaleString("id-ID")}/jam
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 02: Jadwal & Detail Sesi */}
              <section className="space-y-4 rounded-[20px] border border-line bg-background/60 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 font-mono text-xs font-bold text-accent">
                      02
                    </span>
                    <span className="text-sm font-bold text-foreground">
                      Jadwal &amp; Informasi Pemesan
                    </span>
                  </div>
                  {!timeRangeInvalid && (
                    <span className="rounded-full border border-accent/25 bg-accent/10 px-3 py-1 font-mono text-xs font-bold text-accent tabular-nums">
                      Durasi {formatHoursLabel(durationHours)} jam
                    </span>
                  )}
                </div>

                {/* Tanggal & Jam */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="booking-date" className="block text-xs font-semibold text-foreground mb-1.5">
                      Tanggal Sewa
                    </label>
                    <input
                      id="booking-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-control border border-line bg-surface px-3 py-2.5 text-sm font-mono text-foreground [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="booking-start" className="block text-xs font-semibold text-foreground mb-1.5">
                      Jam Mulai
                    </label>
                    <input
                      id="booking-start"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-control border border-line bg-surface px-3 py-2.5 text-sm font-mono text-foreground [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="booking-end" className="block text-xs font-semibold text-foreground mb-1.5">
                      Jam Selesai
                    </label>
                    <input
                      id="booking-end"
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-control border border-line bg-surface px-3 py-2.5 text-sm font-mono text-foreground [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                      required
                    />
                  </div>
                </div>

                {/* Judul, Atas Nama & Kontak */}
                <div className="space-y-3">
                  <div>
                    <label htmlFor="booking-title" className="block text-xs font-semibold text-foreground mb-1.5">
                      Nama Kegiatan / Keperluan Sewa
                    </label>
                    <input
                      id="booking-title"
                      type="text"
                      placeholder="Contoh: Diskusi Proyek Akhir"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-control border border-line bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="booking-pj-name" className="block text-xs font-semibold text-foreground mb-1.5">
                        Atas Nama Pemesan
                      </label>
                      <input
                        id="booking-pj-name"
                        type="text"
                        placeholder="Nama lengkap pemesan / tim"
                        value={pjName}
                        onChange={(e) => setPjName(e.target.value)}
                        className="w-full rounded-control border border-line bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="booking-phone" className="block text-xs font-semibold text-foreground mb-1.5">
                        No. WhatsApp Penanggung Jawab
                      </label>
                      <input
                        id="booking-phone"
                        type="tel"
                        placeholder="0812xxxxxxxx"
                        value={pjContact}
                        onChange={(e) => setPjContact(e.target.value)}
                        className="w-full rounded-control border border-line bg-surface px-3.5 py-2.5 text-sm font-mono text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                        required
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Step 03: Paket Menu Rekomendasi (Rombongan) */}
              {menuPackages.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 font-mono text-xs font-bold text-accent">
                        03
                      </span>
                      <label className="text-sm font-bold text-foreground">
                        Paket Menu Rekomendasi
                      </label>
                    </div>
                    {currentRoom && (
                      <span className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted">
                        Kapasitas {currentRoom.name}: {currentRoom.capacity} org
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-line rounded-[20px] border border-line bg-background overflow-hidden">
                    {menuPackages.map((pkg) => {
                      const qty = facilityQtys[pkg.id] ?? 0;
                      const isBestFit =
                        Boolean(currentRoom && pkg.servings) &&
                        Math.abs((pkg.servings ?? 0) - (currentRoom?.capacity ?? 0)) <= 4;
                      return (
                        <div
                          key={pkg.id}
                          className={`px-4 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                            qty > 0 ? "bg-accent/8" : "hover:bg-surface-muted/40"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-foreground">
                                {pkg.name}
                              </span>
                              {pkg.servings && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent/10 text-accent border border-accent/25 tabular-nums">
                                  {pkg.servings} Org
                                </span>
                              )}
                              {isBestFit && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-status-done/10 text-status-done border border-status-done/25">
                                  Pas untuk ruangan ini
                                </span>
                              )}
                            </div>
                            {pkg.description && (
                              <p className="text-xs text-muted mt-1 line-clamp-2">
                                {pkg.description}
                              </p>
                            )}
                            <span className="text-xs font-bold font-mono tabular-nums text-accent mt-1.5 block">
                              Rp {Number(pkg.price).toLocaleString("id-ID")} / paket
                            </span>
                          </div>

                          <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Kurangi ${pkg.name}`}
                              onClick={() => updateItemQty(pkg.id, -1)}
                              disabled={qty === 0}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-7 text-center text-xs font-mono font-bold tabular-nums text-foreground">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah ${pkg.name}`}
                              onClick={() => updateItemQty(pkg.id, 1)}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-accent hover:bg-accent/10 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Daftar Menu Kafe & Tambahan (Satuan) */}
              {menuItems.length > 0 && (
                <section className="space-y-2.5">
                  <label className="block text-sm font-bold text-foreground">
                    Pesan Menu Makanan &amp; Minuman Mitra <span className="text-xs font-normal text-muted">(Opsional)</span>
                  </label>
                  <div className="divide-y divide-line rounded-[20px] border border-line bg-background overflow-hidden">
                    {menuItems.map((item) => {
                      const qty = facilityQtys[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className={`px-4 py-3 flex items-center justify-between gap-4 transition-colors ${
                            qty > 0 ? "bg-accent/8" : "hover:bg-surface-muted/40"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-semibold text-foreground block">
                              {item.name}
                            </span>
                            {item.description && (
                              <span className="text-xs text-muted block truncate mt-0.5">
                                {item.description}
                              </span>
                            )}
                            <span className="text-xs font-bold font-mono tabular-nums text-accent mt-1 block">
                              +Rp {Number(item.price).toLocaleString("id-ID")} / porsi
                            </span>
                          </div>

                          <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Kurangi ${item.name}`}
                              onClick={() => updateItemQty(item.id, -1)}
                              disabled={qty === 0}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-foreground hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-7 text-center text-xs font-mono font-bold tabular-nums text-foreground">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah ${item.name}`}
                              onClick={() => updateItemQty(item.id, 1)}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-accent hover:bg-accent/10 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Fasilitas Peralatan & Kenyamanan (Opsional) */}
              {equipmentFacilities.length > 0 && (
                <section className="space-y-2.5">
                  <label className="block text-sm font-bold text-foreground">
                    Fasilitas Peralatan &amp; Dukungan <span className="text-xs font-normal text-muted">(Opsional)</span>
                  </label>
                  <div className="divide-y divide-line rounded-[20px] border border-line bg-background overflow-hidden">
                    {equipmentFacilities.map((fac) => {
                      const isChecked = (facilityQtys[fac.id] ?? 0) > 0;
                      return (
                        <label
                          key={fac.id}
                          className={`px-4 py-3 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                            isChecked ? "bg-accent/8" : "hover:bg-surface-muted/60"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleEquipment(fac.id)}
                              className="w-4 h-4 rounded border-line accent-accent shrink-0"
                            />
                            <span className="text-sm font-medium text-foreground truncate">
                              {fac.name}
                            </span>
                          </div>
                          <span className="text-xs font-bold font-mono tabular-nums text-accent shrink-0">
                            +Rp {Number(fac.price).toLocaleString("id-ID")}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Step 04: Metode Pembayaran */}
              <section className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 font-mono text-xs font-bold text-accent">
                    04
                  </span>
                  <label className="text-sm font-bold text-foreground">
                    Metode Pembayaran
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("QRIS_SIMULASI")}
                    className={`p-3.5 rounded-[18px] border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      paymentMethod === "QRIS_SIMULASI"
                        ? "border-accent bg-accent/10 shadow-[0_4px_16px_rgba(37,99,235,0.1)]"
                        : "border-line bg-background hover:border-accent/40 hover:bg-accent/5"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        paymentMethod === "QRIS_SIMULASI"
                          ? "border-accent bg-accent text-white"
                          : "border-line bg-surface text-foreground"
                      }`}
                    >
                      <svg
                        aria-hidden="true"
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.75}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M13.5 14.625h2.25v2.25H13.5v-2.25zm4.5 0h2.25v2.25H18v-2.25zm-4.5 4.5h2.25V21H13.5v-1.875zm4.5 0h2.25V21H18v-1.875z"
                        />
                      </svg>
                    </div>
                    <div>
                      <span className="text-sm font-bold block text-foreground">
                        QRIS Instan
                      </span>
                      <span className="text-xs text-muted">Verifikasi otomatis</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("VA_SIMULASI")}
                    className={`p-3.5 rounded-[18px] border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      paymentMethod === "VA_SIMULASI"
                        ? "border-accent bg-accent/10 shadow-[0_4px_16px_rgba(37,99,235,0.1)]"
                        : "border-line bg-background hover:border-accent/40 hover:bg-accent/5"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        paymentMethod === "VA_SIMULASI"
                          ? "border-accent bg-accent text-white"
                          : "border-line bg-surface text-foreground"
                      }`}
                    >
                      <svg
                        aria-hidden="true"
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.75}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z"
                        />
                      </svg>
                    </div>
                    <div>
                      <span className="text-sm font-bold block text-foreground">
                        Virtual Account
                      </span>
                      <span className="text-xs text-muted">BCA, Mandiri, BNI</span>
                    </div>
                  </button>
                </div>
              </section>

              {/* Ringkasan Tagihan */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-accent/5 border border-accent/25 space-y-2 text-xs sm:text-sm tabular-nums">
                <div className="flex justify-between gap-4 text-muted">
                  <span>
                    Sewa {currentRoom?.name} ({formatHoursLabel(durationHours)} jam @ Rp{" "}
                    {pricePerHour.toLocaleString("id-ID")})
                  </span>
                  <span className="font-mono text-foreground shrink-0">
                    Rp {basePrice.toLocaleString("id-ID")}
                  </span>
                </div>
                {selectedLineItems.map((item) => (
                  <div key={`sum-${item.id}`} className="flex justify-between gap-4 text-muted">
                    <span>
                      {item.quantity}x {item.name}
                    </span>
                    <span className="font-mono text-foreground shrink-0">
                      Rp {item.lineTotal.toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between gap-4 font-bold text-foreground pt-2.5 border-t border-accent/20 text-sm sm:text-base">
                  <span>Total Tagihan</span>
                  <span className="font-mono text-accent">
                    Rp {totalPrice.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[16px] bg-status-cancelled/10 border border-status-cancelled/30 text-status-cancelled text-xs sm:text-sm font-medium"
                >
                  {error}
                </div>
              )}

              {timeRangeInvalid && (
                <p className="text-xs sm:text-sm font-semibold text-status-cancelled">
                  Jam selesai harus setelah jam mulai.
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !currentUser || timeRangeInvalid}
                className="w-full min-h-12 py-3.5 px-6 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground font-bold text-sm shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99]"
              >
                {isSubmitting
                  ? "Memproses Pemesanan..."
                  : `Bayar & Pesan Sekarang (Rp ${totalPrice.toLocaleString("id-ID")})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
