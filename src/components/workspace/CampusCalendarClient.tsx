"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { GUIDANCE_ITEMS } from "@/constants";
import { downloadReceiptAsJpg, downloadReceiptAsPdf, type ReceiptExportData } from "@/lib/receipt-export";

export interface CalendarRoom {
  id: string;
  name: string;
  slug: string;
  capacity: number;
  pricePerHour: number;
  type: string;
  imageUrl?: string | null;
  openTime: string;
  closeTime: string;
}

export interface CalendarFacility {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
  description?: string | null;
  servings?: number | null;
  imageUrl?: string | null;
}

export interface CalendarWorkspace {
  id: string;
  name: string;
  slug: string;
  shortName: string;
  city: string;
  faculty?: string;
  colorHex: string;
  imageUrl?: string | null;
  rooms: CalendarRoom[];
  facilities?: CalendarFacility[];
}

export interface CalendarBooking {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: string;
  purpose?: string | null;
  /**
   * Nama pemesan hanya dikirim ke klien bila pengunjung berhak melihatnya.
   * Kalender publik menerima undefined supaya identitas pemesan tidak ikut
   * terserialisasi ke HTML.
   */
  pjName?: string;
  totalPrice?: number;
  organizationId: string;
  organizationName: string;
  organizationShortName?: string;
  organizationSlug: string;
  roomId: string;
  roomName: string;
}

export interface CalendarSlotLock {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
  roomId?: string | null;
}

interface CampusCalendarClientProps {
  todayIso: string;
  initialBookingFocus?: "room" | "menu" | null;
  workspaces: CalendarWorkspace[];
  bookings: CalendarBooking[];
  slotLocks?: CalendarSlotLock[];
  currentUser?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  } | null;
}

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const DAY_FULL_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

// Batas jam Booking Cepat: 08:00 pagi hingga 20:00 malam
const START_TIME_OPTIONS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
];

const END_TIME_OPTIONS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
];

const FALLBACK_ROOM_IMAGE = "/images/workspaces/hero-atrium.webp";

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function shiftDate(iso: string, offsetDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate(),
  ).padStart(2, "0")}`;
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return `${DAY_FULL_NAMES[dt.getDay()]}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

function getWeekDates(iso: string): string[] {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const mondayOffset = (dt.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, idx) => {
    const cur = new Date(dt);
    cur.setDate(dt.getDate() + idx);
    return `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(
      cur.getDate(),
    ).padStart(2, "0")}`;
  });
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function formatPaymentLabel(method: string): string {
  if (method === "QRIS_SIMULASI") return "QRIS Instan";
  if (method === "VA_SIMULASI") return "Virtual Account";
  if (method === "CASH") return "Tunai di Lokasi";
  return method;
}

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
    </svg>
  );
}

