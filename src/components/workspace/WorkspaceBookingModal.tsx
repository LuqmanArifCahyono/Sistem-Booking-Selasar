"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { downloadReceiptAsJpg, downloadReceiptAsPdf, type ReceiptExportData } from "@/lib/receipt-export";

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
  imageUrl?: string | null;
}

interface ExistingBookingRef {
  id: string;
  roomId: string;
  roomName: string;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
}

interface WorkspaceBookingModalProps {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  rooms: RoomOption[];
  facilities: FacilityOption[];
  existingBookings?: ExistingBookingRef[];
  initialRoomId?: string;
  initialDate?: string;
  initialStartTime?: string;
  initialEndTime?: string;
  initialFacilityQtys?: Record<string, number>;
  isOpen: boolean;
  onClose: () => void;
  onBooked?: (booking: {
    id: string;
    roomId: string;
    roomName: string;
    date: string;
    startTime: string;
    endTime: string;
    title: string;
    durationHours: number;
    totalPrice: number;
    status: string;
  }) => void;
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
  existingBookings = [],
  initialRoomId,
  initialDate,
  initialStartTime,
  initialEndTime,
  initialFacilityQtys,
  isOpen,
  onClose,
  onBooked,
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
  const [facilityQtys, setFacilityQtys] = useState<Record<string, number>>(
    initialFacilityQtys ?? {},
  );
  const [paymentMethod, setPaymentMethod] = useState("QRIS_SIMULASI");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInvoice, setSuccessInvoice] = useState<{
    invoiceNumber?: string;
    roomName: string;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    pjName: string;
    pjContact: string;
    paymentMethod: string;
    basePrice: number;
    totalPrice: number;
    platformFee: number;
    vendorNet: number;
    items: Array<{ id: string; name: string; quantity: number; lineTotal: number }>;
  } | null>(null);

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setSuccessInvoice(null);
      setError(null);
      setTitle("");
      if (initialRoomId) setSelectedRoomId(initialRoomId);
      if (initialDate) setDate(initialDate);
      if (initialStartTime) setStartTime(initialStartTime);
      if (initialEndTime) setEndTime(initialEndTime);
      setFacilityQtys(initialFacilityQtys ?? {});
      if (currentUser?.name && !pjName) setPjName(currentUser.name);
      if (currentUser?.phone && !pjContact) setPjContact(currentUser.phone);
    } else {
      setSuccessInvoice(null);
      setError(null);
    }
  }

  const handleCloseModal = () => {
    setSuccessInvoice(null);
    setError(null);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSuccessInvoice(null);
        setError(null);
        onClose();
      }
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

  const reqStartMins = (startHour || 0) * 60 + (startMin || 0);
  const reqEndMins = (endHour || 0) * 60 + (endMin || 0);

  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const roomConflict = !timeRangeInvalid && currentRoom
    ? existingBookings.find(
        (b) =>
          b.roomId === currentRoom.id &&
          b.date === date &&
          toMins(b.startTime) < reqEndMins &&
          toMins(b.endTime) > reqStartMins,
      ) ?? null
    : null;

  const otherRoomBusy = !timeRangeInvalid && currentRoom
    ? existingBookings.filter(
        (b) =>
          b.roomId !== currentRoom.id &&
          b.date === date &&
          toMins(b.startTime) < reqEndMins &&
          toMins(b.endTime) > reqStartMins,
      )
    : [];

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
          purpose: `Pemesanan ruangan ${currentRoom.name}`,
          facilityItems,
          paymentMethod,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses pemesanan. Coba cek kembali jadwal.");
      }

      onBooked?.({
        id: json.data?.id ?? `local-${currentRoom.id}-${date}-${startTime}`,
        roomId: currentRoom.id,
        roomName: currentRoom.name,
        date,
        startTime,
        endTime,
        title: title.trim(),
        durationHours,
        totalPrice,
        status: json.data?.status ?? "DIJADWALKAN",
      });

      setSuccessInvoice({
        invoiceNumber: json.data?.invoiceNumber,
        roomName: currentRoom.name,
        title: title.trim(),
        date,
        startTime,
        endTime,
        durationHours,
        pjName: pjName.trim() || currentUser.name,
        pjContact: pjContact.trim(),
        paymentMethod,
        basePrice,
        totalPrice,
        platformFee,
        vendorNet,
        items: selectedLineItems.map((it) => ({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          lineTotal: it.lineTotal,
        })),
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

  const receiptPayload: ReceiptExportData | null = successInvoice
    ? {
        invoiceNumber: successInvoice.invoiceNumber || "INV-VETERANSPACE",
        workspaceName,
        roomName: successInvoice.roomName,
        title: successInvoice.title,
        date: successInvoice.date,
        timeRange: `${successInvoice.startTime.replace(":", ".")} – ${successInvoice.endTime.replace(":", ".")} WIB`,
        durationLabel: `${formatHoursLabel(successInvoice.durationHours)} jam`,
        customerName: successInvoice.pjName,
        customerPhone: successInvoice.pjContact,
        paymentMethodLabel:
          successInvoice.paymentMethod === "QRIS_SIMULASI" ? "QRIS Instan" : "Virtual Account",
        statusLabel: "LUNAS",
        basePrice: successInvoice.basePrice,
        items: successInvoice.items,
        totalPrice: successInvoice.totalPrice,
      }
    : null;

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-xs ${
        successInvoice
          ? "overflow-y-auto no-scrollbar pt-24 pb-8 px-3 sm:px-6 flex items-start justify-center"
          : "flex items-center justify-center pt-20 sm:pt-24 pb-6 px-3 sm:px-4"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleCloseModal();
      }}
    >
      <div
        className={`relative w-full max-w-3xl rounded-[24px] sm:rounded-[28px] border border-line bg-surface text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.28)] ${
          successInvoice ? "my-auto" : "overflow-hidden max-h-[calc(100dvh-7.5rem)] sm:max-h-[calc(100dvh-8.5rem)] flex flex-col"
        }`}
      >
        {/* Header Modal bersih tanpa hiasan lingkaran terpotong */}
        <div className="relative shrink-0 border-b border-line bg-surface px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {successInvoice ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-status-done/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-status-done">
                    Struk Peminjaman Resmi
                  </span>
                  <h2 id="booking-modal-title" className="mt-1.5 text-lg sm:text-xl font-bold tracking-tight text-foreground">
                    {workspaceName}
                  </h2>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFBA00]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[.12em] text-[#B45309] dark:text-[#FFBA00]">
                    Booking Ruangan
                  </span>
                  <h2 id="booking-modal-title" className="mt-1.5 text-lg sm:text-xl font-bold tracking-tight text-foreground leading-snug break-words">
                    {workspaceName}
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-muted">
                    Pilih ruangan, tentukan jam pemakaian, dan tambahkan menu jika perlu.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Tutup jendela pemesanan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-background text-muted transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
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

        {/* Konten: struk tanpa scroll internal agar bisa dibaca penuh & diunduh, form tetap scrollable */}
        <div
          className={
            successInvoice
              ? "p-5 sm:p-7"
              : "space-y-6 overflow-y-auto p-5 sm:p-7 no-scrollbar flex-1"
          }
        >
          {successInvoice && receiptPayload ? (
            /* STRUK PEMINJAMAN LENGKAP (TANPA SCROLL INTERNAL) */
            <div className="space-y-5 text-center py-1">
              <div className="w-12 h-12 rounded-2xl bg-status-done/15 border border-status-done/30 text-status-done flex items-center justify-center mx-auto">
                <svg
                  aria-hidden="true"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground">
                  Reservasi Berhasil &amp; Terkonfirmasi
                </h3>
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Jadwal ruangan Anda sudah dikunci otomatis dan tercatat pada kalender {workspaceName}.
                </p>
              </div>

              <div className="p-5 rounded-[20px] bg-background border border-line text-left space-y-4 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <div>
                    <span className="text-xs text-muted block">No. Invoice</span>
                    <span className="font-mono font-bold text-[#FFBA00] text-sm">
                      {receiptPayload.invoiceNumber}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-status-done/10 text-status-done font-semibold border border-status-done/25">
                    LUNAS
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Workspace</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{workspaceName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Ruangan</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{successInvoice.roomName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Nama Kegiatan</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{successInvoice.title}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Tanggal &amp; Jam</dt>
                    <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums text-xs sm:text-sm">
                      {successInvoice.date} · {successInvoice.startTime.replace(":", ".")}–{successInvoice.endTime.replace(":", ".")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Atas Nama</dt>
                    <dd className="font-semibold text-foreground mt-0.5">{successInvoice.pjName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">No. WhatsApp</dt>
                    <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums text-xs sm:text-sm">
                      {successInvoice.pjContact}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted">Metode Bayar</dt>
                    <dd className="font-semibold text-foreground mt-0.5">
                      {receiptPayload.paymentMethodLabel}
                    </dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-line space-y-1.5 tabular-nums">
                  <div className="flex justify-between text-muted">
                    <span>Sewa Ruang ({receiptPayload.durationLabel})</span>
                    <span className="font-mono">Rp {successInvoice.basePrice.toLocaleString("id-ID")}</span>
                  </div>
                  {successInvoice.items.map((item) => (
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
                    <span className="font-mono text-[#FFBA00]">
                      Rp {successInvoice.totalPrice.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 justify-center pt-1">
                <button
                  type="button"
                  onClick={() => downloadReceiptAsJpg(receiptPayload)}
                  className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-full border border-line bg-surface-muted hover:bg-[#FFBA00] hover:text-[#1C1C1C] font-semibold text-xs text-foreground transition-colors cursor-pointer"
                >
                  Download JPG
                </button>
                <button
                  type="button"
                  onClick={() => downloadReceiptAsPdf(receiptPayload)}
                  className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-full border border-line bg-surface-muted hover:bg-[#FFBA00] hover:text-[#1C1C1C] font-semibold text-xs text-foreground transition-colors cursor-pointer"
                >
                  Download PDF
                </button>
                <Link
                  href="/profile"
                  className="inline-flex min-h-10 items-center justify-center px-5 py-2 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-xs transition-colors"
                >
                  Lihat di Profil &amp; Total Sewa
                </Link>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="inline-flex min-h-10 items-center justify-center px-4 py-2 rounded-full border border-line bg-background hover:bg-surface-muted text-foreground font-semibold text-xs transition-colors cursor-pointer"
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
                    className="px-4 py-2 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-semibold text-xs shrink-0 transition-colors cursor-pointer"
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
                    const busyOnSelection =
                      !timeRangeInvalid &&
                      existingBookings.some(
                        (b) =>
                          b.roomId === r.id &&
                          b.date === date &&
                          toMins(b.startTime) < reqEndMins &&
                          toMins(b.endTime) > reqStartMins,
                      );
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
                            <img
                              src={r.imageUrl || "/images/clean-empty-library-hall.webp"}
                              alt={r.name}
                              className="w-14 h-14 rounded-xl object-cover shrink-0 border border-line bg-surface-muted"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? "border-accent bg-accent"
                                      : "border-line bg-surface"
                                  }`}
                                >
                                  {isSelected && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                  )}
                                </span>
                                <span className="font-bold text-sm text-foreground block truncate">
                                  {r.name}
                                </span>
                              </div>
                              <span className="text-xs text-muted block mt-0.5">
                                {typeLabel} · Kapasitas {r.capacity} orang
                              </span>
                              {busyOnSelection ? (
                                <span className="mt-1.5 inline-block rounded-full bg-red-500/12 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                                  Sudah dipesan di jam ini
                                </span>
                              ) : (
                                <span className="mt-1.5 inline-block rounded-full bg-status-done/12 px-2 py-0.5 text-[10px] font-semibold text-status-done">
                                  Tersedia di jam ini
                                </span>
                              )}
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
                          className={`px-4 py-3.5 flex items-center justify-between gap-3.5 transition-colors ${
                            qty > 0 ? "bg-accent/8" : "hover:bg-surface-muted/40"
                          }`}
                        >
                          {pkg.imageUrl && (
                            <div className="w-20 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-surface-muted border border-line">
                              <img
                                src={pkg.imageUrl}
                                alt={pkg.name}
                                loading="lazy"
                                className="h-full w-full object-cover object-center"
                              />
                            </div>
                          )}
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
                          className={`px-4 py-3 flex items-center justify-between gap-3.5 transition-colors ${
                            qty > 0 ? "bg-accent/8" : "hover:bg-surface-muted/40"
                          }`}
                        >
                          {item.imageUrl && (
                            <div className="w-20 aspect-[4/3] rounded-xl overflow-hidden shrink-0 bg-surface-muted border border-line">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                loading="lazy"
                                className="h-full w-full object-cover object-center"
                              />
                            </div>
                          )}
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

              {roomConflict && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[16px] bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300 text-xs sm:text-sm font-medium"
                >
                  Ruangan <strong>{currentRoom?.name}</strong> sudah dipesan pada{" "}
                  <span className="font-mono">{roomConflict.startTime.replace(":", ".")}–{roomConflict.endTime.replace(":", ".")}</span>. Silakan pilih jam lain atau pindah ke ruangan lain yang bertanda <strong>Tersedia di jam ini</strong>.
                </div>
              )}

              {!roomConflict && otherRoomBusy.length > 0 && currentRoom && (
                <div
                  role="status"
                  className="p-3.5 rounded-[16px] bg-[#FFBA00]/12 border border-[#FFBA00]/35 text-foreground text-xs"
                >
                  Info: <strong>{otherRoomBusy.map((b) => b.roomName).join(", ")}</strong> sudah dipesan pada jam tersebut, namun <strong>{currentRoom.name}</strong> masih tersedia dan dapat langsung Anda pesan.
                </div>
              )}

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
                disabled={isSubmitting || !currentUser || timeRangeInvalid || Boolean(roomConflict)}
                className="w-full min-h-12 py-3.5 px-6 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-sm shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99]"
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
