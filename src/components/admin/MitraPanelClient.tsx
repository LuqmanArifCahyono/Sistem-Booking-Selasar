"use client";

import React, { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { DefaultPasswordBanner } from "@/components/auth/DefaultPasswordBanner";
import {
  MitraFinancialRecap,
  type BookingRecapItem,
  type RoomRevenueSummary,
} from "@/components/admin/MitraFinancialRecap";
import { AdminTimelineView } from "@/components/admin/AdminTimelineView";
import { AdminSlotDetailModal } from "@/components/admin/AdminSlotDetailModal";
import { AdminManualBookingModal, type AdminManualBookingSubmitData } from "@/components/admin/AdminManualBookingModal";
import { AdminEditBookingModal } from "@/components/admin/AdminEditBookingModal";
import { RevenueReportSection } from "@/components/analytics/RevenueReportSection";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { RATE_CARD_PLANS, getRateCardPlan } from "@/lib/rate-cards";
import { buildSuperAdminWhatsAppUrl } from "@/lib/superadmin-contact";
import {
  DEFAULT_AMENITY_PRESETS,
  DEFAULT_VIBE_PRESETS,
  type MitraProfileInfo,
} from "@/lib/mitra-profile";
import { formatDateDMY, formatDateIndonesian } from "@/constants/admin";
import { toISO } from "@/lib/date-format";
import type {
  AdminOrganizationFilter,
  AdminStats,
  AdminTimelineSlot,
} from "@/types/admin";

export interface MitraRoomItem {
  id: string;
  name: string;
  slug: string;
  type: string;
  capacity: number;
  pricePerHour: number;
  openTime: string;
  closeTime: string;
  description: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
  reviewCount?: number;
  avgRating?: number;
  topReasonTag?: string | null;
  latestReviewComment?: string | null;
}

export interface MitraFacilityItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description?: string | null;
  servings?: number | null;
  imageUrl?: string | null;
}

export interface MitraWorkspaceOption {
  id: string;
  name: string;
  shortName: string;
  slug: string;
}

type MitraTabKey = "keuangan" | "jadwal" | "katalog" | "tentang" | "langganan";

/* Navigasi panel mitra - ikon & gaya selaras dengan SuperAdminSidebar */
const MITRA_TABS: {
  key: MitraTabKey;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    key: "keuangan",
    label: "Ringkasan",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25a2.25 2.25 0 01-2.25-2.25v-2.25z"
        />
      </svg>
    ),
  },
  {
    key: "jadwal",
    label: "Kontrol",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5A2.25 2.25 0 015.25 5.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
        />
      </svg>
    ),
  },
  {
    key: "katalog",
    label: "Kelola",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"
        />
      </svg>
    ),
  },
  {
    key: "tentang",
    label: "Tentang",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
        />
      </svg>
    ),
  },
  {
    key: "langganan",
    label: "Langganan",
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 013 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
        />
      </svg>
    ),
  },
];

const TAB_META: Record<
  MitraTabKey,
  { title: string; description: string }
> = {
  keuangan: {
    title: "Ringkasan Bisnis Mitra",
    description:
      "Pantau omzet kotor, hak bersih mitra, dan rekap peminjaman workspace Anda.",
  },
  jadwal: {
    title: "Kontrol Slot & Jadwal",
    description:
      "Atur ketersediaan tiap ruangan, kunci slot, dan membuat jadwal walk-in.",
  },
  katalog: {
    title: "Kelola Tempat & Katalog",
    description:
      "Perbarui profil workspace, tarif ruangan, menu kafe, dan fasilitas tambahan.",
  },
  tentang: {
    title: "Informasi Tentang Mitra",
    description:
      "Atur cerita brand, jam operasional, fasilitas gedung, kontak resmi, galeri suasana, dan tata tertib halaman publik.",
  },
  langganan: {
    title: "Langganan & Rate Card",
    description:
      "Pantau masa aktif paket kemitraan dan perpanjang langganan workspace Anda.",
  },
};

interface MitraPanelClientProps {
  workspace: {
    id: string;
    name: string;
    shortName: string;
    slug: string;
    description: string | null;
    city: string;
    address: string | null;
    imageUrl: string | null;
    logoUrl?: string | null;
    rating: number;
    profileInfo: MitraProfileInfo;
    subscriptionPlan: string;
    subscriptionFee: number;
    subscriptionStatus: string;
    subscriptionExpiresAt: string | null;
    renewalRequestedPlan?: string | null;
    renewalRequestedAt?: string | null;
    deletionStatus: string;
    daysRemaining: number | null;
    daysExpired: number;
  };
  allWorkspacesForSuperAdmin?: MitraWorkspaceOption[];
  rooms: MitraRoomItem[];
  facilities: MitraFacilityItem[];
  initialActiveRoomId: string;
  initialSlots: AdminTimelineSlot[];
  initialStats: AdminStats;
  initialDateISO: string;
  grossRevenue: number;
  platformFeeCut: number;
  netRevenue: number;
  roomBreakdown: RoomRevenueSummary[];
  bookingRecap: BookingRecapItem[];
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    organizationId: string | null;
    mustChangePassword?: boolean;
  };
}