export function CampusCalendarClient({
  todayIso,
  initialBookingFocus = null,
  workspaces,
  bookings: initialBookings,
  slotLocks = [],
  currentUser = null,
}: CampusCalendarClientProps) {
  const router = useRouter();
  const { openAuthModal } = useAuthModal();
  const quickDateInputRef = useRef<HTMLInputElement>(null);

  const [bookingsList, setBookingsList] = useState<CalendarBooking[]>(initialBookings);

  // Navigasi utama card: Kalender | Buku Log + Search
  const [mainTab, setMainTab] = useState<"kalender" | "bukulog">("kalender");
  const [searchQuery, setSearchQuery] = useState("");

  // Sidebar kiri: Panduan (expandable) & Mitra Workspace filter
  const [guidanceOpen, setGuidanceOpen] = useState(true);
  const [checkedWorkspaceIds, setCheckedWorkspaceIds] = useState<string[]>(() => workspaces.map((workspace) => workspace.id));

  // Tengah: Kalender (Bulanan / Mingguan / Harian) + Bouncy arrow state
  const [calendarMode, setCalendarMode] = useState<"bulanan" | "mingguan" | "harian">("bulanan");
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return { year: y, month: (m || 1) - 1 };
  });
  const [inspectBooking, setInspectBooking] = useState<CalendarBooking | null>(null);
  const [showQuickBooking, setShowQuickBooking] = useState<boolean>(
    Boolean(initialBookingFocus),
  );
  const quickMenuSectionRef = useRef<HTMLDivElement | null>(null);
  const [openQuickDropdown, setOpenQuickDropdown] = useState<"mitra" | "room" | null>(null);
  const quickDropdownWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialBookingFocus) return;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("booking")) {
        url.searchParams.delete("booking");
        window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
      }
    }
    if (initialBookingFocus === "menu") {
      const timer = window.setTimeout(() => {
        quickMenuSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [initialBookingFocus]);

  useEffect(() => {
    if (!openQuickDropdown) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        quickDropdownWrapRef.current &&
        !quickDropdownWrapRef.current.contains(event.target as Node)
      ) {
        setOpenQuickDropdown(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenQuickDropdown(null);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [openQuickDropdown]);


  // Kanan: Booking Cepat
  const defaultWorkspace = workspaces[0] ?? null;
  const defaultRoom = defaultWorkspace?.rooms[0] ?? null;

  const [quickWorkspaceId, setQuickWorkspaceId] = useState<string>(defaultWorkspace?.id ?? "");
  const [quickRoomId, setQuickRoomId] = useState<string>(defaultRoom?.id ?? "");
  const [quickDate, setQuickDate] = useState<string>(() => shiftDate(todayIso, 1));
  const [quickStartTime, setQuickStartTime] = useState<string>("09:00");
  const [quickEndTime, setQuickEndTime] = useState<string>("11:00");
  const [quickEventTitle, setQuickEventTitle] = useState<string>("");
  const [quickBorrowerName, setQuickBorrowerName] = useState<string>(currentUser?.name ?? "");
  const [quickContact, setQuickContact] = useState<string>(currentUser?.phone ?? "081234567890");
  const [quickPurpose, setQuickPurpose] = useState<string>("");
  const [quickFacilityQtys, setQuickFacilityQtys] = useState<Record<string, number>>({});
  const [quickPaymentMethod, setQuickPaymentMethod] = useState<string>("QRIS_SIMULASI");
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const [prevUserId, setPrevUserId] = useState<string | null>(currentUser?.id ?? null);
  const currentUserId = currentUser?.id ?? null;
  if (currentUserId !== prevUserId) {
    setPrevUserId(currentUserId);
    if (currentUser?.name && !quickBorrowerName) {
      setQuickBorrowerName(currentUser.name);
    }
    if (currentUser?.phone && (!quickContact || quickContact === "081234567890")) {
      setQuickContact(currentUser.phone);
    }
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<{
    invoiceNumber?: string;
    workspaceName: string;
    roomName: string;
    title: string;
    date: string;
    timeRange: string;
    durationHours: number;
    pjName: string;
    pjContact: string;
    purpose: string;
    paymentMethod: string;
    basePrice: number;
    addonPrice: number;
    totalPrice: number;
    items: Array<{ id: string; name: string; quantity: number; lineTotal: number }>;
  } | null>(null);

  const activeQuickWorkspace = useMemo(
    () => workspaces.find((w) => w.id === quickWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, quickWorkspaceId],
  );

  const quickRooms = useMemo(
    () => activeQuickWorkspace?.rooms ?? [],
    [activeQuickWorkspace],
  );

  const activeQuickRoom = useMemo(
    () => quickRooms.find((r) => r.id === quickRoomId) ?? quickRooms[0] ?? null,
    [quickRooms, quickRoomId],
  );

  const rawRoomPreviewSrc =
    activeQuickRoom?.imageUrl || activeQuickWorkspace?.imageUrl || FALLBACK_ROOM_IMAGE;
  const roomPreviewSrc =
    failedImageUrl === rawRoomPreviewSrc ? FALLBACK_ROOM_IMAGE : rawRoomPreviewSrc;

  const toggleWorkspaceChecked = (wsId: string) => {
    setCheckedWorkspaceIds((current) =>
      current.includes(wsId) ? current.filter((id) => id !== wsId) : [...current, wsId],
    );
  };

  const toggleAllWorkspaces = () => {
    setCheckedWorkspaceIds((current) =>
      current.length === workspaces.length ? [] : workspaces.map((workspace) => workspace.id),
    );
  };

  const handleQuickWorkspaceChange = (wsId: string) => {
    setQuickWorkspaceId(wsId);
    const target = workspaces.find((w) => w.id === wsId);
    setQuickRoomId(target?.rooms[0]?.id ?? "");
    setQuickFacilityQtys({});
    setBookingError(null);
    setBookingSuccess(null);
  };

  // Daftar booking yang lolos filter Search + Mitra Workspace
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return bookingsList.filter((b) => {
      if (!checkedWorkspaceIds.includes(b.organizationId)) return false;

      if (!q) return true;

      const haystack = [
        b.title,
        b.organizationName,
        b.organizationShortName ?? "",
        b.roomName,
        b.pjName,
        b.purpose ?? "",
        b.date,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    bookingsList,
    checkedWorkspaceIds,
    searchQuery,
  ]);

  // Grid bulanan (Senin -> Minggu)
  const monthGrid = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.month, 1);
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(monthCursor.year, monthCursor.month, 1 - offset);

    return Array.from({ length: 35 }, (_, idx) => {
      const dt = new Date(gridStart);
      dt.setDate(gridStart.getDate() + idx);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate(),
      ).padStart(2, "0")}`;
      return {
        iso,
        dayNumber: dt.getDate(),
        inMonth: dt.getMonth() === monthCursor.month,
      };
    });
  }, [monthCursor]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const shiftMonthOrPeriod = (delta: number) => {
    if (calendarMode === "bulanan") {
      const dt = new Date(monthCursor.year, monthCursor.month + delta, 1);
      setMonthCursor({ year: dt.getFullYear(), month: dt.getMonth() });
      return;
    }
    const nextIso = shiftDate(selectedDate, calendarMode === "mingguan" ? delta * 7 : delta);
    setSelectedDate(nextIso);
    setQuickDate(nextIso);
    const [ny, nm] = nextIso.split("-").map(Number);
    setMonthCursor({ year: ny, month: nm - 1 });
  };

  const handleSelectDateFromCalendar = (iso: string) => {
    setSelectedDate(iso);
    setQuickDate(iso);
    const [y, m] = iso.split("-").map(Number);
    if (y && m) setMonthCursor({ year: y, month: m - 1 });
    setBookingError(null);
  };

  // Deteksi bentrok real-time untuk Booking Cepat
  const conflictDetails = useMemo(() => {
    if (!activeQuickRoom || !quickDate || !quickStartTime || !quickEndTime) return null;
    const reqStart = toMinutes(quickStartTime);
    const reqEnd = toMinutes(quickEndTime);
    if (reqEnd <= reqStart) return null;

    const bookingConflict = bookingsList.find((b) => {
      if (b.roomId !== activeQuickRoom.id || b.date !== quickDate) return false;
      const bStart = toMinutes(b.startTime);
      const bEnd = toMinutes(b.endTime);
      return bStart < reqEnd && bEnd > reqStart;
    });

    if (bookingConflict) {
      return {
        type: "booking" as const,
        label: bookingConflict.title,
        time: `${bookingConflict.startTime} - ${bookingConflict.endTime}`,
        by: bookingConflict.pjName ?? "pemesan lain",
      };
    }

    const lockConflict = slotLocks.find((l) => {
      if (l.date !== quickDate) return false;
      if (l.roomId && l.roomId !== activeQuickRoom.id) return false;
      const lStart = toMinutes(l.startTime);
      const lEnd = toMinutes(l.endTime);
      return lStart < reqEnd && lEnd > reqStart;
    });

    if (lockConflict) {
      return {
        type: "lock" as const,
        label: lockConflict.reason || "Slot dikunci oleh pengelola",
        time: `${lockConflict.startTime} - ${lockConflict.endTime}`,
        by: "Pengelola Mitra",
      };
    }

    return null;
  }, [activeQuickRoom, quickDate, quickStartTime, quickEndTime, bookingsList, slotLocks]);

  // Rentang terisi pada tanggal & ruangan yang dipilih di Booking Cepat
  const roomBookedRangesForQuickDate = useMemo(() => {
    if (!activeQuickRoom || !quickDate) return [];
    const items = bookingsList
      .filter((b) => b.roomId === activeQuickRoom.id && b.date === quickDate)
      .map((b) => ({
        start: toMinutes(b.startTime),
        end: toMinutes(b.endTime),
      }));
    const locks = slotLocks
      .filter((l) => l.date === quickDate && (!l.roomId || l.roomId === activeQuickRoom.id))
      .map((l) => ({
        start: toMinutes(l.startTime),
        end: toMinutes(l.endTime),
      }));
    return [...items, ...locks];
  }, [activeQuickRoom, quickDate, bookingsList, slotLocks]);

  const isStartHourBusy = (timeStr: string) => {
    const start = toMinutes(timeStr);
    const end = start + 60;
    return roomBookedRangesForQuickDate.some((r) => r.start < end && r.end > start);
  };

  // Kalkulasi durasi, harga sewa ruangan, serta menu & fasilitas terpilih
  const startMinutes = toMinutes(quickStartTime);
  const endMinutes = toMinutes(quickEndTime);
  const isTimeInvalid =
    endMinutes <= startMinutes || startMinutes < 8 * 60 || endMinutes > 20 * 60;
  const durationHours = isTimeInvalid ? 0 : (endMinutes - startMinutes) / 60;
  const pricePerHour = activeQuickRoom?.pricePerHour ?? 0;
  const totalRentalPrice = Math.round(durationHours * pricePerHour);

  const activeQuickFacilities = useMemo(
    () => activeQuickWorkspace?.facilities ?? [],
    [activeQuickWorkspace],
  );
  const quickMenuPackages = useMemo(
    () => activeQuickFacilities.filter((f) => f.category === "MENU_PACKAGE"),
    [activeQuickFacilities],
  );
  const quickMenuItems = useMemo(
    () =>
      activeQuickFacilities.filter(
        (f) => f.category === "MENU" || f.category === "BEVERAGE",
      ),
    [activeQuickFacilities],
  );
  const quickExtraFacilities = useMemo(
    () =>
      activeQuickFacilities.filter(
        (f) =>
          f.category !== "MENU_PACKAGE" &&
          f.category !== "MENU" &&
          f.category !== "BEVERAGE",
      ),
    [activeQuickFacilities],
  );

  const selectedQuickItems = useMemo(() => {
    const items: Array<{ id: string; name: string; quantity: number; lineTotal: number }> = [];
    for (const fac of activeQuickFacilities) {
      const qty = quickFacilityQtys[fac.id] ?? 0;
      if (qty > 0) {
        items.push({
          id: fac.id,
          name: fac.name,
          quantity: qty,
          lineTotal: fac.price * qty,
        });
      }
    }
    return items;
  }, [activeQuickFacilities, quickFacilityQtys]);

  const addonTotalPrice = useMemo(
    () => selectedQuickItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [selectedQuickItems],
  );
  const grandTotalPrice = totalRentalPrice + addonTotalPrice;

  const adjustQuickFacilityQty = (facilityId: string, delta: number) => {
    setQuickFacilityQtys((prev) => {
      const next = Math.max(0, Math.min(50, (prev[facilityId] ?? 0) + delta));
      if (next === 0) {
        const rest = { ...prev };
        delete rest[facilityId];
        return rest;
      }
      return { ...prev, [facilityId]: next };
    });
  };

  const handleChooseStartTime = (timeStr: string) => {
    setQuickStartTime(timeStr);
    const newStartMin = toMinutes(timeStr);
    const currentEndMin = toMinutes(quickEndTime);
    if (currentEndMin <= newStartMin) {
      const autoEnd = Math.min(20 * 60, newStartMin + 120);
      setQuickEndTime(minutesToTime(autoEnd));
    }
    setBookingError(null);
  };

  const handleOpenQuickDatePicker = () => {
    const input = quickDateInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === "function") {
        input.showPicker();
        return;
      }
    } catch {
      // Fallback fokus input
    }
    input.focus();
    input.click();
  };

  const handleSubmitQuickBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    setBookingSuccess(null);

    if (!currentUser) {
      setBookingError("Silakan masuk terlebih dahulu untuk membayar dan mengunci jadwal pemesanan.");
      openAuthModal("login");
      return;
    }

    if (!activeQuickWorkspace || !activeQuickRoom) {
      setBookingError("Pilih mitra dan ruangan terlebih dahulu.");
      return;
    }

    if (isTimeInvalid) {
      setBookingError("Rentang jam harus berada antara 08:00 hingga 20:00 WIB.");
      return;
    }

    if (conflictDetails) {
      setBookingError(
        `Jadwal bentrok dengan "${conflictDetails.label}" (${conflictDetails.time}). Pilih jam lain.`,
      );
      return;
    }

    if (quickEventTitle.trim().length < 3) {
      setBookingError("Nama event minimal 3 karakter.");
      return;
    }

    if (quickBorrowerName.trim().length < 3) {
      setBookingError("Nama peminjam minimal 3 karakter.");
      return;
    }

    const cleanContact = quickContact.trim() || "081234567890";
    if (cleanContact.length < 8) {
      setBookingError("Nomor WhatsApp/kontak minimal 8 digit angka.");
      return;
    }

    setIsSubmitting(true);

    try {
      const cleanTitle = quickEventTitle.trim();
      const cleanPjName = quickBorrowerName.trim();
      const cleanPurpose = quickPurpose.trim() || `Pemesanan ruang ${activeQuickRoom.name}`;
      const facilityItems = selectedQuickItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
      }));

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cleanTitle,
          organizationId: activeQuickWorkspace.id,
          roomId: activeQuickRoom.id,
          date: quickDate,
          startTime: quickStartTime,
          endTime: quickEndTime,
          pjName: cleanPjName,
          pjContact: cleanContact,
          purpose: cleanPurpose,
          facilityItems,
          paymentMethod: quickPaymentMethod,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal menyimpan pemesanan. Cek kembali jadwal Anda.");
      }

      const created = json?.data;
      const addedBooking: CalendarBooking = {
        id: created?.id ?? `local-${Date.now()}`,
        title: cleanTitle,
        date: quickDate,
        startTime: quickStartTime,
        endTime: quickEndTime,
        durationHours,
        status: created?.status ?? "DIJADWALKAN",
        purpose: cleanPurpose,
        pjName: cleanPjName,
        totalPrice: Number(created?.totalPrice ?? grandTotalPrice),
        organizationId: activeQuickWorkspace.id,
        organizationName: activeQuickWorkspace.name,
        organizationShortName: activeQuickWorkspace.shortName,
        organizationSlug: activeQuickWorkspace.slug,
        roomId: activeQuickRoom.id,
        roomName: activeQuickRoom.name,
      };

      setBookingsList((prev) => [...prev, addedBooking]);
      setSelectedDate(quickDate);
      setBookingSuccess({
        invoiceNumber: created?.invoiceNumber,
        workspaceName: activeQuickWorkspace.name,
        roomName: activeQuickRoom.name,
        title: cleanTitle,
        date: quickDate,
        timeRange: `${quickStartTime} - ${quickEndTime} WIB`,
        durationHours,
        pjName: cleanPjName,
        pjContact: cleanContact,
        purpose: cleanPurpose,
        paymentMethod: quickPaymentMethod,
        basePrice: totalRentalPrice,
        addonPrice: addonTotalPrice,
        totalPrice: Number(created?.totalPrice ?? grandTotalPrice),
        items: selectedQuickItems,
      });
      setQuickEventTitle("");
      setQuickPurpose("");
      setQuickFacilityQtys({});
      router.refresh();
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memproses booking.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDayBookings = useMemo(
    () =>
      filteredBookings
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [filteredBookings, selectedDate],
  );

  const sortedLogBookings = useMemo(
    () =>
      [...filteredBookings].sort(
        (a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime),
      ),
    [filteredBookings],
  );

  const displayedMonthLabel = `${MONTH_NAMES[monthCursor.month]} ${monthCursor.year}`;
  const validEndTimes = END_TIME_OPTIONS.filter((t) => toMinutes(t) > startMinutes);

  return (
    <main className="flex-1 w-full py-6 sm:py-8 space-y-6">
      <div className="mx-auto w-full max-w-[1340px] px-4 sm:px-8 space-y-6">
        {/* 1. HERO GAMBAR KALENDER KETERSEDIAAN WORKSPACE */}
        <section
          aria-label="Kalender Ketersediaan Workspace"
          className="relative min-h-[260px] sm:min-h-[320px] lg:min-h-[360px] w-full overflow-hidden rounded-[28px] bg-[#1C1C1C] shadow-[0_16px_44px_rgba(0,0,0,0.14)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] flex flex-col justify-end"
        >
          <ParallaxLayer
            speed={-0.08}
            maxOffset={40}
            className="pointer-events-none absolute -inset-6"
          >
            <Image
              src="/images/workspaces/hero-atrium.webp"
              alt="Ruang workspace terang dan tertata rapi"
              fill
              priority
              sizes="(max-width: 1340px) 100vw, 1340px"
              className="object-cover object-center brightness-90"
            />
          </ParallaxLayer>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#151515]/92 via-[#1C1C1C]/55 to-[#151515]/25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#151515]/75 via-[#151515]/25 to-transparent"
          />

          <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-2xl text-left">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.1]">
              Kalender Ketersediaan Workspace
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/85 leading-relaxed max-w-[60ch]">
              Pantau slot jam kosong dan terisi di seluruh ruangan mitra VeteranSpace serta kunci jadwal secara langsung.
            </p>
          </div>
        </section>

        {/* 2. CARD UTAMA DI BAWAH PAS (MINIMAL SHAPE NESTING, TANPA GARIS) */}
        <section
          aria-label="Workspace Kalender, Buku Log, dan Booking Cepat"
          className="rounded-[28px] bg-surface p-5 sm:p-7 lg:p-8 shadow-[0_14px_42px_rgba(0,0,0,0.07)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] space-y-7"
        >
          {/* BAR ATAS CARD: Kiri = Kalender & Buku Log (dengan icon) | Kanan = Search bar (dengan icon) */}
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex w-full flex-nowrap items-center gap-1 sm:gap-2.5 md:w-auto">
              <button
                type="button"
                onClick={() => setMainTab("kalender")}
                className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1 px-2 py-2.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
                  mainTab === "kalender"
                    ? "bg-[#1C1C1C] text-white shadow-[0_6px_18px_rgba(0,0,0,0.2)] dark:bg-[#FFBA00] dark:text-[#242424]"
                    : "bg-surface-muted text-muted hover:text-foreground hover:bg-[#8A8A8A]/18"
                }`}
              >
                <svg
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span>Kalender</span>
              </button>

              <button
                type="button"
                onClick={() => setMainTab("bukulog")}
                className={`relative inline-flex min-w-0 flex-1 items-center justify-center gap-1 px-2 py-2.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
                  mainTab === "bukulog"
                    ? "bg-[#1C1C1C] text-white shadow-[0_6px_18px_rgba(0,0,0,0.2)] dark:bg-[#FFBA00] dark:text-[#242424]"
                    : "bg-surface-muted text-muted hover:text-foreground hover:bg-[#8A8A8A]/18"
                }`}
              >
                <svg
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                  />
                </svg>
                <span>Buku Log</span>
                <span className="absolute -right-2 -top-2 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-[#FFBA00] px-1.5 text-[10px] font-bold text-[#1C1C1C] shadow-[0_3px_8px_rgba(255,186,0,0.3)] ring-2 ring-surface">
                  {filteredBookings.length}
                </span>
              </button>
              <button
                type="button"
                aria-label="Booking cepat"
                title="Booking Cepat"
                onClick={() => {
                  setBookingError(null);
                  setBookingSuccess(null);
                  setShowQuickBooking(true);
                }}
                className="inline-flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full bg-[#FFBA00] px-2 py-2.5 text-[11px] font-semibold text-[#1C1C1C] shadow-[0_4px_12px_rgba(255,186,0,0.22)] transition-colors hover:bg-[#FFD04D] cursor-pointer sm:flex-none sm:gap-2 sm:px-4 sm:text-xs"
              >
                <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                </svg>
                <span>Booking</span>
              </button>
            </div>

            {/* Search Bar di sisi kanan */}
            <div className="relative w-full md:w-80 lg:w-96">
              <svg
                aria-hidden="true"
                className={`w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none ${searchQuery ? "text-[#FFBA00]" : "text-[#8A8A8A]"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Cari kegiatan, ruang, mitra, atau peminjam"
                placeholder="Cari event, mitra, ruang, atau peminjam..."
                className="w-full rounded-full bg-white dark:bg-surface-muted pl-10 pr-16 py-2.5 text-sm text-foreground placeholder:text-muted/75 calendar-focus-visible focus:outline-none focus:ring-0 focus:shadow-[0_2px_10px_rgba(255,186,0,0.28)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* KONTEN 2 KOLOM LANGSUNG DI ATAS CARD UTAMA (TANPA PEMBUNGKUS BERLAPIS) */}
          <div
            className={`grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 ${
              mainTab === "bukulog" ? "lg:items-stretch" : "items-start"
            }`}
          >
            {/* KOLOM KIRI: Panduan Pinjaman & Mitra Workspace */}
            <aside className="lg:col-span-2 space-y-6">
              {/* 1. Panduan Pinjaman (Flat, langsung di atas surface) */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setGuidanceOpen((v) => !v)}
                  aria-expanded={guidanceOpen}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground group-hover:text-accent transition-colors">
                    Panduan Pinjaman
                  </span>

                </button>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-3 py-1 border-b border-[#FFBA00]/40 pb-2">
                    <p className="text-xs leading-relaxed text-muted">
                      Buka <strong className="text-foreground">08:00</strong> · Tutup <strong className="text-foreground">20:00</strong>
                    </p>
                  </div>
                </div>

                {guidanceOpen && (
                  <div className="space-y-2.5">
                    <ul className="space-y-2">
                      {GUIDANCE_ITEMS.map((item) => (
                        <li key={item.number} className="flex items-start gap-2.5">
                          <span className="text-xs font-bold font-mono text-[#8A8A8A] dark:text-[#8A8A8A] underline decoration-[#FFBA00] decoration-2 underline-offset-4 shrink-0 pt-0.5">
                            {item.number}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground leading-snug">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-muted leading-snug">
                              {item.description}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* 2. Mitra Workspace (Tanpa Foto, Daftar Ringkas Bersih) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Mitra Workspace
                  </span>
                  <button
                    type="button"
                    onClick={toggleAllWorkspaces}
                    className="text-[11px] font-semibold text-[#FFBA00] dark:text-[#FFBA00] hover:text-[#1C1C1C] dark:hover:text-white hover:underline transition-colors cursor-pointer"
                  >
                    Semua
                  </button>
                </div> 

                <div className="space-y-1">
                  {workspaces.map((ws) => {
                    const checked = checkedWorkspaceIds.includes(ws.id);
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => toggleWorkspaceChecked(ws.id)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left text-xs transition-colors hover:bg-surface-muted cursor-pointer"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${checked ? "border-[#FFBA00] bg-[#FFBA00] text-[#1C1C1C]" : "border-[#737373] bg-[#F5F5F5] text-transparent dark:border-[#A3A3A3] dark:bg-[#2A2A2A]"}`}>
                            <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                          </span>
                          <span className="truncate">{ws.shortName}</span>
                        </span>
                        <span className="text-[11px] text-muted shrink-0">{ws.rooms.length} ruang</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* KOLOM TENGAH: Kalender (Langsung di atas surface) ATAU Buku Log */}
            <div
              className={`lg:col-span-10 space-y-5 ${
                mainTab === "bukulog" ? "flex flex-col min-h-0" : ""
              }`}
            >
              {mainTab === "kalender" ? (
                <>
                  {/* Header Kalender Tengah: Kiri = [<] Nama Bulan [>] (rata kiri dengan tanggalan) | Kanan = Harian / Mingguan / Bulanan */}
                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                                      <div className="flex items-center justify-center gap-2 sm:justify-start">
                      <button
                        type="button"
                        onClick={() => shiftMonthOrPeriod(-1)}
                        aria-label="Periode sebelumnya"
                        className="w-8 h-8 rounded-full bg-surface-muted text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] flex items-center justify-center transition-colors duration-200 ease-out cursor-pointer"
                      >
                        <svg
                          aria-hidden="true"
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.2}
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>

                      <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight min-w-[130px] text-center">
                        {displayedMonthLabel}
                      </h2>

                      <button
                        type="button"
                        onClick={() => shiftMonthOrPeriod(1)}
                        aria-label="Periode berikutnya"
                        className="w-8 h-8 rounded-full bg-surface-muted text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] flex items-center justify-center transition-colors duration-200 ease-out cursor-pointer"
                      >
                        <svg
                          aria-hidden="true"
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.2}
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>

                    {/* Opsi Harian, Mingguan, Bulanan (Tanpa Pembungkus Tambahan) */}
                    <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-end">
                                          {(
                        [
                          { id: "harian", label: "Harian" },
                          { id: "mingguan", label: "Mingguan" },
                          { id: "bulanan", label: "Bulanan" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCalendarMode(opt.id)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-300 ease-out cursor-pointer ${
                            calendarMode === opt.id
                              ? "bg-[#FFBA00] text-[#1C1C1C]"
                              : "text-muted hover:text-foreground hover:bg-surface-muted"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* VIEW 1: BULANAN */}
                  {calendarMode === "bulanan" && (
                    <>
                    <div className="hidden sm:block space-y-2">
                      <div className="grid grid-cols-7 gap-0.5 text-center sm:gap-1.5">
                        {DAY_HEADERS.map((dayName) => (
                          <div
                            key={dayName}
                            className="truncate py-1 text-[9px] font-bold uppercase tracking-wider text-muted sm:text-[11px]"
                          >
                            {dayName}
                          </div>
                        ))}
                      </div>

                      <div className="grid w-full grid-cols-7 gap-0.5">
                        {monthGrid.map((cell) => {
                          const cellItems = filteredBookings.filter((b) => b.date === cell.iso);
                          const isSelected = cell.iso === selectedDate;
                          const isToday = cell.iso === todayIso;

                          return (
                            <button
                              key={cell.iso}
                              type="button"
                              onClick={() => handleSelectDateFromCalendar(cell.iso)}
                              className={`calendar-cell h-[76px] overflow-hidden p-1 rounded-lg border flex flex-col items-start justify-between text-left transition-all duration-300 ease-out cursor-pointer group sm:h-auto sm:min-h-[92px] sm:rounded-[4px] sm:p-1.5 ${
                                isSelected
                                  ? "border-[#1C1C1C] bg-gradient-to-br from-[#1C1C1C] via-[#333333] to-[#4A4A4A] text-white shadow-[0_8px_20px_rgba(0,0,0,0.2)] dark:border-white dark:from-white dark:via-[#F3F4F6] dark:to-[#E5E7EB] dark:text-[#1C1C1C] dark:ring-2 dark:ring-white/85 dark:shadow-[0_10px_24px_rgba(255,255,255,0.18)]"
                                  : cell.inMonth
                                  ? "border-[#E5E5E5] dark:border-[#3A3A3A]/40 bg-white dark:bg-[#2A2A2A] text-foreground dark:text-white shadow-[0_3px_10px_rgba(0,0,0,0.10)] dark:shadow-[0_3px_12px_rgba(0,0,0,0.22)] hover:bg-[#F0F0F0] dark:hover:bg-[#3A3A3A]"
                                  : "border-[#E5E5E5] dark:border-[#3A3A3A]/40 bg-surface-muted/35 dark:bg-[#1C1C1C] text-muted/55 dark:text-[#A3A3A3] hover:bg-surface-muted/55 dark:hover:bg-[#303030]"
                              }`}
                            >
                              <div className="w-full flex items-center justify-between">
                                <span
                                  className={`w-7 h-7 rounded-full text-xs font-mono font-bold flex items-center justify-center transition-all duration-500 ease-out ${
                                    isToday
                                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                                      : isSelected
                                      ? "text-white dark:text-[#1C1C1C]"
                                      : !cell.inMonth
                                      ? "text-[#A3A3A3] dark:text-[#A3A3A3]"
                                      : "text-[#FFBA00]"
                                  }`}
                                >
                                  {cell.dayNumber}
                                </span>
                              </div>
                              <div className="mt-2 w-full space-y-1">
                                {cellItems.slice(0, 3).map((booking) => (
                                  <span
                                    key={booking.id}
                                    onClick={(event) => { event.stopPropagation(); setInspectBooking(booking); }}
                                    className={`block w-full truncate rounded-md border-l-2 px-1.5 py-1 text-[9px] font-semibold text-[#1C1C1C] dark:text-white ${booking.organizationShortName?.toLowerCase().includes("sinergi") ? "border-[#D86A98] bg-[#F1C6D8] dark:border-[#9A5576] dark:bg-[#4A293A]" : "border-[#4C9AC4] bg-[#C4E2F0] dark:border-[#397A9B] dark:bg-[#203B49]"}`}
                                  >
                                    <span className="block truncate">{booking.startTime} {booking.organizationShortName || booking.organizationName}</span>
                                  </span>
                                ))}
                                {cellItems.length > 3 && <span className={`block text-[9px] font-semibold ${isSelected ? "text-white/90 dark:text-[#1C1C1C]" : "text-[#1C1C1C] dark:text-[#FFBA00]"}`}>+{cellItems.length - 3} jadwal</span>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-4 rounded-2xl border border-[#FFBA00]/20 bg-gradient-to-b from-[#FFBA00]/[0.04] to-transparent p-3 sm:hidden">
                                          <div className="grid grid-cols-7 rounded-xl border border-line/70 bg-surface-muted/60 py-2 text-center">
                                            {DAY_HEADERS.map((dayName) => <div key={dayName} className="text-[10px] font-bold uppercase tracking-wide text-[#A87800] dark:text-[#FFCA3A]">{dayName.slice(0, 2)}</div>)}
                        {monthGrid.map((cell) => {
                          const cellItems = filteredBookings.filter((booking) => booking.date === cell.iso);
                          const isSelected = cell.iso === selectedDate;
                          return (
                            <button key={cell.iso} type="button" onClick={() => handleSelectDateFromCalendar(cell.iso)} aria-label={`${cell.dayNumber}, ${cellItems.length} jadwal`} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border transition-all ${isSelected ? "border-[#FFBA00] bg-[#FFBA00]/15 shadow-[0_4px_12px_rgba(255,186,0,0.18)]" : cellItems.length ? "border-[#4C9AC4]/60 bg-surface shadow-[0_2px_8px_rgba(76,154,196,0.08)] hover:border-[#4C9AC4]" : "border-[#D4D4D4] bg-surface/50 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#FFBA00]/65 hover:bg-surface-muted dark:border-[#525252]"}`}>
                              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${isSelected ? "bg-[#FFBA00] text-[#1C1C1C] shadow-[0_3px_8px_rgba(255,186,0,0.35)]" : cell.inMonth ? "text-foreground" : "text-muted/45"}`}>{cell.dayNumber}</span>
                              <span className="flex h-1.5 items-center gap-0.5">{cellItems.slice(0, 3).map((booking) => <i key={booking.id} className={`h-1 w-1 rounded-full ${booking.organizationShortName?.toLowerCase().includes("sinergi") ? "bg-[#D86A98]" : "bg-[#4C9AC4]"}`} />)}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="rounded-2xl border border-line/70 bg-surface/70 p-3 shadow-[0_4px_14px_rgba(0,0,0,0.04)]">
                                              <div className="mb-3 flex items-center gap-2 border-b border-[#FFBA00]/35 pb-2">
                                                <span className="h-2 w-2 rounded-full bg-[#FFBA00] shadow-[0_0_0_4px_rgba(255,186,0,0.15)]" />
                                                <p className="text-xs font-bold text-foreground">{formatReadableDate(selectedDate)}</p>
                                              </div>
                        {filteredBookings.filter((booking) => booking.date === selectedDate).length ? (
                          <div className="space-y-2">{filteredBookings.filter((booking) => booking.date === selectedDate).map((booking, index) => <div key={booking.id} className="calendar-agenda-card rounded-2xl px-4 py-3.5 text-left"><button type="button" onClick={() => setInspectBooking(booking)} className="group flex w-full items-start gap-2.5 text-left text-xs text-white transition-colors"><span className="shrink-0 pt-0.5 font-mono text-xs font-bold text-white underline decoration-[#FFBA00] decoration-2 underline-offset-4">{index + 1}</span><span className="min-w-0 flex-1 space-y-0.5"><span className="block font-bold">{booking.title}</span><span className="block text-[11px] text-white/75">Mitra: {booking.organizationShortName || booking.organizationName}</span><span className="block text-[11px] text-white/75">Ruangan: {booking.roomName}</span><span className="block text-[11px] text-white/75">Jam: <span className="font-mono font-semibold text-[#FFBA00]">{booking.startTime} - {booking.endTime}</span></span></span><span className="detail-link shrink-0 pt-0.5 text-[11px] font-semibold text-[#FFBA00]">Cek detail</span></button></div>)}</div>
                          ) : <p className="rounded-xl bg-surface-muted px-3 py-3 text-center text-xs text-muted">Tidak ada jadwal pada tanggal ini.</p>}
                      </div>
                    </div>
                    </>
                  )}

                  {/* VIEW 2: MINGGUAN */}
                  {calendarMode === "mingguan" && (
                    <>
                    <div className="hidden sm:block space-y-2">
                      <div className="grid grid-cols-7 gap-0.5 text-center sm:gap-1.5">
                        {DAY_HEADERS.map((dayName) => (
                          <div key={dayName} className="truncate py-1 text-[9px] font-bold uppercase tracking-wider text-muted sm:text-[11px]">
                            {dayName}
                          </div>
                        ))}
                      </div>
                      <div className="grid w-full grid-cols-7 gap-0.5">
                        {weekDates.map((iso) => {
                          const cellItems = filteredBookings.filter((b) => b.date === iso);
                          const isSelected = iso === selectedDate;
                          const [, , dayNumber] = iso.split("-").map(Number);
                          return (
                            <button key={iso} type="button" onClick={() => handleSelectDateFromCalendar(iso)}
                              className={`calendar-cell h-[76px] overflow-hidden p-1 rounded-lg border flex flex-col items-start text-left transition-all duration-300 ease-out cursor-pointer sm:h-auto sm:min-h-[120px] sm:rounded-[4px] sm:p-1.5 ${isSelected ? "border-[#1C1C1C] bg-gradient-to-br from-[#1C1C1C] via-[#333333] to-[#4A4A4A] text-white shadow-[0_8px_20px_rgba(0,0,0,0.2)] dark:border-white dark:from-white dark:via-[#F3F4F6] dark:to-[#E5E7EB] dark:text-[#1C1C1C] dark:ring-2 dark:ring-white/85" : "border-[#E5E5E5] dark:border-[#3A3A3A]/40 bg-white dark:bg-[#2A2A2A] text-foreground dark:text-white shadow-[0_3px_10px_rgba(0,0,0,0.10)] dark:shadow-[0_3px_12px_rgba(0,0,0,0.22)] hover:bg-[#F0F0F0] dark:hover:bg-[#3A3A3A]"}`}>
                              <div className="flex w-full items-center justify-start">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${isSelected ? "bg-[#FFBA00] text-[#1C1C1C]" : "text-[#1C1C1C] dark:text-[#FFBA00]"}`}>{dayNumber}</span>
                              </div>
                              <div className="mt-2 w-full space-y-1">
                                {cellItems.slice(0, 3).map((b) => (
                                  <span key={b.id} onClick={(e) => { e.stopPropagation(); setInspectBooking(b); }} className={`block truncate rounded-md border-l-2 px-1.5 py-1 text-[9px] font-semibold text-[#1C1C1C] dark:text-white ${b.organizationShortName?.toLowerCase().includes("sinergi") ? "border-[#D86A98] bg-[#F1C6D8] dark:border-[#9A5576] dark:bg-[#4A293A]" : "border-[#4C9AC4] bg-[#C4E2F0] dark:border-[#397A9B] dark:bg-[#203B49]"}`}>{b.title}<span className="block text-[8px] font-mono font-normal opacity-70">◷ {b.startTime}</span></span>
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-3 sm:hidden">
                      {weekDates.map((iso) => {
                        const [, , dayNumber] = iso.split("-").map(Number);
                        const items = filteredBookings.filter((booking) => booking.date === iso);
                        const date = new Date(`${iso}T12:00:00`);
                        const label = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(date);
                        return (
                          <div key={iso} className={`rounded-2xl border p-3 shadow-[0_4px_14px_rgba(0,0,0,0.04)] transition-colors ${iso === selectedDate ? "border-[#FFBA00] bg-gradient-to-br from-[#FFBA00]/15 to-[#FFBA00]/5 shadow-[0_6px_18px_rgba(255,186,0,0.14)]" : "border-line/80 bg-surface hover:border-[#FFBA00]/45"}`}>
                            <button type="button" onClick={() => handleSelectDateFromCalendar(iso)} className="mb-2 flex w-full items-center justify-between text-left">
                              <span className="text-sm font-semibold capitalize text-foreground">{label}</span>
                              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FFBA00]/45 bg-[#FFBA00]/10 text-sm font-bold text-foreground shadow-[0_3px_8px_rgba(255,186,0,0.12)]">{dayNumber}</span>
                            </button>
                            {items.length ? <div className="space-y-2">{items.map((booking, index) => <div key={booking.id} className="calendar-agenda-card rounded-2xl px-4 py-3.5 text-left"><button type="button" onClick={() => setInspectBooking(booking)} className="group flex w-full items-start gap-2.5 text-left text-xs text-white transition-colors"><span className="shrink-0 pt-0.5 font-mono text-xs font-bold text-white underline decoration-[#FFBA00] decoration-2 underline-offset-4">{index + 1}</span><span className="min-w-0 flex-1 space-y-0.5"><span className="block font-bold">{booking.title}</span><span className="block text-[11px] text-white/75">Mitra: {booking.organizationShortName || booking.organizationName}</span><span className="block text-[11px] text-white/75">Ruangan: {booking.roomName}</span><span className="block text-[11px] text-white/75">Jam: <span className="font-mono font-semibold text-[#FFBA00]">{booking.startTime} - {booking.endTime}</span></span></span><span className="detail-link shrink-0 pt-0.5 text-[11px] font-semibold text-[#FFBA00]">Cek detail</span></button></div>)}</div> : <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-xs text-muted">Belum ada jadwal</p>}
                          </div>
                        );
                      })}
                    </div>
                    </>
                  )}

                  {/* VIEW 3: HARIAN (Disusun ke bawah agar tulisan tidak keluar shape & tanpa panah pada "Pilih jam ini") */}
                  {calendarMode === "harian" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">
                          {formatReadableDate(selectedDate)}
                        </span>
                        <span className="text-[11px] text-muted">
                          Klik jam tersedia untuk mengisi Booking Cepat
                        </span>
                      </div>

                      <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
                        {selectedDayBookings.length > 0 ? (
                          <div className="space-y-2.5">
                            {selectedDayBookings.map((b, index) => (
                              <div key={b.id} className="calendar-agenda-card rounded-2xl px-4 py-3.5 text-left">
                                <button type="button" onClick={() => setInspectBooking(b)} className="group w-full flex items-start gap-2.5 text-left text-xs text-white transition-colors cursor-pointer">
                                  <span className="text-xs font-bold font-mono text-white underline decoration-[#FFBA00] decoration-2 underline-offset-4 shrink-0 pt-0.5">{index + 1}</span>
                                  <span className="min-w-0 flex-1 space-y-0.5">
                                    <span className="block font-bold">{b.title}</span>
                                    <span className="block text-[11px] text-white/75">Mitra: {b.organizationShortName || b.organizationName}</span>
                                    <span className="block text-[11px] text-white/75">Ruangan: {b.roomName}</span>
                                    <span className="block text-[11px] text-white/75">Jam: <span className="font-mono font-semibold text-[#FFBA00]">{b.startTime} - {b.endTime}</span></span>
                                  </span>
                                  <span className="detail-link shrink-0 pt-0.5 text-[11px] font-semibold text-[#FFBA00]">Cek detail</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-2xl bg-white dark:bg-[#242424] px-4 py-8 text-center text-xs text-muted">Tidak ada jadwal terisi pada tanggal ini.</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Agenda detail di bawah kalender dihapus; detail jadwal tampil langsung di dalam sel. */}
                </>
              ) : (
                /* VIEW BUKU LOG (Scroll memanjang penuh sampai ujung bawah card) */
                <div className="flex flex-col flex-1 min-h-0 space-y-4">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-foreground">
                        Buku Log Peminjaman
                      </h2>
                      <p className="text-xs text-muted">
                        Riwayat pemesanan terjadwal dan selesai
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#FFBA00] dark:text-[#FFBA00]">
                      {sortedLogBookings.length} entri
                    </span>
                  </div>

                  {sortedLogBookings.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2.5">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 72 56"
                        className="w-16 h-12 mx-auto"
                        fill="none"
                      >
                        <rect x="8" y="6" width="56" height="44" rx="10" fill="#8A8A8A" fillOpacity="0.16" />
                        <rect x="18" y="18" width="36" height="5" rx="2.5" fill="#8A8A8A" fillOpacity="0.45" />
                        <rect x="18" y="29" width="24" height="5" rx="2.5" fill="#BB8A52" fillOpacity="0.45" />
                      </svg>
                      <p className="text-sm font-semibold text-foreground">
                        Belum ada catatan log yang cocok
                      </p>
                      <p className="text-xs text-muted">
                        Ubah kata kunci pencarian atau filter di sisi kiri.
                      </p>
                    </div>
                  ) : (
                    <div className="relative flex-1 min-h-[380px] lg:min-h-0 -mb-5 sm:-mb-7 lg:-mb-8">
                      <div className="max-h-[65vh] lg:max-h-none lg:absolute lg:inset-0 overflow-y-auto no-scrollbar pr-1 pb-5 sm:pb-7 lg:pb-8 space-y-2">
                        {sortedLogBookings.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setInspectBooking(b)}
                          className="w-full rounded-2xl bg-surface-muted/55 p-3.5 text-left hover:bg-[#8A8A8A]/14 shadow-[0_2px_7px_rgba(0,0,0,0.07)] transition-colors space-y-1.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[11px] font-semibold text-[#8A8A8A] dark:text-[#FFBA00] block">
                                {b.organizationShortName || b.organizationName}
                              </span>
                              <h3 className="text-sm font-bold text-foreground break-words mt-0.5">
                                {b.title}
                              </h3>
                              <p className="text-xs text-muted">Ruangan: {b.roomName}</p>
                            </div>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                b.status === "SELESAI"
                                  ? "text-[#8A8A8A]"
                                  : "text-[#FFBA00] dark:text-[#FFBA00]"
                              }`}
                            >
                              {b.status === "SELESAI" ? "Selesai" : "Dijadwalkan"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                            <span className="w-full space-y-1">
                              <span className="block">Tanggal: {formatReadableDate(b.date)}</span>
                              {b.pjName ? (
                                <span className="block">PJ: {b.pjName}</span>
                              ) : (
                                <span className="block">Pemesan lain</span>
                              )}
                            </span>
                          </div>
                        </button>
                      ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Booking cepat dibuka melalui tombol plus di bar atas. */}
            {showQuickBooking && (
              <div
                className={`fixed inset-0 z-50 bg-black/55 backdrop-blur-sm ${
                  bookingSuccess
                    ? "overflow-y-auto no-scrollbar pt-24 pb-8 px-4 sm:px-6 flex items-start justify-center"
                    : "flex items-center justify-center pt-20 sm:pt-24 pb-6 px-4"
                }`}
                role="dialog"
                aria-modal="true"
                aria-label="Booking cepat"
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setShowQuickBooking(false);
                    setBookingSuccess(null);
                  }
                }}
              >
                <aside className={`w-full max-w-4xl ${bookingSuccess ? "my-auto" : ""}`}>
                  {bookingSuccess ? (
                    /* STRUK PEMINJAMAN & E-TIKET RESMI (TANPA SCROLL INTERNAL) */
                    <div className="relative rounded-[24px] bg-surface p-5 shadow-2xl sm:p-7 space-y-5">
                      <button
                        type="button"
                        aria-label="Tutup struk peminjaman"
                        onClick={() => {
                          setShowQuickBooking(false);
                          setBookingSuccess(null);
                        }}
                        className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-lg font-semibold leading-none text-muted hover:text-foreground cursor-pointer"
                      >
                        <span aria-hidden="true">×</span>
                      </button>

                      <div className="text-center space-y-2 pt-1">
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
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-status-done bg-status-done/10 px-3 py-1 rounded-full border border-status-done/25">
                          Pembayaran Terkonfirmasi · Jadwal Terkunci
                        </span>
                        <h2 className="text-xl font-bold text-foreground">
                          Struk Peminjaman Workspace
                        </h2>
                        <p className="text-xs text-muted">
                          Pesanan Anda sudah masuk ke sistem dan jadwal otomatis terkunci.
                        </p>
                      </div>

                      <div className="p-4 sm:p-5 rounded-[20px] bg-background border border-line space-y-4 text-xs">
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                          <div>
                            <span className="text-[11px] text-muted block">No. Invoice</span>
                            <span className="font-mono font-bold text-sm text-[#FFBA00]">
                              {bookingSuccess.invoiceNumber || "INV-VETERANSPACE"}
                            </span>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-status-done/10 text-status-done font-bold border border-status-done/25">
                            LUNAS
                          </span>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                          <div>
                            <dt className="text-[11px] text-muted">Mitra Workspace</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {bookingSuccess.workspaceName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Ruangan</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {bookingSuccess.roomName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Tanggal Pemakaian</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {formatReadableDate(bookingSuccess.date)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Jam Mulai – Selesai</dt>
                            <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums">
                              {bookingSuccess.timeRange}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Nama Event</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {bookingSuccess.title}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Nama Peminjam</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {bookingSuccess.pjName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">No. WhatsApp Peminjam</dt>
                            <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums">
                              {bookingSuccess.pjContact}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted">Metode Pembayaran</dt>
                            <dd className="font-semibold text-foreground mt-0.5">
                              {formatPaymentLabel(bookingSuccess.paymentMethod)}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="text-[11px] text-muted">Keperluan</dt>
                            <dd className="font-medium text-foreground mt-0.5">
                              {bookingSuccess.purpose}
                            </dd>
                          </div>
                        </dl>

                        <div className="pt-3 border-t border-line space-y-1.5 tabular-nums text-xs">
                          <div className="flex justify-between text-muted">
                            <span>Sewa Ruangan ({bookingSuccess.durationHours} jam)</span>
                            <span className="font-mono">{formatRupiah(bookingSuccess.basePrice)}</span>
                          </div>
                          {bookingSuccess.items.map((item) => (
                            <div key={item.id} className="flex justify-between text-muted">
                              <span>
                                {item.quantity}x {item.name}
                              </span>
                              <span className="font-mono">{formatRupiah(item.lineTotal)}</span>
                            </div>
                          ))}
                          <div className="flex justify-between pt-2 border-t border-line font-bold text-sm text-foreground">
                            <span>Total Terbayar</span>
                            <span className="font-mono text-[#FFBA00]">
                              {formatRupiah(bookingSuccess.totalPrice)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        {(() => {
                          const exportData: ReceiptExportData = {
                            invoiceNumber: bookingSuccess.invoiceNumber || "INV-VETERANSPACE",
                            workspaceName: bookingSuccess.workspaceName,
                            roomName: bookingSuccess.roomName,
                            title: bookingSuccess.title,
                            date: formatReadableDate(bookingSuccess.date),
                            timeRange: bookingSuccess.timeRange,
                            durationLabel: `${bookingSuccess.durationHours} jam`,
                            customerName: bookingSuccess.pjName,
                            customerPhone: bookingSuccess.pjContact,
                            paymentMethodLabel: formatPaymentLabel(bookingSuccess.paymentMethod),
                            statusLabel: "LUNAS",
                            basePrice: bookingSuccess.basePrice,
                            items: bookingSuccess.items,
                            totalPrice: bookingSuccess.totalPrice,
                          };
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => downloadReceiptAsJpg(exportData)}
                                className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-semibold text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] transition-colors cursor-pointer"
                              >
                                Download JPG
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadReceiptAsPdf(exportData)}
                                className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-semibold text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] transition-colors cursor-pointer"
                              >
                                Download PDF
                              </button>
                            </>
                          );
                        })()}
                        <Link
                          href="/profile"
                          className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#FFBA00] px-5 py-2.5 text-xs font-bold text-[#1C1C1C] hover:bg-[#FFD04D] transition-colors"
                        >
                          Lihat di Profil &amp; E-Tiket
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setBookingSuccess(null);
                            setBookingError(null);
                          }}
                          className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-background px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                        >
                          Pesan Jadwal Lain
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowQuickBooking(false);
                            setBookingSuccess(null);
                          }}
                          className="inline-flex min-h-10 items-center justify-center rounded-full border border-line bg-surface-muted px-4 py-2.5 text-xs font-semibold text-muted hover:text-foreground transition-colors cursor-pointer"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitQuickBooking}
                      className="relative max-h-[calc(100dvh-7.5rem)] sm:max-h-[calc(100dvh-8.5rem)] overflow-y-auto no-scrollbar rounded-[24px] bg-surface p-4 shadow-2xl sm:p-5 space-y-3.5"
                    >
                      <button
                        type="button"
                        aria-label="Tutup booking cepat"
                        onClick={() => setShowQuickBooking(false)}
                        className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-lg font-semibold leading-none text-muted hover:text-foreground cursor-pointer"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFBA00] dark:text-[#FFBA00] block">
                    Booking Cepat
                  </span>
                  <h2 className="text-base font-bold text-foreground">
                    Kunci Jadwal &amp; Bayar Langsung
                  </h2>
                </div>

                {/* Preview Gambar Ruangan & Info Mitra */}
                <div className="relative h-24 w-full overflow-hidden rounded-[14px] bg-[#1C1C1C]">
                  <img
                    src={roomPreviewSrc}
                    alt={activeQuickRoom?.name || "Ruang workspace"}
                    className="h-full w-full object-cover transition-transform duration-500"
                    onError={() => setFailedImageUrl(rawRoomPreviewSrc)}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#151515]/90 via-[#1C1C1C]/35 to-transparent"
                  />
                  <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#FFBA00] text-[#1C1C1C] text-[10px] font-bold">
                        {activeQuickWorkspace?.shortName || "Mitra"}
                      </span>
                      <p className="text-sm font-bold truncate mt-1">
                        {activeQuickRoom?.name || "Pilih Ruangan"}
                      </p>
                      <p className="text-[11px] text-white/80">
                        Kapasitas {activeQuickRoom?.capacity ?? 0} org
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-[10px] text-white/75">Tarif/jam</span>
                      <span className="font-mono text-xs font-bold text-[#FFBA00]">
                        {formatRupiah(pricePerHour)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mitra & Pilih Ruangan dengan dropdown foto */}
                <div ref={quickDropdownWrapRef} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <span className="block text-xs font-semibold text-foreground mb-1">
                      Mitra Workspace
                    </span>
                    <button
                      id="quick-mitra"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={openQuickDropdown === "mitra"}
                      onClick={() =>
                        setOpenQuickDropdown((prev) => (prev === "mitra" ? null : "mitra"))
                      }
                      className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3 py-2 text-left shadow-[0_2px_8px_rgba(0,0,0,0.08)] hover:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={
                            activeQuickWorkspace?.imageUrl ||
                            activeQuickWorkspace?.rooms[0]?.imageUrl ||
                            FALLBACK_ROOM_IMAGE
                          }
                          alt={activeQuickWorkspace?.shortName || "Mitra"}
                          className="h-9 w-9 rounded-lg object-cover shrink-0 border border-line bg-surface-muted"
                        />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-foreground truncate">
                            {activeQuickWorkspace?.shortName ?? "Pilih Mitra"}
                          </span>
                          <span className="block text-[11px] text-muted truncate">
                            {activeQuickWorkspace
                              ? `${activeQuickWorkspace.city} · ${activeQuickWorkspace.rooms.length} ruang`
                              : "Pilih lokasi workspace"}
                          </span>
                        </div>
                      </div>
                      <svg
                        aria-hidden="true"
                        className={`h-4 w-4 text-muted shrink-0 transition-transform duration-150 ${
                          openQuickDropdown === "mitra" ? "rotate-180 text-accent" : ""
                        }`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {openQuickDropdown === "mitra" && (
                      <div
                        role="listbox"
                        aria-label="Daftar Mitra Workspace"
                        className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-64 overflow-y-auto no-scrollbar rounded-2xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.28)] space-y-1"
                      >
                        {workspaces.map((ws) => {
                          const selected = ws.id === activeQuickWorkspace?.id;
                          const thumb =
                            ws.imageUrl || ws.rooms[0]?.imageUrl || FALLBACK_ROOM_IMAGE;
                          return (
                            <button
                              key={ws.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                handleQuickWorkspaceChange(ws.id);
                                setOpenQuickDropdown(null);
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 rounded-xl p-2 text-left transition-colors cursor-pointer ${
                                selected
                                  ? "bg-[#FFBA00]/15 border border-[#FFBA00]"
                                  : "border border-transparent hover:bg-surface-muted"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={thumb}
                                  alt={ws.name}
                                  className="h-11 w-11 rounded-lg object-cover shrink-0 border border-line bg-surface-muted"
                                />
                                <div className="min-w-0">
                                  <span className="block text-xs font-bold text-foreground truncate">
                                    {ws.shortName}
                                  </span>
                                  <span className="block text-[11px] text-muted truncate">
                                    {ws.name}
                                  </span>
                                  <span className="block text-[10px] font-medium text-[#B45309] dark:text-[#FFBA00] truncate">
                                    {ws.city} · {ws.rooms.length} ruang
                                  </span>
                                </div>
                              </div>
                              {selected && (
                                <span className="h-5 w-5 rounded-full bg-[#FFBA00] text-[#1C1C1C] flex items-center justify-center shrink-0">
                                  <svg
                                    aria-hidden="true"
                                    className="h-3 w-3"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={3}
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeQuickWorkspace && (
                      <p className="mt-1.5 text-[11px] text-muted leading-snug">
                        <span className="font-semibold text-foreground">{activeQuickWorkspace.name}</span> · Area{" "}
                        {activeQuickWorkspace.city}
                      </p>
                    )}
                  </div>

                  <div className="relative">
                    <span className="block text-xs font-semibold text-foreground mb-1">
                      Pilih Ruangan
                    </span>
                    <button
                      id="quick-room"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={openQuickDropdown === "room"}
                      onClick={() =>
                        setOpenQuickDropdown((prev) => (prev === "room" ? null : "room"))
                      }
                      className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3 py-2 text-left shadow-[0_2px_8px_rgba(0,0,0,0.08)] hover:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={
                            activeQuickRoom?.imageUrl ||
                            activeQuickWorkspace?.imageUrl ||
                            FALLBACK_ROOM_IMAGE
                          }
                          alt={activeQuickRoom?.name || "Ruangan"}
                          className="h-9 w-9 rounded-lg object-cover shrink-0 border border-line bg-surface-muted"
                        />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-foreground truncate">
                            {activeQuickRoom?.name ?? "Pilih Ruangan"}
                          </span>
                          <span className="block text-[11px] text-muted truncate font-mono tabular-nums">
                            {activeQuickRoom
                              ? `${activeQuickRoom.capacity} org · ${formatRupiah(activeQuickRoom.pricePerHour)}/jam`
                              : "Pilih tipe ruangan"}
                          </span>
                        </div>
                      </div>
                      <svg
                        aria-hidden="true"
                        className={`h-4 w-4 text-muted shrink-0 transition-transform duration-150 ${
                          openQuickDropdown === "room" ? "rotate-180 text-accent" : ""
                        }`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {openQuickDropdown === "room" && (
                      <div
                        role="listbox"
                        aria-label="Daftar Ruangan"
                        className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-64 overflow-y-auto no-scrollbar rounded-2xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.28)] space-y-1"
                      >
                        {quickRooms.map((r) => {
                          const selected = r.id === activeQuickRoom?.id;
                          const roomThumb =
                            r.imageUrl || activeQuickWorkspace?.imageUrl || FALLBACK_ROOM_IMAGE;
                          const roomAgendaCount = bookingsList.filter(
                            (b) =>
                              b.roomId === r.id &&
                              b.date === quickDate &&
                              b.status !== "DIBATALKAN",
                          ).length;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setQuickRoomId(r.id);
                                setBookingError(null);
                                setOpenQuickDropdown(null);
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 rounded-xl p-2 text-left transition-colors cursor-pointer ${
                                selected
                                  ? "bg-[#FFBA00]/15 border border-[#FFBA00]"
                                  : "border border-transparent hover:bg-surface-muted"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={roomThumb}
                                  alt={r.name}
                                  className="h-11 w-11 rounded-lg object-cover shrink-0 border border-line bg-surface-muted"
                                />
                                <div className="min-w-0">
                                  <span className="block text-xs font-bold text-foreground truncate">
                                    {r.name}
                                  </span>
                                  <span className="block text-[11px] text-muted truncate">
                                    {r.type} · {r.capacity} org · {r.openTime.replace(":", ".")}–
                                    {r.closeTime.replace(":", ".")}
                                  </span>
                                  <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-[#FFBA00] truncate">
                                    <span>{formatRupiah(r.pricePerHour)}/jam</span>
                                    <span className="text-muted">·</span>
                                    <span
                                      className={
                                        roomAgendaCount > 0
                                          ? "text-[#B45309] dark:text-[#FFBA00]"
                                          : "text-status-done"
                                      }
                                    >
                                      {roomAgendaCount > 0
                                        ? `${roomAgendaCount} terisi`
                                        : "Kosong tgl ini"}
                                    </span>
                                  </span>
                                </div>
                              </div>
                              {selected && (
                                <span className="h-5 w-5 rounded-full bg-[#FFBA00] text-[#1C1C1C] flex items-center justify-center shrink-0">
                                  <svg
                                    aria-hidden="true"
                                    className="h-3 w-3"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={3}
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeQuickRoom && (() => {
                      const roomBookedToday = bookingsList.filter(
                        (b) => b.roomId === activeQuickRoom.id && b.date === quickDate && b.status !== "DIBATALKAN"
                      ).length;
                      return (
                        <p className="mt-1.5 text-[11px] text-muted leading-snug">
                          Tipe {activeQuickRoom.type} · Jam {activeQuickRoom.openTime.replace(":", ".")}–
                          {activeQuickRoom.closeTime.replace(":", ".")} WIB ·{" "}
                          <span className={roomBookedToday > 0 ? "text-[#B45309] dark:text-[#FFBA00] font-semibold" : "text-status-done font-semibold"}>
                            {roomBookedToday > 0 ? `${roomBookedToday} agenda tgl dipilih` : "Belum ada agenda tgl dipilih"}
                          </span>
                        </p>
                      );
                    })()}
                  </div>
                </div>

                {/* Tanggal (Klik di mana saja langsung buka picker) */}
                <div>
                  <span className="block text-xs font-semibold text-foreground mb-1">
                    Tanggal Pemakaian
                  </span>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleOpenQuickDatePicker}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenQuickDatePicker();
                      }
                    }}
                    className="relative flex items-center justify-between gap-2 rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3.5 py-3 text-xs font-semibold text-foreground shadow-[0_2px_8px_rgba(0,0,0,0.08)] hover:bg-[#F0F0F0] dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        aria-hidden="true"
                        className="w-4 h-4 text-[#8A8A8A] dark:text-[#FFBA00] shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <span className="truncate">{formatReadableDate(quickDate)}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#FFBA00] dark:text-[#FFBA00] shrink-0">
                      Ubah
                    </span>
                    <input
                      ref={quickDateInputRef}
                      type="date"
                      value={quickDate}
                      min={todayIso}
                      onChange={(e) => {
                        if (e.target.value) {
                          setQuickDate(e.target.value);
                          setSelectedDate(e.target.value);
                          setBookingError(null);
                        }
                      }}
                      aria-label="Pilih tanggal booking cepat"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Jam Mulai & Jam Selesai (Simpel, 2 kolom dropdown rapi) */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="quick-start-time"
                      className="block text-xs font-semibold text-foreground mb-1"
                    >
                      Jam Mulai
                    </label>
                    <div className="relative">
                      <select
                        id="quick-start-time"
                        value={quickStartTime}
                        onChange={(e) => handleChooseStartTime(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] pl-3.5 pr-10 py-3 text-xs font-mono font-semibold text-foreground shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                      >
                        {START_TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                            {isStartHourBusy(t) ? " (Terisi)" : ""}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-end-time"
                      className="block text-xs font-semibold text-foreground mb-1"
                    >
                      Jam Selesai
                    </label>
                    <div className="relative">
                      <select
                        id="quick-end-time"
                        value={quickEndTime}
                        onChange={(e) => {
                          setQuickEndTime(e.target.value);
                          setBookingError(null);
                        }}
                        className="w-full appearance-none rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] pl-3.5 pr-10 py-3 text-xs font-mono font-semibold text-foreground shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                      >
                        {validEndTimes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>
                </div>

                {/* Informasi Bentrok Jadwal */}
                {conflictDetails && (
                  <div
                    role="status"
                    className="rounded-xl bg-red-500/14 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 space-y-0.5"
                  >
                    <p className="font-bold">Jadwal Bentrok dengan Agenda Terdaftar!</p>
                    <p className="text-[11px]">
                      {conflictDetails.label} ({conflictDetails.time} WIB · {conflictDetails.by})
                    </p>
                  </div>
                )}

                {/* Input Detail Event */}
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="quick-event-title"
                      className="block text-xs font-semibold text-foreground mb-1"
                    >
                      Nama Event
                    </label>
                    <input
                      id="quick-event-title"
                      type="text"
                      required
                      value={quickEventTitle}
                      onChange={(e) => setQuickEventTitle(e.target.value)}
                      placeholder="Misal: Rapat Koordinasi Program Kerja"
                      className="w-full rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3.5 py-3 text-xs text-foreground placeholder:text-muted/75 shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="quick-borrower"
                        className="block text-xs font-semibold text-foreground mb-1"
                      >
                        Nama Peminjam
                      </label>
                      <input
                        id="quick-borrower"
                        type="text"
                        required
                        value={quickBorrowerName}
                        onChange={(e) => setQuickBorrowerName(e.target.value)}
                        placeholder="Nama penanggung jawab"
                        className="w-full rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3.5 py-3 text-xs text-foreground placeholder:text-muted/75 shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="quick-contact"
                        className="block text-xs font-semibold text-foreground mb-1"
                      >
                        No. WhatsApp Peminjam
                      </label>
                      <input
                        id="quick-contact"
                        type="tel"
                        required
                        value={quickContact}
                        onChange={(e) => setQuickContact(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3.5 py-3 text-xs font-mono text-foreground placeholder:text-muted/75 shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-purpose"
                      className="block text-xs font-semibold text-foreground mb-1"
                    >
                      Keperluan
                    </label>
                    <textarea
                      id="quick-purpose"
                      rows={2}
                      value={quickPurpose}
                      onChange={(e) => setQuickPurpose(e.target.value)}
                      placeholder="Jelaskan singkat kebutuhan peminjaman ruangan..."
                      className="w-full rounded-xl border border-[#8A8A8A]/35 bg-white dark:bg-[#303030] px-3.5 py-3 text-xs text-foreground placeholder:text-muted/75 shadow-[0_2px_8px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  </div>
                </div>

                {/* Pilihan Paket Menu & Menu Satuan sesuai Mitra */}
                {(quickMenuPackages.length > 0 || quickMenuItems.length > 0 || quickExtraFacilities.length > 0) && (
                  <div ref={quickMenuSectionRef} className="space-y-3 pt-1">
                    {quickMenuPackages.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-foreground">
                          Paket Menu Rekomendasi ({activeQuickWorkspace?.shortName})
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {quickMenuPackages.map((pkg) => {
                            const qty = quickFacilityQtys[pkg.id] ?? 0;
                            return (
                              <div
                                key={pkg.id}
                                className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                                  qty > 0
                                    ? "border-[#FFBA00] bg-[#FFBA00]/10"
                                    : "border-[#8A8A8A]/25 bg-white dark:bg-[#303030]"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {pkg.imageUrl && (
                                    <div className="w-16 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-surface-muted">
                                      <img
                                        src={pkg.imageUrl}
                                        alt={pkg.name}
                                        className="h-full w-full object-cover object-center"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground truncate">
                                      {pkg.name}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#FFBA00] font-bold">
                                      {formatRupiah(pkg.price)}
                                      {pkg.servings ? ` · ${pkg.servings} org` : ""}
                                    </p>
                                  </div>
                                </div>
                                <div className="inline-flex items-center rounded-lg border border-line bg-background shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Kurangi ${pkg.name}`}
                                    onClick={() => adjustQuickFacilityQty(pkg.id, -1)}
                                    disabled={qty === 0}
                                    className="w-6 h-6 text-xs font-bold text-foreground disabled:opacity-35 cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-[11px] font-mono font-bold tabular-nums">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Tambah ${pkg.name}`}
                                    onClick={() => adjustQuickFacilityQty(pkg.id, 1)}
                                    className="w-6 h-6 text-xs font-bold text-foreground cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {quickMenuItems.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-foreground">
                          Menu Satuan &amp; Minuman ({activeQuickWorkspace?.shortName})
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {quickMenuItems.map((item) => {
                            const qty = quickFacilityQtys[item.id] ?? 0;
                            return (
                              <div
                                key={item.id}
                                className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                                  qty > 0
                                    ? "border-[#FFBA00] bg-[#FFBA00]/10"
                                    : "border-[#8A8A8A]/25 bg-white dark:bg-[#303030]"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {item.imageUrl && (
                                    <div className="w-16 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-surface-muted">
                                      <img
                                        src={item.imageUrl}
                                        alt={item.name}
                                        className="h-full w-full object-cover object-center"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#FFBA00] font-bold">
                                      {formatRupiah(item.price)}
                                    </p>
                                  </div>
                                </div>
                                <div className="inline-flex items-center rounded-lg border border-line bg-background shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Kurangi ${item.name}`}
                                    onClick={() => adjustQuickFacilityQty(item.id, -1)}
                                    disabled={qty === 0}
                                    className="w-6 h-6 text-xs font-bold text-foreground disabled:opacity-35 cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-[11px] font-mono font-bold tabular-nums">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Tambah ${item.name}`}
                                    onClick={() => adjustQuickFacilityQty(item.id, 1)}
                                    className="w-6 h-6 text-xs font-bold text-foreground cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {quickExtraFacilities.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-foreground">
                          Fasilitas Tambahan (Opsional)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {quickExtraFacilities.map((fac) => {
                            const qty = quickFacilityQtys[fac.id] ?? 0;
                            return (
                              <div
                                key={fac.id}
                                className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                                  qty > 0
                                    ? "border-[#FFBA00] bg-[#FFBA00]/10"
                                    : "border-[#8A8A8A]/25 bg-white dark:bg-[#303030]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {fac.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-[#FFBA00] font-bold">
                                    {formatRupiah(fac.price)}
                                  </p>
                                </div>
                                <div className="inline-flex items-center rounded-lg border border-line bg-background shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Kurangi ${fac.name}`}
                                    onClick={() => adjustQuickFacilityQty(fac.id, -1)}
                                    disabled={qty === 0}
                                    className="w-6 h-6 text-xs font-bold text-foreground disabled:opacity-35 cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-[11px] font-mono font-bold tabular-nums">
                                    {qty}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Tambah ${fac.name}`}
                                    onClick={() => adjustQuickFacilityQty(fac.id, 1)}
                                    className="w-6 h-6 text-xs font-bold text-foreground cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Metode Pembayaran & Total Harga Sewa */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      Ruang ({formatRupiah(pricePerHour)} × {durationHours} jam)
                      {addonTotalPrice > 0 ? ` + Menu/Add-on (${formatRupiah(addonTotalPrice)})` : ""}
                    </span>
                    <span className="font-semibold text-foreground">Total Tagihan</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: "QRIS_SIMULASI", label: "QRIS" },
                        { id: "VA_SIMULASI", label: "VA" },
                        { id: "CASH", label: "Tunai" },
                      ].map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setQuickPaymentMethod(pm.id)}
                          className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            quickPaymentMethod === pm.id
                              ? "bg-[#8A8A8A] text-white dark:bg-[#FFBA00] dark:text-[#242424]"
                              : "bg-surface text-muted hover:text-foreground"
                          }`}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>

                    <span className="text-lg font-bold font-mono text-[#1C1C1C] dark:text-[#FFBA00] tabular-nums">
                      {formatRupiah(grandTotalPrice)}
                    </span>
                  </div>
                </div>

                {bookingError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-500/14 p-3 text-xs font-medium text-red-700 dark:text-red-300"
                  >
                    {bookingError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(conflictDetails) || isTimeInvalid}
                  className="w-full py-3.5 px-5 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-sm shadow-[0_10px_24px_rgba(255,186,0,0.25)] transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 cursor-pointer"
                >
                  {isSubmitting
                    ? "Memproses Pembayaran..."
                    : currentUser
                      ? `Bayar & Kunci Jadwal · ${formatRupiah(grandTotalPrice)}`
                      : "Masuk untuk Bayar & Kunci Jadwal"}
                </button>
                    </form>
                  )}
                </aside>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal Detail Sesi Terisi */}
      {inspectBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center pt-20 sm:pt-24 pb-6 px-4 bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectBooking(null);
          }}
        >
          <div className="w-full max-w-md rounded-[24px] bg-surface p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[#FFBA00] dark:text-[#FFBA00]">
                  {inspectBooking.organizationShortName || inspectBooking.organizationName} ·{" "}
                  {inspectBooking.roomName}
                </span>
                <h3 id="session-detail-title" className="text-lg font-bold text-foreground mt-0.5">
                  {inspectBooking.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectBooking(null)}
                aria-label="Tutup detail"
                className="px-3 py-1 rounded-full bg-surface-muted text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Tanggal</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {formatReadableDate(inspectBooking.date)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jam Pemakaian</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {inspectBooking.startTime} - {inspectBooking.endTime} WIB
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Mitra Workspace</dt>
                <dd className="font-semibold text-foreground">
                  {inspectBooking.organizationShortName || inspectBooking.organizationName}
                </dd>
              </div>
              {inspectBooking.pjName && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Peminjam</dt>
                  <dd className="font-semibold text-foreground">{inspectBooking.pjName}</dd>
                </div>
              )}
              {inspectBooking.purpose && (
                <div className="pt-1">
                  <dt className="text-xs text-muted mb-0.5">Keperluan</dt>
                  <dd className="text-xs text-foreground leading-relaxed">
                    {inspectBooking.purpose}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Link
                href={`/workspace/${inspectBooking.organizationSlug}?date=${inspectBooking.date}&tab=calendar`}
                className="px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors"
              >
                Buka Halaman Mitra Ini
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