function shiftIso(iso: string, offset: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate(),
  ).padStart(2, "0")}`;
}

export function MitraPanelClient({
  workspace,
  allWorkspacesForSuperAdmin,
  rooms: initialRooms,
  facilities: initialFacilities,
  initialActiveRoomId,
  initialSlots,
  initialStats,
  initialDateISO,
  grossRevenue,
  platformFeeCut,
  netRevenue,
  roomBreakdown,
  bookingRecap,
  user,
}: MitraPanelClientProps) {
  const router = useRouter();
  const isSubscriptionLocked =
    user.role !== "SUPER_ADMIN" &&
    !["ACTIVE", "EXPIRING_SOON"].includes(workspace.subscriptionStatus);
  const [activeTab, setActiveTab] = useState<MitraTabKey>(() =>
    isSubscriptionLocked ? "langganan" : "keuangan",
  );
  const [subscriptionLockAlert, setSubscriptionLockAlert] = useState<string | null>(null);
  const [selectedRenewPlan, setSelectedRenewPlan] = useState(
    workspace.renewalRequestedPlan || workspace.subscriptionPlan || "6_MONTHS",
  );
  const [pendingRenewalPlan, setPendingRenewalPlan] = useState<string | null>(
    workspace.renewalRequestedPlan ?? null,
  );
  const [submittingSub, setSubmittingSub] = useState(false);
  const [confirmTerminate, setConfirmTerminate] = useState(false);
  const [rooms, setRooms] = useState<MitraRoomItem[]>(initialRooms);
  const [facilities, setFacilities] = useState<MitraFacilityItem[]>(initialFacilities);
  const [activeRoomId, setActiveRoomId] = useState<string>(initialActiveRoomId);
  const [selectedDateISO, setSelectedDateISO] = useState<string>(initialDateISO);
  const [slots, setSlots] = useState<AdminTimelineSlot[]>(initialSlots);
  const [stats, setStats] = useState<AdminStats>(initialStats);
  const [isPending, startTransition] = useTransition();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuRendered, setMobileMenuRendered] = useState(false);
  const closeMenuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (closeMenuTimer.current) clearTimeout(closeMenuTimer.current);
  }, []);

  const toggleMobileMenu = () => {
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      closeMenuTimer.current = setTimeout(() => setMobileMenuRendered(false), 300);
      return;
    }
    if (closeMenuTimer.current) clearTimeout(closeMenuTimer.current);
    setMobileMenuRendered(true);
    setMobileMenuOpen(true);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    closeMenuTimer.current = setTimeout(() => setMobileMenuRendered(false), 300);
  };

  // Sync props when switching workspace as Super Admin or refreshing
  const [prevWorkspaceId, setPrevWorkspaceId] = useState(workspace.id);
  if (workspace.id !== prevWorkspaceId) {
    setPrevWorkspaceId(workspace.id);
    setRooms(initialRooms);
    setFacilities(initialFacilities);
    setActiveRoomId(initialActiveRoomId);
    setSlots(initialSlots);
    setStats(initialStats);
    setPendingRenewalPlan(workspace.renewalRequestedPlan ?? null);
    if (isSubscriptionLocked) {
      setActiveTab("langganan");
    }
  }

  // Modals Kontrol Slot
  const [selectedSlotForDetail, setSelectedSlotForDetail] =
    useState<AdminTimelineSlot | null>(null);
  const [selectedSlotForEdit, setSelectedSlotForEdit] =
    useState<AdminTimelineSlot | null>(null);
  const [isManualBookingOpen, setIsManualBookingOpen] = useState(false);
  const [targetSlotForManual, setTargetSlotForManual] =
    useState<AdminTimelineSlot | null>(null);

  // Modal Pembatalan Booking + Kirim Pesan ke User
  const [cancelTarget, setCancelTarget] = useState<{
    id: string;
    title: string;
    roomName: string;
    date: string;
    customerName: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // State Edit Profil Tempat / Caption Workspace
  const [wsName, setWsName] = useState(workspace.name);
  const [wsShortName, setWsShortName] = useState(workspace.shortName);
  const [wsDescription, setWsDescription] = useState(workspace.description ?? "");
  const [wsAddress, setWsAddress] = useState(workspace.address ?? "");
  const [wsCity, setWsCity] = useState(workspace.city || "Surabaya");
  const [wsImageUrl, setWsImageUrl] = useState(workspace.imageUrl ?? "");
  const [wsLogoUrl, setWsLogoUrl] = useState(workspace.logoUrl ?? "");
  const [savingWs, setSavingWs] = useState(false);

  // State Panel Khusus Informasi Tentang Mitra
  const [aboutStory, setAboutStory] = useState(workspace.profileInfo.aboutStory);
  const [accessNote, setAccessNote] = useState(workspace.profileInfo.accessNote);
  const [opWeekdays, setOpWeekdays] = useState(workspace.profileInfo.operatingHours.weekdays);
  const [opWeekend, setOpWeekend] = useState(workspace.profileInfo.operatingHours.weekend);
  const [opHolidayNote, setOpHolidayNote] = useState(workspace.profileInfo.operatingHours.holidayNote);
  const [contactWa, setContactWa] = useState(workspace.profileInfo.contact.whatsapp);
  const [contactIg, setContactIg] = useState(workspace.profileInfo.contact.instagram);
  const [contactEmail, setContactEmail] = useState(workspace.profileInfo.contact.email);
  const [contactMaps, setContactMaps] = useState(workspace.profileInfo.contact.mapsUrl);
  const [vibeTags, setVibeTags] = useState<string[]>(workspace.profileInfo.vibeTags);
  const [buildingAmenities, setBuildingAmenities] = useState<string[]>(
    workspace.profileInfo.buildingAmenities,
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>(workspace.profileInfo.galleryUrls);
  const [houseRules, setHouseRules] = useState<string[]>(workspace.profileInfo.houseRules);
  const [customVibeInput, setCustomVibeInput] = useState("");
  const [customAmenityInput, setCustomAmenityInput] = useState("");
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [newRuleInput, setNewRuleInput] = useState("");
  const [savingProfileInfo, setSavingProfileInfo] = useState(false);

  // Preview Live Asli untuk Kontrol & Kelola
  const [showKontrolLivePage, setShowKontrolLivePage] = useState(true);
  const [kontrolPreviewViewport, setKontrolPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [kelolaPreviewTab, setKelolaPreviewTab] = useState<"card" | "live">("card");
  const [previewRefreshNonce, setPreviewRefreshNonce] = useState(0);

  // State Modal Tambah / Edit Ruangan
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<MitraRoomItem | null>(null);
  const [roomName, setRoomName] = useState("");
  const [roomType, setRoomType] = useState("MEETING_ROOM");
  const [roomCapacity, setRoomCapacity] = useState("8");
  const [roomPrice, setRoomPrice] = useState("75000");
  const [roomOpen, setRoomOpen] = useState("08:00");
  const [roomClose, setRoomClose] = useState("22:00");
  const [roomDesc, setRoomDesc] = useState("");
  const [roomImage, setRoomImage] = useState("");
  const [savingRoom, setSavingRoom] = useState(false);

  // State Modal Tambah / Edit Fasilitas & Menu
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [editingFac, setEditingFac] = useState<MitraFacilityItem | null>(null);
  const [facName, setFacName] = useState("");
  const [facCategory, setFacCategory] = useState("MENU");
  const [facPrice, setFacPrice] = useState("25000");
  const [facDescription, setFacDescription] = useState("");
  const [facServings, setFacServings] = useState("");
  const [facImageUrl, setFacImageUrl] = useState("");
  const [savingFac, setSavingFac] = useState(false);

  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastNotice(message);
    setTimeout(() => setToastNotice(null), 4000);
  }, []);

  const handleSelectTab = useCallback(
    (tabKey: MitraTabKey) => {
      if (isSubscriptionLocked && tabKey !== "langganan") {
        const targetLabel = MITRA_TABS.find((t) => t.key === tabKey)?.label ?? tabKey;
        const msg = `Fitur "${targetLabel}" terkunci sementara. Perpanjang langganan mitra terlebih dahulu untuk mengakses kembali seluruh fitur panel.`;
        setSubscriptionLockAlert(msg);
        showToast(msg);
        setActiveTab("langganan");
        return;
      }
      setSubscriptionLockAlert(null);
      setActiveTab(tabKey);
    },
    [isSubscriptionLocked, showToast],
  );

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];
  const [y, m, d] = selectedDateISO.split("-").map(Number);
  const selectedDateObj = new Date(y, m - 1, d);
  const dateDMY = formatDateDMY(selectedDateObj);

  // Keadaan ketiga untuk linimasa: gagal. Sebelumnya kegagalan hanya
  // ditulis ke console sehingga pengelola melihat jadwal lama seolah masih
  // berlaku tanpa tahu datanya tidak berhasil dimuat.
  const [timelineError, setTimelineError] = useState<string | null>(null);

  const fetchTimelineData = useCallback(
    async (isoDateStr: string, roomId: string) => {
      setTimelineError(null);
      try {
        const res = await fetch(
          `/api/admin/timeline?date=${isoDateStr}&roomId=${encodeURIComponent(roomId)}`,
        );
        if (!res.ok) throw new Error("Gagal memuat jadwal ruangan ini.");
        const json = await res.json();
        if (json.ok && json.data) {
          setSlots(json.data.slots);
          setStats(json.data.stats);
        } else {
          throw new Error("Server tidak mengirim data jadwal.");
        }
      } catch (err) {
        // Pesan bawaan browser ("Failed to fetch") tidak layak ditampilkan.
        const raw = err instanceof Error ? err.message : "";
        const message =
          raw && !/failed to fetch|networkerror|load failed|fetch failed/i.test(raw)
            ? raw
            : "Gagal memuat jadwal ruangan ini. Periksa koneksi lalu coba lagi.";
        console.error("Gagal sinkronisasi jadwal ruangan:", err);
        setTimelineError(message);
      }
    },
    [],
  );

  const handleRoomChange = (roomId: string) => {
    setActiveRoomId(roomId);
    startTransition(async () => {
      await fetchTimelineData(selectedDateISO, roomId);
    });
  };

  const handleDateChange = (nextIso: string) => {
    if (!nextIso) return;
    setSelectedDateISO(nextIso);
    startTransition(async () => {
      await fetchTimelineData(nextIso, activeRoomId);
    });
  };

  const orgFilterList: AdminOrganizationFilter[] = [
    {
      id: workspace.id,
      name: wsName,
      colorHex: "#FFBA00",
      dotClass: "bg-accent-lime",
      checked: true,
    },
  ];

  // Handler Booking Manual / Kunci Slot
  const handleManualFill = (slot: AdminTimelineSlot) => {
    setTargetSlotForManual(slot);
    setIsManualBookingOpen(true);
  };

  const handleLockSlot = async (slot: AdminTimelineSlot) => {
    if (!activeRoom) return;
    const parts = (slot.rawTime || "08:00 - 10:00").split("-").map((s) => s.trim());
    const startTime = parts[0] || "08:00";
    const endTime = parts[1] || "10:00";
    const isLocked = slot.status === "dikunci";

    startTransition(async () => {
      try {
        // Buka kunci wajib menyertakan id kunci; kunci baru wajib menyertakan roomId.
        const endpoint = isLocked
          ? `/api/slots/lock?id=${encodeURIComponent(slot.id)}`
          : "/api/slots/lock";
        const res = await fetch(endpoint, {
          method: isLocked ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: isLocked
            ? undefined
            : JSON.stringify({
                roomId: activeRoom.id,
                date: selectedDateISO,
                startTime,
                endTime,
                reason: "Pemeliharaan / Tutup Sementara oleh Pengelola",
              }),
        });
        const json = await res.json();
        if (!res.ok) {
          showToast(json.error || "Gagal memperbarui kunci waktu.");
          return;
        }
        await fetchTimelineData(selectedDateISO, activeRoom.id);
        showToast(isLocked ? "Slot dibuka kembali." : "Slot berhasil dikunci.");
      } catch {
        showToast("Kesalahan jaringan saat memperbarui kunci waktu.");
      }
    });
  };

  const handleSubmitManualBooking = async (
    data: AdminManualBookingSubmitData,
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.title,
          organizationId: workspace.id,
          roomId: activeRoom?.id,
          date: data.date,
          startTime: data.startTime,
          endTime: data.endTime,
          pjName: data.pjName,
          pjContact: data.pjContact,
          purpose: data.purpose,
          source: "ADMIN_MANUAL",
          paymentMethod: "TUNAI_MITRA",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan jadwal.");
        return false;
      }
      await fetchTimelineData(selectedDateISO, activeRoom?.id ?? activeRoomId);
      router.refresh();
      showToast("Jadwal manual berhasil ditambahkan.");
      return true;
    } catch {
      showToast("Kesalahan jaringan saat menyimpan jadwal.");
      return false;
    }
  };

  const handleSaveEditBooking = async (
    bookingId: string,
    data: {
      title?: string;
      organizationId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      pjName?: string;
      pjContact?: string;
      purpose?: string;
    },
  ) => {
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || "Gagal memperbarui jadwal.");
    }
    await fetchTimelineData(selectedDateISO, activeRoom?.id ?? activeRoomId);
    router.refresh();
    showToast("Perubahan jadwal berhasil disimpan.");
  };

  // Handler Pembatalan Booking User + Notifikasi ke User
  const handleConfirmCancelBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${cancelTarget.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "DIBATALKAN",
          reason:
            cancelReason.trim() ||
            "Dibatalkan oleh pengelola tempat. Silakan hubungi pengelola atau pilih jadwal lain.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal membatalkan pesanan.");
        return;
      }
      setCancelTarget(null);
      setCancelReason("");
      if (activeRoom) {
        await fetchTimelineData(selectedDateISO, activeRoom.id);
      }
      router.refresh();
      showToast("Pesanan dibatalkan & notifikasi pesan telah dikirim ke penyewa.");
    } catch {
      showToast("Kesalahan jaringan saat membatalkan pesanan.");
    } finally {
      setCancelling(false);
    }
  };

  // Handler Simpan Info & Caption Tempat
  const handleSaveWorkspaceInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWs(true);
    try {
      const res = await fetch("/api/admin/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: workspace.id,
          name: wsName,
          shortName: wsShortName,
          description: wsDescription,
          address: wsAddress,
          city: wsCity,
          imageUrl: wsImageUrl,
          logoUrl: wsLogoUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal memperbarui profil tempat.");
        return;
      }
      setPreviewRefreshNonce((n) => n + 1);
      router.refresh();
      showToast("Profil & caption tempat berhasil diperbarui.");
    } catch {
      showToast("Kesalahan jaringan saat menyimpan info tempat.");
    } finally {
      setSavingWs(false);
    }
  };

  // Handler Simpan Panel Informasi Tentang Mitra
  const handleSaveProfileInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfileInfo(true);
    try {
      const payload: MitraProfileInfo = {
        aboutStory: aboutStory.trim(),
        accessNote: accessNote.trim(),
        operatingHours: {
          weekdays: opWeekdays.trim() || "08.00 – 21.00 WIB",
          weekend: opWeekend.trim() || "09.00 – 21.00 WIB",
          holidayNote: opHolidayNote.trim(),
        },
        contact: {
          whatsapp: contactWa.trim(),
          instagram: contactIg.trim(),
          email: contactEmail.trim(),
          mapsUrl: contactMaps.trim(),
        },
        vibeTags,
        buildingAmenities,
        galleryUrls,
        houseRules,
      };
      const res = await fetch("/api/admin/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: workspace.id,
          profileInfo: payload,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan informasi tentang mitra.");
        return;
      }
      setPreviewRefreshNonce((n) => n + 1);
      router.refresh();
      showToast("Informasi Tentang Mitra berhasil disimpan & tayang di halaman publik.");
    } catch {
      showToast("Kesalahan jaringan saat menyimpan informasi tentang mitra.");
    } finally {
      setSavingProfileInfo(false);
    }
  };

  const toggleChipItem = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    value: string,
  ) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  // Handler Modal Tambah / Edit Ruangan
  const openCreateRoomModal = () => {
    setEditingRoom(null);
    setRoomName("");
    setRoomType("MEETING_ROOM");
    setRoomCapacity("8");
    setRoomPrice("75000");
    setRoomOpen("08:00");
    setRoomClose("22:00");
    setRoomDesc("");
    setRoomImage("");
    setRoomModalOpen(true);
  };

  const openEditRoomModal = (rm: MitraRoomItem) => {
    setEditingRoom(rm);
    setRoomName(rm.name);
    setRoomType(rm.type);
    setRoomCapacity(String(rm.capacity));
    setRoomPrice(String(rm.pricePerHour));
    setRoomOpen(rm.openTime);
    setRoomClose(rm.closeTime);
    setRoomDesc(rm.description ?? "");
    setRoomImage(rm.imageUrl ?? "");
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoom(true);
    try {
      const url = editingRoom
        ? `/api/admin/rooms/${editingRoom.id}`
        : "/api/admin/rooms";
      const method = editingRoom ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: workspace.id,
          name: roomName,
          type: roomType,
          capacity: Number(roomCapacity),
          pricePerHour: Number(roomPrice),
          openTime: roomOpen,
          closeTime: roomClose,
          description: roomDesc,
          imageUrl: roomImage,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan ruangan.");
        return;
      }

      if (editingRoom) {
        setRooms((prev) =>
          prev.map((r) => (r.id === editingRoom.id ? { ...r, ...json.data } : r)),
        );
        showToast(`Ruangan "${json.data.name}" berhasil diperbarui.`);
      } else {
        setRooms((prev) => [...prev, json.data]);
        showToast(`Ruangan baru "${json.data.name}" berhasil ditambahkan.`);
      }
      setRoomModalOpen(false);
      router.refresh();
    } catch {
      showToast("Kesalahan jaringan saat menyimpan ruangan.");
    } finally {
      setSavingRoom(false);
    }
  };

  const handleToggleRoomActive = async (rm: MitraRoomItem, nextActive: boolean) => {
    try {
      const res = await fetch(`/api/admin/rooms/${rm.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal memperbarui status ruangan.");
        return;
      }
      setRooms((prev) =>
        prev.map((r) => (r.id === rm.id ? { ...r, isActive: nextActive } : r)),
      );
      router.refresh();
      showToast(
        nextActive
          ? `Ruangan "${rm.name}" diaktifkan kembali dan tampil di katalog.`
          : `Ruangan "${rm.name}" dinonaktifkan dari katalog penyewa.`,
      );
    } catch {
      showToast("Kesalahan jaringan saat memperbarui status ruangan.");
    }
  };

  const handleDeactivateRoom = async (rm: MitraRoomItem) => {
    if (rooms.length <= 1) {
      showToast("Minimal harus menyisakan 1 ruangan aktif pada tempat Anda.");
      return;
    }
    try {
      const res = await fetch(`/api/admin/rooms/${rm.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        showToast(json.error || "Gagal menonaktifkan ruangan.");
        return;
      }
      // Tandai nonaktif (jangan dihapus dari daftar) supaya pengelola bisa
      // mengaktifkannya kembali kapan saja.
      setRooms((prev) =>
        prev.map((r) => (r.id === rm.id ? { ...r, isActive: false } : r)),
      );
      if (activeRoomId === rm.id) {
        const next = rooms.find((r) => r.id !== rm.id && r.isActive !== false);
        if (next) setActiveRoomId(next.id);
      }
      router.refresh();
      showToast(`Ruangan "${rm.name}" dinonaktifkan dari katalog penyewa.`);
    } catch {
      showToast("Kesalahan jaringan saat menonaktifkan ruangan.");
    }
  };

  // Handler Modal Tambah / Edit / Hapus Fasilitas & Menu
  const openCreateFacilityModal = (defaultCat = "MENU") => {
    setEditingFac(null);
    setFacName("");
    setFacCategory(defaultCat);
    setFacPrice(defaultCat === "MENU_PACKAGE" ? "150000" : defaultCat === "MENU" ? "25000" : "35000");
    setFacDescription("");
    setFacServings(defaultCat === "MENU_PACKAGE" ? "4" : "");
    setFacImageUrl("");
    setFacModalOpen(true);
  };

  const openEditFacilityModal = (fac: MitraFacilityItem) => {
    setEditingFac(fac);
    setFacName(fac.name);
    setFacCategory(fac.category);
    setFacPrice(String(fac.price));
    setFacDescription(fac.description ?? "");
    setFacServings(fac.servings ? String(fac.servings) : "");
    setFacImageUrl(fac.imageUrl ?? "");
    setFacModalOpen(true);
  };

  const handleSaveFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFac(true);
    try {
      const url = editingFac
        ? `/api/admin/facilities/${editingFac.id}`
        : "/api/admin/facilities";
      const method = editingFac ? "PATCH" : "POST";

      // Kirim hanya isian yang benar-benar diisi. Mengirim null untuk field
      // opsional membuat validasi server menolak dengan pesan yang tidak jelas
      // ("Invalid input") padahal pengguna tidak mengisi apa pun yang salah.
      const payload: Record<string, unknown> = {
        organizationId: workspace.id,
        name: facName,
        category: facCategory,
        price: Number(facPrice),
      };
      const description = facDescription.trim();
      if (description) payload.description = description;
      if (facImageUrl.trim()) payload.imageUrl = facImageUrl.trim();
      else if (editingFac) payload.imageUrl = null;
      if (facCategory === "MENU_PACKAGE" && facServings) {
        payload.servings = Number(facServings);
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan item.");
        return;
      }
      if (editingFac) {
        setFacilities((prev) =>
          prev.map((f) => (f.id === editingFac.id ? { ...f, ...json.data } : f)),
        );
        showToast(`Item "${json.data.name}" berhasil diperbarui.`);
      } else {
        setFacilities((prev) => [...prev, json.data]);
        showToast(`Item "${json.data.name}" berhasil ditambahkan.`);
      }
      setFacModalOpen(false);
      router.refresh();
    } catch {
      showToast("Kesalahan jaringan saat menyimpan item.");
    } finally {
      setSavingFac(false);
    }
  };

  const handleDeleteFacility = async (fac: MitraFacilityItem) => {
    try {
      const res = await fetch(`/api/admin/facilities/${fac.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast("Gagal menghapus fasilitas.");
        return;
      }
      setFacilities((prev) => prev.filter((f) => f.id !== fac.id));
      router.refresh();
      showToast(`Fasilitas "${fac.name}" dihapus dari daftar add-on.`);
    } catch {
      showToast("Kesalahan jaringan saat menghapus fasilitas.");
    }
  };

  const handleSubscriptionAction = async (action: "RENEW" | "TERMINATE_CONTRACT") => {
    setSubmittingSub(true);
    try {
      const res = await fetch("/api/admin/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: workspace.id,
          action,
          planId: action === "RENEW" ? selectedRenewPlan : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal memperbarui status langganan.");
        return;
      }
      if (action === "RENEW") {
        const plan = getRateCardPlan(selectedRenewPlan);
        setPendingRenewalPlan(plan.id);
        showToast(
          `Pengajuan perpanjangan ${plan.label} dikirim ke Super Admin untuk disetujui.`,
        );
      } else {
        setConfirmTerminate(false);
        showToast("Permintaan pemutusan kontrak dikirim. Menunggu persetujuan penghapusan Super Admin.");
      }
      router.refresh();
    } catch {
      showToast("Kesalahan jaringan saat memproses langganan.");
    } finally {
      setSubmittingSub(false);
    }
  };

  return (
    <div className="theme-spaceanyar theme-mitra-yellow sa-shell relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
      <DefaultPasswordBanner mustChange={user.mustChangePassword} />

      {/* Header Panel Mitra - baris mobile + pil aksi melayang ala SpaceAnyar */}
      <header className="sticky top-0 z-30">
        <div className="border-b border-line bg-surface/85 px-4 py-3 backdrop-blur-xl sm:px-6 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/"
                className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted flex items-center justify-center"
              >
                {wsLogoUrl ? (
                  <img src={wsLogoUrl} alt={`Logo ${wsShortName}`} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs font-extrabold text-[#FFBA00] bg-[#1C1C1C] h-full w-full flex items-center justify-center">
                    {wsShortName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </Link>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold tracking-tight text-foreground">
                  {wsName}
                </p>
                <p className="truncate text-[11px] text-muted">
                  {wsCity} · {rooms.length} ruang
                </p>
              </div>
            </div>
            <button
              type="button"
              className="group inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-foreground shadow-sm transition-all duration-200 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-95"
              aria-label={mobileMenuOpen ? "Tutup menu panel mitra" : "Buka menu panel mitra"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-mitra-navigation"
              onClick={toggleMobileMenu}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path className={`hamburger-line hamburger-line-top ${mobileMenuOpen ? "is-open" : ""}`} d="M4 7h16" />
                <path className={`hamburger-line hamburger-line-middle ${mobileMenuOpen ? "is-open" : ""}`} d="M4 12h16" />
                <path className={`hamburger-line hamburger-line-bottom ${mobileMenuOpen ? "is-open" : ""}`} d="M4 17h16" />
              </svg>
            </button>
          </div>

          {mobileMenuRendered && (
            <div id="mobile-mitra-navigation" className={`mobile-menu-panel mt-3 border-t border-line pt-3 ${mobileMenuOpen ? "is-opening" : "is-closing"}`}>
              <nav aria-label="Navigasi panel mitra" className="flex flex-col gap-1">
                {MITRA_TABS.map((tab) => {
                  const isActive = activeTab === tab.key;
                  const isLockedTab = isSubscriptionLocked && tab.key !== "langganan";
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => { if (!isLockedTab) handleSelectTab(tab.key); closeMobileMenu(); }}
                      aria-current={isActive ? "page" : undefined}
                      aria-disabled={isLockedTab || undefined}
                      className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors ${isActive ? "bg-accent/10 font-semibold text-foreground" : isLockedTab ? "text-muted/70" : "text-foreground/80 hover:bg-surface-muted hover:text-foreground"}`}
                    >
                      {tab.icon}
                      {tab.label}
                      {isLockedTab && <span className="ml-auto text-[10px] font-bold text-status-cancelled">🔒</span>}
                    </button>
                  );
                })}
                {user.role === "SUPER_ADMIN" && (
                  <Link
                    href="/super-admin"
                    onClick={closeMobileMenu}
                    className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground"
                  >
                    Panel Super Admin
                  </Link>
                )}
                <Link
                  href={`/workspace/${workspace.slug}`}
                  onClick={closeMobileMenu}
                  className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  Halaman Mitra
                </Link>
                <Link
                  href="/kalender"
                  onClick={closeMobileMenu}
                  className="flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  Kalender
                </Link>
                {user.role === "SUPER_ADMIN" && allWorkspacesForSuperAdmin && allWorkspacesForSuperAdmin.length > 0 && (
                  <select
                    aria-label="Pilih workspace mitra untuk ditinjau"
                    value={workspace.slug}
                    onChange={(e) => { router.push(`/admin?ws=${e.target.value}`); closeMobileMenu(); }}
                    className="min-h-11 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-foreground"
                  >
                    {allWorkspacesForSuperAdmin.map((w) => (
                      <option key={w.id} value={w.slug}>Lihat Mitra: {w.shortName}</option>
                    ))}
                  </select>
                )}
                <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-2">
                  <ThemeToggle />
                  <SignOutButton compact />
                </div>
              </nav>
            </div>
          )}
        </div>

        {/* Pil aksi melayang (desktop) */}
        <div className="pointer-events-none absolute right-6 top-4 z-20 hidden lg:block">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-surface/85 p-1.5 pl-4 shadow-[0_16px_40px_rgba(23,26,22,0.08)] backdrop-blur-xl backdrop-saturate-150">
            <Link href="/" className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground">
              Beranda
            </Link>
            {user.role === "SUPER_ADMIN" && (
              <Link
                href="/super-admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground transition-colors hover:bg-accent-hover"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
                Panel Super Admin
              </Link>
            )}
            <Link href={`/workspace/${workspace.slug}`} className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground">
              Workspace
            </Link>
            <Link href="/kalender" className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-muted hover:text-foreground">
              Kalender
            </Link>
            <span className="mx-1 h-5 w-px bg-line" />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Sidebar desktop - profil mitra berlogo sendiri tanpa bagian Pintasan */}
      <aside className="fixed left-4 top-4 z-40 hidden h-[calc(100vh-2rem)] w-[272px] lg:block">
        <div className="flex h-full flex-col overflow-y-auto no-scrollbar rounded-[26px] border border-line bg-surface px-5 py-6 shadow-[0_18px_48px_rgba(13,13,13,0.07)]">
          <div className="mb-5 border-b border-line pb-5 space-y-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("katalog")}
                title="Klik untuk ubah logo & info mitra"
                className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-muted shadow-xs cursor-pointer group"
              >
                {wsLogoUrl ? (
                  <img
                    src={wsLogoUrl}
                    alt={`Logo ${wsShortName}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-[#1C1C1C] text-sm font-extrabold text-[#FFBA00] dark:bg-[#FFBA00] dark:text-[#1C1C1C]">
                    {wsShortName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/workspace/${workspace.slug}`}
                  className="block truncate text-base font-extrabold tracking-tight text-foreground hover:text-accent transition-colors"
                >
                  {wsName}
                </Link>
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  {wsCity} · ★ {workspace.rating.toFixed(1)}
                </p>
              </div>
            </div>

            {/* Ringkasan Operasional & Pengelola Mitra */}
            <div className="rounded-2xl border border-line bg-surface-muted/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-bold text-foreground">
                  {getRateCardPlan(workspace.subscriptionPlan)?.label ?? workspace.subscriptionPlan}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    workspace.subscriptionStatus === "SUSPENDED" ||
                    workspace.subscriptionStatus === "PENDING_DELETION"
                      ? "bg-status-cancelled/15 text-status-cancelled"
                      : workspace.subscriptionStatus === "EXPIRING_SOON"
                        ? "bg-[#FFBA00]/20 text-[#B45309] dark:text-[#FFBA00]"
                        : "bg-status-done/15 text-status-done"
                  }`}
                >
                  {workspace.subscriptionStatus === "SUSPENDED"
                    ? "Ditangguhkan"
                    : workspace.subscriptionStatus === "EXPIRING_SOON"
                      ? "Segera Habis"
                      : "Aktif"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-surface px-2.5 py-1.5 border border-line/60">
                  <span className="block text-[10px] text-muted">Ruangan</span>
                  <span className="font-mono text-xs font-bold text-foreground">{rooms.length} unit</span>
                </div>
                <div className="rounded-xl bg-surface px-2.5 py-1.5 border border-line/60">
                  <span className="block text-[10px] text-muted">Menu &amp; Item</span>
                  <span className="font-mono text-xs font-bold text-foreground">{facilities.length} item</span>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-line pt-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFBA00] text-[10px] font-extrabold text-[#1C1C1C]">
                  {user.name.trim().charAt(0).toUpperCase() || "A"}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-foreground leading-tight">{user.name}</p>
                  <p className="truncate text-[10px] text-muted leading-tight">{user.email}</p>
                </div>
              </div>
            </div>
          </div>

          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Menu utama</p>
          <nav className="mt-2 flex flex-col gap-1">
            {MITRA_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const isLockedTab = isSubscriptionLocked && tab.key !== "langganan";
              const needsAttention =
                tab.key === "langganan" &&
                (workspace.subscriptionStatus === "EXPIRING_SOON" ||
                  workspace.subscriptionStatus === "SUSPENDED" ||
                  workspace.subscriptionStatus === "TERMINATION_REQUESTED" ||
                  workspace.subscriptionStatus === "PENDING_DELETION");
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectTab(tab.key)}
                  aria-current={isActive ? "page" : undefined}
                  aria-disabled={isLockedTab || undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-accent text-accent-foreground shadow-sm"
                      : isLockedTab
                        ? "text-muted/70 hover:bg-status-cancelled/10 hover:text-foreground"
                        : "text-foreground/70 hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </span>
                  {needsAttention ? (
                    <span className="rounded-full bg-status-cancelled px-2 py-0.5 text-[10px] font-bold text-white">
                      !
                    </span>
                  ) : isLockedTab ? (
                    <span className="rounded-full border border-status-cancelled/35 bg-status-cancelled/10 px-1.5 py-0.5 text-[9px] font-bold text-status-cancelled">
                      Terkunci
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="mt-auto w-full border-t border-line pt-4">
            <div className="block w-full">
              <SignOutButton />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 w-full flex-1 px-4 pb-14 pt-5 sm:px-6 lg:px-8 lg:pl-[304px] lg:pt-16">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          {/* Kepala halaman */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
                {TAB_META[activeTab].title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {TAB_META[activeTab].description}
              </p>
            </div>
            <p className="shrink-0 text-xs text-muted">
              Masuk sebagai{" "}
              <span className="font-semibold text-foreground">{user.name}</span>
            </p>
          </div>

        {/* Peringatan Masa Langganan (H-7, Ditangguhkan, atau Putus Kontrak) */}
        {workspace.subscriptionStatus === "EXPIRING_SOON" && (
          <div className="p-4 sm:p-5 rounded-panel border border-status-expired/45 bg-status-expired/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-status-expired">
                Peringatan Batas Langganan (H-{workspace.daysRemaining ?? 7})
              </span>
              <p className="text-sm font-semibold text-foreground mt-0.5">
                Paket langganan {wsName} berakhir dalam{" "}
                <span className="font-mono">{workspace.daysRemaining} hari</span> (
                {workspace.subscriptionExpiresAt?.slice(0, 10)}). Perpanjang sebelum tampilan mitra ditangguhkan otomatis dari website utama.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("langganan")}
              className="px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-bold shrink-0 cursor-pointer"
            >
              Perpanjang Langganan
            </button>
          </div>
        )}

        {(workspace.subscriptionStatus === "SUSPENDED" ||
          workspace.subscriptionStatus === "TERMINATION_REQUESTED" ||
          workspace.subscriptionStatus === "PENDING_DELETION") && (
          <div className="p-4 sm:p-5 rounded-panel border border-status-cancelled/45 bg-status-cancelled/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-status-cancelled">
                {workspace.deletionStatus === "CONTRACT_TERMINATED"
                  ? "Kontrak Diputus · Menunggu Persetujuan Hapus Super Admin"
                  : workspace.deletionStatus === "AUTO_EXPIRED_30D"
                    ? "Kedaluwarsa > 1 Bulan · Dijadwalkan Hapus Permanen"
                    : "Mitra Ditangguhkan Sementara di Web Utama"}
              </span>
              <p className="text-sm font-medium text-foreground mt-0.5">
                {workspace.deletionStatus === "NONE"
                  ? `Masa aktif paket Anda telah habis ${workspace.daysExpired} hari lalu. Mitra disembunyikan dari publik sampai Anda memperpanjang paket. Jika tidak diperpanjang hingga 1 bulan ke depan, mitra akan masuk antrean penghapusan otomatis (dengan persetujuan Super Admin).`
                  : "Anda masih dapat mengaktifkan kembali kemitraan dengan memilih paket perpanjangan sebelum Super Admin menyetujui penghapusan permanen."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectTab("langganan")}
              className="px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-bold shrink-0 cursor-pointer"
            >
              Kelola &amp; Perpanjang
            </button>
          </div>
        )}

        {subscriptionLockAlert && (
          <div
            role="alert"
            className="p-4 rounded-panel border border-status-expired/50 bg-[#FFBA00]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FFBA00]">
                Akses Fitur Dibatasi
              </span>
              <p className="text-sm font-semibold text-foreground">{subscriptionLockAlert}</p>
            </div>
            <button
              type="button"
              onClick={() => setSubscriptionLockAlert(null)}
              className="px-3 py-1.5 rounded-control border border-line bg-surface text-xs font-semibold text-foreground hover:bg-surface-muted shrink-0 cursor-pointer"
            >
              Tutup Notifikasi
            </button>
          </div>
        )}

        {/* TAB 1: KEUANGAN & REKAP PEMINJAMAN (DENGAN GRAFIK + DOWNLOAD + AKSI BATALKAN) */}
        {activeTab === "keuangan" && (
          <div className="space-y-6">
            <RevenueReportSection
              mode="admin"
              entityName={wsName}
              organizationId={workspace.id}
              bookings={bookingRecap.map((b) => ({
                id: b.id,
                title: b.title,
                date: b.date,
                roomId: b.roomId,
                roomName: b.roomName,
                workspaceName: wsName,
                durationHours: b.durationHours,
                totalPrice: b.totalPrice,
                platformFee: b.platformFee,
                vendorNet: b.vendorNet,
                status: b.status,
              }))}
              adminExtras={{
                city: workspace.city,
                address: workspace.address,
                rating: workspace.rating,
                subscriptionPlan: workspace.subscriptionPlan,
                subscriptionFee: workspace.subscriptionFee,
                subscriptionStatus: workspace.subscriptionStatus,
                daysRemaining: workspace.daysRemaining,
                allTimeGross: grossRevenue,
                allTimeCommission: platformFeeCut,
                allTimeNet: netRevenue,
                rooms: rooms.map((rm) => ({
                  id: rm.id,
                  name: rm.name,
                  type: rm.type,
                  capacity: rm.capacity,
                  pricePerHour: rm.pricePerHour,
                  openTime: rm.openTime,
                  closeTime: rm.closeTime,
                  isActive: rm.isActive,
                })),
                facilities: facilities.map((fc) => ({
                  name: fc.name,
                  category: fc.category,
                  price: fc.price,
                  servings: fc.servings,
                })),
                roomBreakdown,
                detailedBookings: bookingRecap,
              }}
            />

            <MitraFinancialRecap
              workspaceName={wsName}
              grossRevenue={grossRevenue}
              platformFeeCut={platformFeeCut}
              netRevenue={netRevenue}
              subscriptionFee={workspace.subscriptionFee}
              subscriptionStatus={workspace.subscriptionStatus}
              roomBreakdown={roomBreakdown}
              bookingRecap={bookingRecap}
              onCancelBooking={(item) => {
                setCancelReason("");
                setCancelTarget({
                  id: item.id,
                  title: item.title,
                  roomName: item.roomName,
                  date: `${item.date} (${item.startTime}–${item.endTime})`,
                  customerName: item.customerName,
                });
              }}
            />
          </div>
        )}

        {/* TAB 2: KONTROL SLOT, PREVIEW RUANGAN & HALAMAN ASLI MITRA */}
        {activeTab === "jadwal" && (
          <div className="space-y-6">
            {/* Preview Full Halaman Asli Mitra di Website Utama & Ruangan Aktif */}
            <section className="rounded-panel border border-line bg-surface overflow-hidden shadow-xs">
              <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/40 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  {wsLogoUrl ? (
                    <img
                      src={wsLogoUrl}
                      alt={`Logo ${wsShortName}`}
                      className="h-10 w-10 rounded-xl object-cover border border-line bg-surface shrink-0"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1C1C1C] text-xs font-extrabold text-[#FFBA00]">
                      {wsShortName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-foreground truncate">
                      Preview Live - {activeRoom?.name ?? wsName}
                    </h2>
                    <p className="text-[11px] text-muted truncate">
                      {wsName} · {activeRoom ? `${activeRoom.capacity} org · Rp ${activeRoom.pricePerHour.toLocaleString("id-ID")}/jam (${activeRoom.openTime.replace(":", ".")}–${activeRoom.closeTime.replace(":", ".")})` : wsCity}
                    </p>
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:w-auto">
                  <div className="col-span-1 inline-flex w-fit rounded-full border border-line bg-background p-0.5 text-[11px] font-semibold sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => setKontrolPreviewViewport("desktop")}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        kontrolPreviewViewport === "desktop"
                          ? "bg-[#FFBA00] text-[#1C1C1C]"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setKontrolPreviewViewport("mobile")}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        kontrolPreviewViewport === "mobile"
                          ? "bg-[#FFBA00] text-[#1C1C1C]"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      Mobile
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewRefreshNonce((n) => n + 1)}
                    className="min-h-10 rounded-full border border-line bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer"
                  >
                    Muat Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowKontrolLivePage((v) => !v)}
                    className="col-span-2 min-h-10 rounded-full border border-line bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted cursor-pointer sm:col-span-1"
                  >
                    {showKontrolLivePage ? "Sembunyikan Preview" : "Tampilkan Preview Halaman Asli"}
                  </button>
                  <Link
                    href={`/workspace/${workspace.slug}`}
                    target="_blank"
                    className="col-span-2 inline-flex min-h-10 items-center justify-center rounded-full bg-[#FFBA00] px-3.5 py-1.5 text-xs font-bold text-[#1C1C1C] transition-colors hover:bg-[#FFD04D] sm:col-span-1"
                  >
                    Buka Halaman Asli ↗
                  </Link>
                </div>
              </div>

              {showKontrolLivePage && (
                <div className="p-3 sm:p-4 bg-background/70 flex flex-col items-center">
                  <div
                    className={`overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-all duration-300 ${
                      kontrolPreviewViewport === "mobile"
                        ? "w-full max-w-[400px]"
                        : "w-full"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted/70 px-3 py-1.5 text-[10px] font-mono text-muted">
                      <span className="truncate">
                        veteranspace/workspace/{workspace.slug}
                      </span>
                      <span className="shrink-0 text-status-done font-semibold">Live Website</span>
                    </div>
                    <iframe
                      key={`kontrol-iframe-${workspace.slug}-${previewRefreshNonce}`}
                      title={`Preview Halaman Asli ${wsName}`}
                      src={`/workspace/${workspace.slug}`}
                      className="w-full h-[540px] bg-background"
                    />
                  </div>
                </div>
              )}
            </section>
            <section className="rounded-panel border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4">
              <div className="order-2 space-y-2.5 border-t border-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">
                    Pilih Ruangan untuk Dikontrol ({rooms.length} ruangan):
                  </span>
                  <span className="text-[11px] text-muted">
                    Klik kartu ruangan untuk mengatur slot jamnya
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {rooms.map((rm) => {
                    const selected = activeRoom?.id === rm.id;
                    const roomThumb =
                      rm.imageUrl || wsImageUrl || "/images/workspaces/hero-atrium.webp";
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => handleRoomChange(rm.id)}
                        className={`flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-[#FFBA00] bg-[#FFBA00]/12 shadow-xs"
                            : "border-line bg-background hover:bg-surface-muted"
                        }`}
                      >
                        <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-muted">
                          <img
                            src={roomThumb}
                            alt={rm.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-foreground truncate">
                              {rm.name}
                            </span>
                            {rm.isActive === false && (
                              <span className="shrink-0 rounded bg-status-cancelled/15 px-1.5 py-0.5 text-[9px] font-bold text-status-cancelled">
                                OFF
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted truncate">
                            {rm.capacity} org · {rm.openTime.replace(":", ".")}–{rm.closeTime.replace(":", ".")}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] font-bold text-[#B45309] dark:text-[#FFBA00]">
                            Rp {rm.pricePerHour.toLocaleString("id-ID")}/jam
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="order-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDateChange(shiftIso(selectedDateISO, -1))}
                  aria-label="Hari sebelumnya"
                  title="Hari sebelumnya"
                  className="w-8 h-8 rounded-full bg-surface-muted text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] flex items-center justify-center transition-colors duration-200 ease-out cursor-pointer"
                                  >
                                    <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                    </svg>
                </button>
                <button
                  type="button"
                  onClick={() => handleDateChange(toISO(new Date()))}
                  className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => handleDateChange(shiftIso(selectedDateISO, 1))}
                  aria-label="Hari berikutnya"
                  title="Hari berikutnya"
                  className="w-8 h-8 rounded-full bg-surface-muted text-foreground hover:bg-[#FFBA00] hover:text-[#1C1C1C] flex items-center justify-center transition-colors duration-200 ease-out cursor-pointer"
                                  >
                                    <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                    </svg>
                </button>
                <input
                  type="date"
                  aria-label="Pilih tanggal kontrol slot"
                  value={selectedDateISO}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="px-3 py-1.5 rounded-control border border-line bg-background text-xs font-mono text-foreground"
                />
                <button
                  type="button"
                  onClick={() => {
                    setTargetSlotForManual(null);
                    setIsManualBookingOpen(true);
                  }}
                  className="px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold cursor-pointer transition-colors"
                >
                  + Tambah Jadwal Walk-In
                </button>
              </div>
            </section>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-panel border border-line bg-surface">
                <span className="text-xs text-muted block">Slot Kosong ({activeRoom?.name})</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-status-done mt-1 block">
                  {stats.slotKosong}
                </span>
              </div>
              <div className="p-4 rounded-panel border border-line bg-surface">
                <span className="text-xs text-muted block">Jadwal Terisi</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-accent mt-1 block">
                  {stats.jadwalTerisi}
                </span>
              </div>
              <div className="p-4 rounded-panel border border-line bg-surface">
                <span className="text-xs text-muted block">Sesi Dibatalkan</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-status-cancelled mt-1 block">
                  {stats.pembatalanPeriode}
                </span>
              </div>
              <div className="p-4 rounded-panel border border-line bg-surface">
                <span className="text-xs text-muted block">Total Sesi Bulan Ini</span>
                <span className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1 block">
                  {stats.totalPemakaian}
                </span>
              </div>
            </div>

            {timelineError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-status-cancelled/40 bg-status-cancelled/10 px-4 py-3"
              >
                <span className="text-sm text-foreground">{timelineError}</span>
                <button
                  type="button"
                  onClick={() =>
                    fetchTimelineData(selectedDateISO, activeRoom?.id ?? activeRoomId)
                  }
                  className="cursor-pointer rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
                >
                  Coba lagi
                </button>
              </div>
            )}

            <div className={isPending ? "opacity-60 transition-opacity" : ""}>
              <AdminTimelineView
                slots={slots}
                dateFormatted={`${formatDateIndonesian(selectedDateObj)} (${dateDMY})`}
                roomName={activeRoom?.name}
                onViewDetail={(slot) => setSelectedSlotForDetail(slot)}
                onManualFill={handleManualFill}
                onLockSlot={handleLockSlot}
              />
            </div>
          </div>
        )}

        {/* TAB 3: KELOLA TEMPAT, RUANGAN & FASILITAS */}
        {activeTab === "katalog" && (
          <div className="space-y-8">
            {/* Bagian 1: Ubah Tentang Tempat / Caption Workspace */}
            <section className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-5">
              <div className="flex flex-col items-start gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    Profil & Caption Tempat ({wsShortName})
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Perubahan nama, caption deskripsi, atau alamat akan langsung tampil di katalog publik.
                  </p>
                </div>
                <Link
                  href={`/workspace/${workspace.slug}`}
                  className="group relative inline-block text-xs font-semibold text-accent no-underline after:absolute after:bottom-[-3px] after:right-0 after:h-px after:w-0 after:bg-current after:transition-all after:duration-300 hover:after:left-0 hover:after:right-auto hover:after:w-full"
                >
                  Pratinjau Halaman Publik
                </Link>
              </div>

              <form onSubmit={handleSaveWorkspaceInfo} className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 items-start">
                <div className="space-y-4">
                  <div>
                    <label htmlFor="ws-name" className="block text-xs font-semibold text-muted mb-1">
                      Nama Tempat Lengkap
                    </label>
                    <input
                      id="ws-name"
                      type="text"
                      required
                      value={wsName}
                      onChange={(e) => setWsName(e.target.value)}
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>

                  <div>
                    <label htmlFor="ws-short" className="block text-xs font-semibold text-muted mb-1">
                      Nama Singkat / Brand
                    </label>
                    <input
                      id="ws-short"
                      type="text"
                      required
                      value={wsShortName}
                      onChange={(e) => setWsShortName(e.target.value)}
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>

                  <div>
                    <label htmlFor="ws-desc" className="block text-xs font-semibold text-muted mb-1">
                      Caption / Deskripsi Tentang Tempat
                    </label>
                    <textarea
                      id="ws-desc"
                      rows={4}
                      value={wsDescription}
                      onChange={(e) => setWsDescription(e.target.value)}
                      placeholder="Ceritakan keunggulan suasana, fasilitas utama, dan kenyamanan tempat Anda..."
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>

                  <div>
                    <label htmlFor="ws-addr" className="block text-xs font-semibold text-muted mb-1">
                      Alamat Lengkap
                    </label>
                    <input
                      id="ws-addr"
                      type="text"
                      value={wsAddress}
                      onChange={(e) => setWsAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>

                  <div>
                    <label htmlFor="ws-city" className="block text-xs font-semibold text-muted mb-1">
                      Kota / Area
                    </label>
                    <input
                      id="ws-city"
                      type="text"
                      value={wsCity}
                      onChange={(e) => setWsCity(e.target.value)}
                      placeholder="Surabaya, Sidoarjo, Mojokerto, Malang, Gresik..."
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-5">
                  <ImageUploadField
                    label="Logo Mitra (Tampil di Sidebar & Katalog Utama)"
                    value={wsLogoUrl}
                    onChange={setWsLogoUrl}
                    previewShape="square"
                    placeholder="Unggah logo dari perangkat atau tempel URL"
                  />
                  <ImageUploadField
                    label="Foto Sampul Tempat (Upload dari Perangkat atau URL)"
                    value={wsImageUrl}
                    onChange={setWsImageUrl}
                    previewShape="cover"
                  />
                </div>

                <div className="md:col-span-2 flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingWs}
                    className="px-5 py-2.5 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {savingWs ? "Menyimpan..." : "Simpan Perubahan Tempat"}
                  </button>
                </div>
              </form>

              {/* Preview Langsung (Kartu Katalog & Halaman Asli Mitra di Web Utama) */}
              <div className="border-t border-line pt-5 space-y-4">
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-foreground">
                      Pratinjau Tampilan di Website Utama
                    </h3>
                    <p className="max-w-xl text-[11px] leading-relaxed text-muted">
                      Foto/logo baru langsung terlihat pada preview kartu sebelum disimpan;<br className="hidden sm:block" /> klik &quot;Simpan Perubahan Tempat&quot; untuk memperbarui halaman website utama.
                    </p>
                  </div>
                  <div className="flex w-full max-w-full flex-nowrap items-center justify-center gap-1.5 overflow-x-auto text-xs font-semibold sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setKelolaPreviewTab("card")}
                      className={`min-h-9 flex-1 px-3 py-1 rounded-full text-center transition-colors cursor-pointer sm:flex-none ${
                        kelolaPreviewTab === "card"
                          ? "bg-[#FFBA00] text-[#1C1C1C]"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      Kartu Katalog
                    </button>
                    <button
                      type="button"
                      onClick={() => setKelolaPreviewTab("live")}
                      className={`min-h-9 flex-1 px-3 py-1 rounded-full text-center transition-colors cursor-pointer sm:flex-none ${
                                              kelolaPreviewTab === "live"
                          ? "bg-[#FFBA00] text-[#1C1C1C]"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      Halaman Asli Mitra
                    </button>
                  </div>
                </div>

                {kelolaPreviewTab === "card" ? (
                  <div className="max-w-md mx-auto">
                    <article className="rounded-[22px] bg-background border border-line overflow-hidden shadow-md flex flex-col">
                      <div className="relative h-48 w-full overflow-hidden bg-surface-muted">
                        {wsImageUrl ? (
                          <img
                            src={wsImageUrl}
                            alt={wsName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-muted">
                            {wsShortName}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1C1C1C]/85 via-[#1C1C1C]/20 to-black/10 pointer-events-none" />
                        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1C1C1C]/80 text-xs font-semibold text-[#FFBA00]">
                          ★ {workspace.rating.toFixed(1)}
                        </div>
                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                          <span className="px-2.5 py-1 rounded-full bg-[#1C1C1C]/75 font-semibold uppercase text-[11px]">
                            Preview Katalog
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-[#1C1C1C]/75 font-medium">
                            {rooms.filter((r) => r.isActive !== false).length} ruangan
                          </span>
                        </div>
                      </div>
                      <div className="p-5 space-y-3">
                        <div className="flex items-start gap-3">
                          {wsLogoUrl ? (
                            <img
                              src={wsLogoUrl}
                              alt={`Logo ${wsShortName}`}
                              className="h-10 w-10 rounded-xl object-cover shrink-0 border border-line bg-surface-muted"
                            />
                          ) : (
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1C1C1C] text-xs font-extrabold text-[#FFBA00]">
                              {wsShortName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <h4 className="text-base font-bold text-foreground truncate">{wsName}</h4>
                            <p className="text-xs text-muted truncate">
                              {wsAddress || "Alamat belum diisi"}, {wsCity}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                          {wsDescription || "Caption / deskripsi tempat Anda akan muncul di sini."}
                        </p>
                      </div>
                    </article>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-line bg-background">
                    <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted/60 px-3.5 py-2 text-[11px] font-mono text-muted">
                      <span className="truncate">/workspace/{workspace.slug}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewRefreshNonce((n) => n + 1)}
                          className="text-xs font-sans font-semibold text-foreground hover:text-accent cursor-pointer"
                        >
                          Muat Ulang
                        </button>
                        <Link
                          href={`/workspace/${workspace.slug}`}
                          target="_blank"
                          className="text-xs font-sans font-bold text-[#B45309] dark:text-[#FFBA00] hover:underline"
                        >
                          Buka Tab Baru ↗
                        </Link>
                      </div>
                    </div>
                    <iframe
                      key={`kelola-iframe-${workspace.slug}-${previewRefreshNonce}`}
                      title={`Preview Halaman Publik ${wsName}`}
                      src={`/workspace/${workspace.slug}`}
                      className="w-full h-[520px] bg-background"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Bagian 2: Kelola Ruangan yang Disewakan */}
            <section className="space-y-4">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    Ruangan yang Disewakan
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Tambah ruangan baru, ubah tarif sewa per jam, atau sesuaikan deskripsi ruangan.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateRoomModal}
                  className="w-full px-4 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                >
                  + Tambah Ruangan Baru
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="mb-3 flex items-center gap-3">
                    <h3 className="text-sm font-bold text-foreground">Ruangan Aktif</h3>
                    <span className="rounded-full bg-status-done/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-status-done">
                      {rooms.filter((r) => r.isActive !== false).length} aktif
                    </span>

                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {rooms.filter((r) => r.isActive !== false).map((rm) => {
                  const roomImg =
                    rm.imageUrl || wsImageUrl || "/images/workspaces/hero-atrium.webp";
                  return (
                  <div
                    key={rm.id}
                    className={`p-4 rounded-panel border border-line bg-surface flex flex-col justify-between gap-4 ${
                      rm.isActive === false ? "opacity-70" : ""
                    }`}
                  >
                    <div>
                      <div className="relative mb-3 aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-surface-muted">
                        <img
                          src={roomImg}
                          alt={rm.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1C1C1C]/80 px-2.5 py-0.5 text-[10px] font-bold text-[#FFBA00] backdrop-blur-sm">
                          {rm.type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-foreground truncate">{rm.name}</h3>
                        <span className="text-xs font-mono text-muted tabular-nums shrink-0">
                          {rm.openTime}–{rm.closeTime}
                        </span>
                      </div>
                      <p className="text-xs text-muted mt-1 line-clamp-2">
                        {rm.description || "Belum ada deskripsi ruangan."}
                      </p>
                      <div className="mt-2.5 rounded-control border border-line bg-background/70 px-2.5 py-2 text-[11px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#B45309] dark:text-[#FFBA00]">
                            {rm.reviewCount && rm.reviewCount > 0
                              ? `★ ${(rm.avgRating ?? 0).toFixed(1)} (${rm.reviewCount} ulasan)`
                              : "Belum ada ulasan"}
                          </span>
                          {rm.topReasonTag && (
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-foreground truncate max-w-[145px]">
                              {rm.topReasonTag}
                            </span>
                          )}
                        </div>
                        {rm.latestReviewComment && (
                          <p className="text-[10.5px] text-muted italic line-clamp-2">
                            &ldquo;{rm.latestReviewComment}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-line">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-muted">Kapasitas {rm.capacity} org</span>
                        <span className="font-bold font-mono text-accent">
                          Rp {rm.pricePerHour.toLocaleString("id-ID")}/jam
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                        <button
                          type="button"
                          onClick={() => openEditRoomModal(rm)}
                          className="w-full px-3 py-1.5 rounded-control bg-[#F0F0F0] text-[#1C1C1C] hover:bg-[#E5E5E5] text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                                                  >
                                                    Ubah Ruangan
                        </button>
                        {rm.isActive === false ? (
                          <button
                            type="button"
                            onClick={() => handleToggleRoomActive(rm, true)}
                            className="px-3 py-1.5 rounded-control border border-[#FFBA00] bg-[#FFBA00] text-[#172033] hover:bg-[#FFD04D] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Aktifkan
                          </button>
                        ) : (
                          rooms.filter((r) => r.isActive !== false).length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeactivateRoom(rm)}
                              className="px-3 py-1.5 rounded-control border border-[#FFBA00] bg-[#FFBA00] text-[#172033] hover:bg-[#FFD04D] text-xs font-semibold cursor-pointer transition-colors"
                                                          >
                                                            Nonaktifkan
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })}
                  </div>
                </div>

                {rooms.some((r) => r.isActive === false) && (
                  <div>
                    <div className="mb-3 flex items-center gap-3">
                      <h3 className="text-sm font-bold text-muted">Ruangan Nonaktif</h3>
                      <span className="rounded-full bg-status-cancelled/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-status-cancelled">
                        {rooms.filter((r) => r.isActive === false).length} nonaktif
                      </span>
  
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {rooms.filter((r) => r.isActive === false).map((rm) => {
                        const roomImg =
                          rm.imageUrl || wsImageUrl || "/images/workspaces/hero-atrium.webp";
                        return (
                        <div
                          key={rm.id}
                          className="p-4 rounded-panel border border-line bg-surface flex flex-col justify-between gap-4 opacity-75"
                        >
                          <div>
                            <div className="relative mb-3 aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-surface-muted">
                              <img
                                src={roomImg}
                                alt={rm.name}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute left-2.5 top-2.5 rounded-full bg-status-cancelled px-2.5 py-0.5 text-[10px] font-bold text-white">
                                NONAKTIF
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-base font-bold text-foreground truncate">{rm.name}</h3>
                              <span className="text-xs font-mono text-muted tabular-nums shrink-0">{rm.openTime}–{rm.closeTime}</span>
                            </div>
                            <p className="text-xs text-muted mt-1 line-clamp-2">{rm.description || "Belum ada deskripsi ruangan."}</p>
                          </div>
                          <div className="space-y-3 pt-3 border-t border-line">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="text-muted">Kapasitas {rm.capacity} org</span>
                              <span className="font-bold font-mono text-accent">Rp {rm.pricePerHour.toLocaleString("id-ID")}/jam</span>
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                              <button type="button" onClick={() => openEditRoomModal(rm)} className="w-full px-3 py-1.5 rounded-control bg-[#F0F0F0] text-[#1C1C1C] hover:bg-[#E5E5E5] text-xs font-semibold cursor-pointer transition-colors sm:w-auto">Ubah Ruangan</button>
                              <button type="button" onClick={() => handleToggleRoomActive(rm, true)} className="px-3 py-1.5 rounded-control border border-[#FFBA00] bg-[#FFBA00] text-[#172033] hover:bg-[#FFD04D] text-xs font-semibold cursor-pointer transition-colors">Aktifkan</button>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Bagian 3: Kelola Menu Kafe, Paket Rekomendasi & Fasilitas */}
            <section className="space-y-4">
              <div className="flex w-full min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="w-full min-w-0 max-w-none overflow-x-auto">
                  <h2 className="w-max whitespace-nowrap text-base sm:text-lg font-bold text-foreground">
                    Menu Kafe, Paket Rekomendasi &amp; Fasilitas
                  </h2>
                  <p className="w-max whitespace-nowrap text-xs text-muted mt-0.5">
                    Kelola menu makanan/minuman, paket rombongan (untuk beberapa orang), dan peralatan tambahan yang dapat dipesan user.
                  </p>
                </div>

                <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("MENU_PACKAGE")}
                    className="w-full px-3.5 py-2 rounded-control border border-[#FFBA00] bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    + Paket Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("MENU")}
                    className="w-full px-3.5 py-2 rounded-control border border-[#FFBA00] bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    + Menu Satuan
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("EQUIPMENT")}
                    className="w-full px-4 py-2 rounded-control border border-[#FFBA00] bg-[#FFBA00] hover:bg-[#FFD04D] text-[#172033] text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    + Tambah Fasilitas
                  </button>
                </div>
              </div>

              {facilities.length === 0 ? (
                <div className="p-8 rounded-panel border border-line bg-surface text-center text-sm text-muted">
                  Belum ada menu atau fasilitas terdaftar.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {facilities.map((fac) => {
                    const catLabel =
                      fac.category === "MENU_PACKAGE"
                        ? fac.servings
                          ? `Paket Rekomendasi (${fac.servings} Org)`
                          : "Paket Menu"
                        : fac.category === "MENU" || fac.category === "BEVERAGE"
                          ? "Menu Kafe"
                          : fac.category === "COMFORT"
                            ? "Kenyamanan"
                            : "Peralatan";
                    const fallbackImageUrl = fac.name.toLowerCase().includes("whiteboard")
                                          ? "/images/papan.webp"
                                          : fac.name.toLowerCase().includes("proyektor")
                                            ? "/images/proyektor.webp"
                        : fac.name.toLowerCase().includes("kopi")
                          ? "/images/menu/iced-latte.webp"
                          : fac.name.toLowerCase().includes("matcha")
                            ? "/images/menu/matcha-latte.webp"
                            : fac.name.toLowerCase().includes("platter")
                              ? "/images/menu/mix-platter.webp"
                              : fac.name.toLowerCase().includes("katsu")
                                ? "/images/menu/chicken-katsu.webp"
                                : fac.category === "MENU_PACKAGE"
                                  ? "/images/menu/coffee-pastry-pkg.webp"
                                  : "/images/workspaces/study-cafe-lounge.webp";
                    const displayImageUrl = fac.imageUrl || fallbackImageUrl;
                    return (
                      <div
                        key={fac.id}
                        className="p-4 rounded-panel border border-line bg-surface flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="mb-3 aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-muted border border-line">
                            <img
                              src={displayImageUrl}
                              alt={fac.name}
                              className="h-full w-full object-cover object-center"
                            />
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-sm font-bold text-foreground block">
                                {fac.name}
                              </span>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-control text-[11px] font-semibold bg-background border border-line text-muted uppercase">
                                {catLabel}
                              </span>
                            </div>
                            <span className="text-sm font-bold font-mono text-accent tabular-nums shrink-0">
                              Rp {fac.price.toLocaleString("id-ID")}
                            </span>
                          </div>
                          {fac.description && (
                            <p className="text-xs text-muted mt-2 line-clamp-2 leading-relaxed">
                              {fac.description}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 pt-2 border-t border-line sm:grid-cols-[minmax(0,1fr)_auto]">
                          <button
                            type="button"
                            onClick={() => openEditFacilityModal(fac)}
                            className="w-full px-3 py-1.5 rounded-control bg-[#F0F0F0] text-[#1C1C1C] hover:bg-[#E5E5E5] text-xs font-semibold cursor-pointer sm:w-auto"
                                                      >
                                                        Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFacility(fac)}
                            className="px-3 py-1.5 rounded-control border border-red-500 bg-red-600 text-white hover:bg-red-700 text-xs font-semibold cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB BARU: PANEL KHUSUS INFORMASI TENTANG MITRA */}
        {activeTab === "tentang" && (
          <form onSubmit={handleSaveProfileInfo} className="space-y-6">
            {/* 1. Cerita Brand & Info Akses */}
            <section className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-5">
              <div className="flex flex-col items-start gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    Cerita Brand &amp; Informasi Lokasi
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Konten ini tampil penuh pada tab &quot;Tentang Mitra&quot; di halaman workspace publik Anda.
                  </p>
                </div>
                <Link
                  href={`/workspace/${workspace.slug}?tab=about`}
                  target="_blank"
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[#FFBA00] px-3.5 py-2 text-center text-xs font-bold text-[#1C1C1C] transition-colors hover:bg-[#FFD04D] sm:w-auto"
                >
                  Lihat Halaman Tentang Mitra ↗
                </Link>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="about-story" className="block text-xs font-semibold text-muted mb-1">
                    Cerita / Deskripsi Lengkap Tentang Mitra
                  </label>
                  <textarea
                    id="about-story"
                    rows={4}
                    value={aboutStory}
                    onChange={(e) => setAboutStory(e.target.value)}
                    placeholder="Ceritakan konsep tempat, suasana kerja, keunggulan internet/akustik, dan kenyamanan bagi mahasiswa atau tim kerja..."
                    className="w-full px-3.5 py-2.5 rounded-control border border-line bg-background text-sm text-foreground"
                  />
                </div>

                <div>
                  <label htmlFor="access-note" className="block text-xs font-semibold text-muted mb-1">
                    Akses Lokasi, Patokan &amp; Info Parkir
                  </label>
                  <textarea
                    id="access-note"
                    rows={2}
                    value={accessNote}
                    onChange={(e) => setAccessNote(e.target.value)}
                    placeholder="Misal: 5 menit dari kampus UPN, akses dari Jl. Raya Rungkut Madya, parkir motor & mobil gratis di halaman."
                    className="w-full px-3.5 py-2.5 rounded-control border border-line bg-background text-sm text-foreground"
                  />
                </div>
              </div>
            </section>

            {/* 2. Jam Operasional & Kontak Resmi */}
            <section className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
              <div className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-foreground border-b border-line pb-3">
                  Jam Operasional Umum
                </h2>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="op-weekdays" className="block text-xs font-semibold text-muted mb-1">
                      Senin – Jumat
                    </label>
                    <input
                      id="op-weekdays"
                      type="text"
                      value={opWeekdays}
                      onChange={(e) => setOpWeekdays(e.target.value)}
                      placeholder="08.00 – 21.00 WIB"
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="op-weekend" className="block text-xs font-semibold text-muted mb-1">
                      Sabtu – Minggu
                    </label>
                    <input
                      id="op-weekend"
                      type="text"
                      value={opWeekend}
                      onChange={(e) => setOpWeekend(e.target.value)}
                      placeholder="09.00 – 21.00 WIB"
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="op-holiday" className="block text-xs font-semibold text-muted mb-1">
                      Catatan Hari Libur (Opsional)
                    </label>
                    <input
                      id="op-holiday"
                      type="text"
                      value={opHolidayNote}
                      onChange={(e) => setOpHolidayNote(e.target.value)}
                      placeholder="Tetap buka pada hari libur nasional kecuali pengumuman khusus."
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-foreground border-b border-line pb-3">
                  Kontak Resmi &amp; Peta Lokasi
                </h2>
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-wa" className="block text-xs font-semibold text-muted mb-1">
                      WhatsApp Admin Tempat
                    </label>
                    <input
                      id="contact-wa"
                      type="text"
                      value={contactWa}
                      onChange={(e) => setContactWa(e.target.value)}
                      placeholder="0812-3456-7890"
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-ig" className="block text-xs font-semibold text-muted mb-1">
                      Instagram Official
                    </label>
                    <input
                      id="contact-ig"
                      type="text"
                      value={contactIg}
                      onChange={(e) => setContactIg(e.target.value)}
                      placeholder="@namamitra.space"
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-muted mb-1">
                      Email Layanan Mitra
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="halo@mitra.id"
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-maps" className="block text-xs font-semibold text-muted mb-1">
                      Tautan Google Maps
                    </label>
                    <input
                      id="contact-maps"
                      type="text"
                      value={contactMaps}
                      onChange={(e) => setContactMaps(e.target.value)}
                      placeholder="https://maps.google.com/?q=..."
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Cocok Untuk (Vibe Tags) & Fasilitas Gedung */}
            <section className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
              <div className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-foreground">Cocok Untuk (Vibe &amp; Kebutuhan)</h2>
                  <p className="text-xs text-muted mt-0.5">Klik untuk mengaktifkan/nonaktifkan tag suasana tempat Anda.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[...new Set([...DEFAULT_VIBE_PRESETS, ...vibeTags])].map((tag) => {
                    const active = vibeTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleChipItem(vibeTags, setVibeTags, tag)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#FFBA00] border-[#FFBA00] text-[#1C1C1C]"
                            : "bg-background border-line text-muted hover:text-foreground"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={customVibeInput}
                    onChange={(e) => setCustomVibeInput(e.target.value)}
                    placeholder="Tambah tag suasana lainnya..."
                    className="flex-1 px-3 py-2 rounded-control border border-line bg-background text-xs text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = customVibeInput.trim();
                      if (val && !vibeTags.includes(val) && vibeTags.length < 12) {
                        setVibeTags((prev) => [...prev, val]);
                        setCustomVibeInput("");
                      }
                    }}
                    className="w-full px-3.5 py-2 rounded-control border border-line bg-surface-muted hover:bg-accent hover:text-accent-foreground text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    Tambah
                  </button>
                </div>
              </div>

              <div className="rounded-panel border border-line bg-surface p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-foreground">Fasilitas Gedung &amp; Area Publik</h2>
                  <p className="text-xs text-muted mt-0.5">Pilih fasilitas pendukung umum yang tersedia di lokasi.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[...new Set([...DEFAULT_AMENITY_PRESETS, ...buildingAmenities])].map((am) => {
                    const active = buildingAmenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() => toggleChipItem(buildingAmenities, setBuildingAmenities, am)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#FFBA00] border-[#FFBA00] text-[#1C1C1C]"
                            : "bg-background border-line text-muted hover:text-foreground"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {am}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={customAmenityInput}
                    onChange={(e) => setCustomAmenityInput(e.target.value)}
                    placeholder="Tambah fasilitas gedung lainnya..."
                    className="flex-1 px-3 py-2 rounded-control border border-line bg-background text-xs text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = customAmenityInput.trim();
                      if (val && !buildingAmenities.includes(val) && buildingAmenities.length < 16) {
                        setBuildingAmenities((prev) => [...prev, val]);
                        setCustomAmenityInput("");
                      }
                    }}
                    className="w-full px-3.5 py-2 rounded-control border border-line bg-surface-muted hover:bg-accent hover:text-accent-foreground text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            </section>

            {/* 4. Galeri Foto Suasana & Tata Tertib */}
            <section className="grid grid-cols-1 gap-4 items-start sm:gap-6 lg:grid-cols-2">
              <div className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-4">
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-bold text-foreground">Galeri Suasana Tempat</h2>
                    <p className="text-xs text-muted mt-0.5">Maksimal 8 foto suasana interior, area kerja, &amp; sudut kafe.</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-muted">{galleryUrls.length}/8 foto</span>
                </div>

                {galleryUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {galleryUrls.map((url, idx) => (
                      <div
                        key={`gal-item-${idx}`}
                        className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-line bg-surface-muted"
                      >
                        <img
                          src={url}
                          alt={`Galeri ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus foto galeri ${idx + 1}`}
                          className="absolute right-1.5 top-1.5 h-6 w-6 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center shadow-sm cursor-pointer hover:bg-red-700"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {galleryUrls.length < 8 && (
                  <div className="space-y-2 border-t border-line pt-4">
                    <ImageUploadField
                      label="Tambah Foto ke Galeri Suasana"
                      value={newGalleryUrl}
                      onChange={(nextUrl) => {
                        setNewGalleryUrl(nextUrl);
                        if (
                          nextUrl.startsWith("/api/uploads/") &&
                          !galleryUrls.includes(nextUrl) &&
                          galleryUrls.length < 8
                        ) {
                          setGalleryUrls((prev) => [...prev, nextUrl]);
                          setNewGalleryUrl("");
                        }
                      }}
                      previewShape="cover"
                      placeholder="Unggah langsung dari perangkat atau masukkan URL lalu klik Tambah"
                    />
                    {newGalleryUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newGalleryUrl.trim();
                          if (trimmed && !galleryUrls.includes(trimmed) && galleryUrls.length < 8) {
                            setGalleryUrls((prev) => [...prev, trimmed]);
                            setNewGalleryUrl("");
                          }
                        }}
                        className="px-4 py-2 rounded-control bg-surface-muted hover:bg-accent hover:text-accent-foreground text-xs font-semibold border border-line cursor-pointer"
                      >
                        + Masukkan URL ke Galeri
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-panel border border-line bg-surface p-4 sm:p-6 space-y-4">
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-foreground">Tata Tertib &amp; Kebijakan Penggunaan</h2>
                    <p className="text-xs text-muted mt-0.5">Ditampilkan bernomor kepada penyewa sebelum reservasi.</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-muted">{houseRules.length} poin</span>
                </div>

                <div className="space-y-2">
                  {houseRules.map((rule, idx) => (
                    <div
                      key={`edit-rule-${idx}`}
                      className="flex items-start gap-2 rounded-xl border border-line bg-background p-2.5"
                    >
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-muted font-mono text-[11px] font-bold text-foreground mt-1">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={rule}
                        onChange={(e) =>
                          setHouseRules((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item)),
                          )
                        }
                        className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap bg-transparent text-xs text-foreground py-1 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setHouseRules((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-control cursor-pointer shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={newRuleInput}
                    onChange={(e) => setNewRuleInput(e.target.value)}
                    placeholder="Tambah aturan atau kebijakan baru..."
                    className="flex-1 px-3 py-2 rounded-control border border-line bg-background text-xs text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newRuleInput.trim();
                      if (val && houseRules.length < 12) {
                        setHouseRules((prev) => [...prev, val]);
                        setNewRuleInput("");
                      }
                    }}
                    className="w-full px-3.5 py-2 rounded-control border border-line bg-surface-muted hover:bg-accent hover:text-accent-foreground text-xs font-semibold cursor-pointer transition-colors sm:w-auto"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            </section>

            {/* Tombol Simpan + Preview Live Halaman Tentang Mitra */}
            <div className="flex flex-col items-stretch gap-3 rounded-panel border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <p className="text-xs text-muted">
                Setelah disimpan, penyewa dapat langsung membaca seluruh profil ini pada tab <strong className="text-foreground">Tentang Mitra</strong> di halaman publik.
              </p>
              <button
                type="submit"
                disabled={savingProfileInfo}
                className="w-full px-6 py-2.5 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-bold cursor-pointer transition-colors disabled:opacity-60 sm:w-auto"
              >
                {savingProfileInfo ? "Menyimpan..." : "Simpan Informasi Tentang Mitra"}
              </button>
            </div>

            <div className="overflow-hidden rounded-panel border border-line bg-surface">
              <div className="flex flex-col items-start gap-2 border-b border-line bg-surface-muted/60 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 max-w-full truncate font-mono text-muted">
                  Preview Langsung: /workspace/{workspace.slug}?tab=about
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewRefreshNonce((n) => n + 1)}
                  className="shrink-0 font-semibold text-foreground hover:text-accent cursor-pointer"
                >
                  Muat Ulang Preview
                </button>
              </div>
              <iframe
                key={`tentang-iframe-${workspace.slug}-${previewRefreshNonce}`}
                title={`Preview Tentang Mitra ${wsName}`}
                src={`/workspace/${workspace.slug}?tab=about`}
                className="w-full h-[540px] bg-background"
              />
            </div>
          </form>
        )}

        {/* TAB 4: LANGGANAN & RATE CARD KEMITRAAN */}
        {activeTab === "langganan" && (
          <div className="space-y-6">
            {/* Ringkasan Status Langganan Saat Ini */}
            <section className="rounded-panel border border-line bg-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Status Paket Kemitraan VeteranSpace
                </span>
                <h2 className="text-xl font-bold text-foreground">
                  {getRateCardPlan(workspace.subscriptionPlan).label} -{" "}
                  {workspace.subscriptionStatus === "ACTIVE"
                    ? "Aktif"
                    : workspace.subscriptionStatus === "EXPIRING_SOON"
                      ? `Berakhir dalam ${workspace.daysRemaining} Hari`
                      : workspace.subscriptionStatus === "SUSPENDED"
                        ? "Ditangguhkan Sementara"
                        : "Menunggu Penghapusan"}
                </h2>
                <p className="text-xs text-muted tabular-nums">
                  Batas masa aktif:{" "}
                  <strong className="font-mono text-foreground">
                    {workspace.subscriptionExpiresAt ? workspace.subscriptionExpiresAt.slice(0, 10) : "-"}
                  </strong>
                </p>
              </div>

              <div className="flex flex-col items-end gap-2.5 shrink-0">
                <p className="text-xs font-semibold text-muted tabular-nums">
                  Biaya paket: <span className="text-foreground">Rp {workspace.subscriptionFee.toLocaleString("id-ID")}/bulan</span>
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={submittingSub}
                    onClick={() => handleSubscriptionAction("RENEW")}
                    className="px-4 py-2.5 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {submittingSub
                      ? "Mengirim Pengajuan..."
                      : `Ajukan Perpanjangan ${getRateCardPlan(selectedRenewPlan).label}`}
                  </button>
                  {(() => {
                    const waPlan = getRateCardPlan(pendingRenewalPlan || selectedRenewPlan);
                    const waUrl = buildSuperAdminWhatsAppUrl(
                      `Halo Super Admin VeteranSpace, kami pengelola mitra "${wsName}" (${user.email}) ingin konfirmasi persetujuan pengajuan langganan ${waPlan.label}. Terima kasih.`,
                    );
                    if (waUrl) {
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2.5 rounded-control bg-status-done hover:opacity-90 text-white text-xs font-bold transition-opacity"
                        >
                          Chat WA Super Admin
                        </a>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          showToast(
                            "Nomor WhatsApp Super Admin belum ditambahkan. Akan segera tersedia untuk konfirmasi langsung.",
                          )
                        }
                        className="px-3.5 py-2.5 rounded-control border border-line bg-surface-muted text-xs font-semibold text-foreground hover:bg-surface cursor-pointer"
                      >
                        Chat WA Super Admin
                      </button>
                    );
                  })()}
                </div>
              </div>
            </section>

            {pendingRenewalPlan && (
              <section
                role="status"
                className="p-4 sm:p-5 rounded-panel border border-[#FFBA00]/45 bg-[#FFBA00]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FFBA00]">
                    Pengajuan Perpanjangan Menunggu Persetujuan Super Admin
                  </span>
                  <p className="text-xs sm:text-sm font-medium text-foreground">
                    Paket yang diajukan:{" "}
                    <strong className="font-bold">{getRateCardPlan(pendingRenewalPlan).label}</strong>{" "}
                    (Rp {getRateCardPlan(pendingRenewalPlan).totalPrice.toLocaleString("id-ID")}). Masa aktif akan bertambah setelah disetujui Super Admin.
                  </p>
                </div>
              </section>
            )}

            {/* Pilihan Rate Card Perpanjangan */}
            <section className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Pilih Paket Rate Card Perpanjangan (1 Bulan – 1 Tahun)
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Pengajuan perpanjangan paket akan masuk ke antrean persetujuan Super Admin. Hubungi WhatsApp Super Admin setelah mengajukan untuk konfirmasi cepat.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {RATE_CARD_PLANS.map((plan) => {
                  const isPicked = selectedRenewPlan === plan.id;
                  return (
                    <button
                      key={`renew-${plan.id}`}
                      type="button"
                      onClick={() => setSelectedRenewPlan(plan.id)}
                      className={`text-left p-4 rounded-panel border flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                        isPicked
                          ? "border-accent bg-accent-soft"
                          : "border-line bg-surface hover:border-accent/45"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-foreground">{plan.label}</span>
                          {plan.discountLabel && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFBA00] text-[#1C1C1C]">
                              {plan.discountLabel}
                            </span>
                          )}
                        </div>
                        <div className="tabular-nums">
                          <div className="text-xl font-bold font-mono text-foreground">
                            Rp {plan.monthlyRate.toLocaleString("id-ID")}
                            <span className="text-xs font-sans font-normal text-muted">/bln</span>
                          </div>
                          <div className="text-xs font-mono text-muted">
                            Total Rp {plan.totalPrice.toLocaleString("id-ID")}
                          </div>
                        </div>
                        <p className="text-xs text-muted">{plan.summary}</p>
                      </div>
                      <span
                        className={`w-full py-1.5 rounded-control text-center text-xs font-semibold border ${
                          isPicked
                            ? "bg-accent border-accent text-accent-foreground"
                            : "bg-background border-line text-foreground"
                        }`}
                      >
                        {isPicked ? "Paket Dipilih" : "Pilih Paket"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Zona Berhenti Berlangganan / Putus Kontrak */}
            <section className="p-5 rounded-panel border border-status-cancelled/35 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h3 className="text-sm font-bold text-status-cancelled">
                  Pemutusan Kontrak Kemitraan
                </h3>
                <p className="text-xs text-muted leading-relaxed">
                  Mitra yang ditangguhkan tidak akan dihapus hingga Anda memutus kontrak secara sadar atau membiarkan masa nonaktif melewati 1 bulan penuh. Pemutusan kontrak memerlukan konfirmasi akhir dari Super Admin.
                </p>
              </div>

              {workspace.deletionStatus === "NONE" && (
                <div className="shrink-0">
                  {confirmTerminate ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmTerminate(false)}
                        className="px-3 py-2 rounded-control border border-line text-xs font-semibold text-foreground cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={submittingSub}
                        onClick={() => handleSubscriptionAction("TERMINATE_CONTRACT")}
                        className="px-3.5 py-2 rounded-control bg-red-600 text-white hover:bg-red-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Ya, Putus Kontrak
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmTerminate(true)}
                      className="px-4 py-2 rounded-control bg-red-600 text-white hover:bg-red-700 text-xs font-semibold cursor-pointer"
                    >
                      Putus Kontrak Mitra
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
        </div>
      </main>

      {/* MODAL PEMBATALAN BOOKING USER + KIRIM NOTIFIKASI */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-booking-title"
        >
          <form
            onSubmit={handleConfirmCancelBooking}
            className="w-full max-w-md rounded-panel bg-surface border border-line p-6 space-y-4 shadow-xl"
          >
            <div className="border-b border-line pb-3">
              <span className="text-xs font-semibold text-status-cancelled uppercase">
                Pembatalan Pesanan Penyewa
              </span>
              <h3 id="cancel-booking-title" className="text-lg font-bold text-foreground mt-0.5">
                Batalkan &amp; Kirim Pesan ke {cancelTarget.customerName}
              </h3>
            </div>

            <div className="p-3 rounded-control bg-background border border-line text-xs space-y-1">
              <p className="font-bold text-foreground">{cancelTarget.title}</p>
              <p className="text-muted">
                {cancelTarget.roomName} · {cancelTarget.date}
              </p>
            </div>

            <div>
              <label htmlFor="cancel-reason-input" className="block text-xs font-semibold text-muted mb-1.5">
                Alasan Pembatalan / Pesan Notifikasi untuk Penyewa
              </label>
              <textarea
                id="cancel-reason-input"
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Mohon maaf, ruangan sedang perbaikan AC mendadak. Silakan pilih ruangan atau tanggal lain."
                className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
              />
              <p className="text-[11px] text-muted mt-1">
                Pesan ini akan langsung masuk sebagai notifikasi di halaman Profil penyewa.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-control border border-line bg-background text-xs font-semibold text-foreground cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="px-4 py-2 rounded-control bg-status-cancelled hover:opacity-90 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {cancelling ? "Membatalkan..." : "Konfirmasi Batalkan & Kirim Pesan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT RUANGAN */}
      {roomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-modal-title"
        >
          <form
            onSubmit={handleSaveRoom}
            className="w-full max-w-lg rounded-panel bg-surface border border-line p-6 space-y-4 shadow-xl my-8"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id="room-modal-title" className="text-lg font-bold text-foreground">
                {editingRoom ? `Ubah Ruangan: ${editingRoom.name}` : "Tambah Ruangan Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="px-2.5 py-1 rounded-control border border-line text-xs font-semibold text-muted cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-muted mb-1">Nama Ruangan</label>
                <input
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Misal: Ruang Rapat Lantai 2"
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Tipe Ruangan</label>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                >
                  <option value="POD">Focus Pod</option>
                  <option value="MEETING_ROOM">Meeting Room</option>
                  <option value="STUDIO">Studio / Podcast</option>
                  <option value="EVENT_SPACE">Event Hall</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Kapasitas (Orang)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={roomCapacity}
                  onChange={(e) => setRoomCapacity(e.target.value)}
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Tarif Sewa / Jam (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={roomPrice}
                  onChange={(e) => setRoomPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Jam Buka</label>
                  <input
                    type="time"
                    required
                    value={roomOpen}
                    onChange={(e) => setRoomOpen(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Jam Tutup</label>
                  <input
                    type="time"
                    required
                    value={roomClose}
                    onChange={(e) => setRoomClose(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-muted mb-1">
                  Deskripsi / Caption Ruangan
                </label>
                <textarea
                  rows={2}
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  placeholder="Fasilitas dalam ruangan, pencahayaan, meja, dll."
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                />
              </div>

              <div className="sm:col-span-2">
                <ImageUploadField
                  label="Foto Ruangan (Upload dari Perangkat atau URL Opsional)"
                  value={roomImage}
                  onChange={setRoomImage}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="px-4 py-2 rounded-control border border-line bg-background text-xs font-semibold text-foreground cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRoom}
                className="px-5 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingRoom ? "Menyimpan..." : editingRoom ? "Simpan Ruangan" : "Tambah Ruangan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT FASILITAS */}
      {facModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fac-modal-title"
        >
          <form
            onSubmit={handleSaveFacility}
            className="w-full max-w-md rounded-panel bg-surface border border-line p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 id="fac-modal-title" className="text-lg font-bold text-foreground">
                {editingFac ? `Ubah Item: ${editingFac.name}` : "Tambah Menu, Paket, atau Fasilitas"}
              </h3>
              <button
                type="button"
                onClick={() => setFacModalOpen(false)}
                className="px-2.5 py-1 rounded-control border border-line text-xs font-semibold text-muted cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Nama Item</label>
                <input
                  type="text"
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="Misal: Es Kopi Susu / Paket Rapat 6 Orang"
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Kategori</label>
                  <select
                    value={facCategory}
                    onChange={(e) => setFacCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                  >
                    <option value="MENU">Menu Makanan / Minuman</option>
                    <option value="MENU_PACKAGE">Paket Menu Rekomendasi</option>
                    <option value="EQUIPMENT">Peralatan (Equipment)</option>
                    <option value="COMFORT">Kenyamanan (Comfort)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={facPrice}
                    onChange={(e) => setFacPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                  />
                </div>
              </div>

              {facCategory === "MENU_PACKAGE" && (
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">
                    Rekomendasi Untuk Berapa Orang
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={facServings}
                    onChange={(e) => setFacServings(e.target.value)}
                    placeholder="Misal: 6"
                    className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-muted mb-1">
                  Deskripsi / Isi Menu (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={facDescription}
                  onChange={(e) => setFacDescription(e.target.value)}
                  placeholder="Misal: 6 Kopi Susu + 6 Pastry + 2 Platter Kentang Goreng"
                  className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                />
              </div>

              <ImageUploadField
                label="Foto Produk Menu / Paket (Opsional)"
                value={facImageUrl}
                onChange={setFacImageUrl}
                placeholder="/images/menu/... atau unggah dari perangkat"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setFacModalOpen(false)}
                className="px-4 py-2 rounded-control border border-line bg-background text-xs font-semibold text-foreground cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingFac}
                className="px-5 py-2 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {savingFac ? "Menyimpan..." : editingFac ? "Simpan Perubahan" : "Simpan Item"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modals Kontrol Slot Ruangan */}
      <AdminSlotDetailModal
        slot={selectedSlotForDetail}
        onClose={() => setSelectedSlotForDetail(null)}
        userRole={user.role}
        onEditBooking={(slot) => {
          setSelectedSlotForDetail(null);
          setSelectedSlotForEdit(slot);
        }}
        onCancelBooking={(slot) => {
          setCancelReason("");
          setCancelTarget({
            id: slot.id,
            title: slot.eventName,
            roomName: activeRoom?.name ?? "Ruangan",
            date: `${slot.date} (${slot.timeSlot})`,
            customerName: slot.personInCharge || "Penyewa",
          });
        }}
      />

      <AdminManualBookingModal
        isOpen={isManualBookingOpen}
        onClose={() => {
          setIsManualBookingOpen(false);
          setTargetSlotForManual(null);
        }}
        organizations={orgFilterList}
        targetSlot={targetSlotForManual}
        activeDate={dateDMY}
        dateISO={selectedDateISO}
        userRole="ADMIN"
        userOrganizationId={workspace.id}
        onSubmit={handleSubmitManualBooking}
      />

      <AdminEditBookingModal
        isOpen={Boolean(selectedSlotForEdit)}
        onClose={() => setSelectedSlotForEdit(null)}
        slot={selectedSlotForEdit}
        organizations={orgFilterList}
        onSave={handleSaveEditBooking}
      />

      {toastNotice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-panel bg-foreground text-background text-xs font-semibold shadow-lg"
        >
          {toastNotice}
        </div>
      )}
    </div>
  );
}
