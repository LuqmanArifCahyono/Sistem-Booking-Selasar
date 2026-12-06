"use client";

import React, { useCallback, useState, useTransition } from "react";
import Image from "next/image";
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
}

export interface MitraFacilityItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description?: string | null;
  servings?: number | null;
}

export interface MitraWorkspaceOption {
  id: string;
  name: string;
  shortName: string;
  slug: string;
}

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
    rating: number;
    subscriptionPlan: string;
    subscriptionFee: number;
    subscriptionStatus: string;
    subscriptionExpiresAt: string | null;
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
  const [activeTab, setActiveTab] = useState<"keuangan" | "jadwal" | "katalog" | "langganan">("keuangan");
  const [selectedRenewPlan, setSelectedRenewPlan] = useState(workspace.subscriptionPlan || "6_MONTHS");
  const [submittingSub, setSubmittingSub] = useState(false);
  const [confirmTerminate, setConfirmTerminate] = useState(false);
  const [rooms, setRooms] = useState<MitraRoomItem[]>(initialRooms);
  const [facilities, setFacilities] = useState<MitraFacilityItem[]>(initialFacilities);
  const [activeRoomId, setActiveRoomId] = useState<string>(initialActiveRoomId);
  const [selectedDateISO, setSelectedDateISO] = useState<string>(initialDateISO);
  const [slots, setSlots] = useState<AdminTimelineSlot[]>(initialSlots);
  const [stats, setStats] = useState<AdminStats>(initialStats);
  const [isPending, startTransition] = useTransition();

  // Sync props when switching workspace as Super Admin or refreshing
  const [prevWorkspaceId, setPrevWorkspaceId] = useState(workspace.id);
  if (workspace.id !== prevWorkspaceId) {
    setPrevWorkspaceId(workspace.id);
    setRooms(initialRooms);
    setFacilities(initialFacilities);
    setActiveRoomId(initialActiveRoomId);
    setSlots(initialSlots);
    setStats(initialStats);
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
  const [savingWs, setSavingWs] = useState(false);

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
  const [savingFac, setSavingFac] = useState(false);

  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastNotice(message);
    setTimeout(() => setToastNotice(null), 4000);
  }, []);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];
  const [y, m, d] = selectedDateISO.split("-").map(Number);
  const selectedDateObj = new Date(y, m - 1, d);
  const dateDMY = formatDateDMY(selectedDateObj);

  const fetchTimelineData = useCallback(
    async (isoDateStr: string, roomId: string) => {
      try {
        const res = await fetch(
          `/api/admin/timeline?date=${isoDateStr}&roomId=${encodeURIComponent(roomId)}`,
        );
        if (!res.ok) throw new Error("Gagal memuat jadwal");
        const json = await res.json();
        if (json.ok && json.data) {
          setSlots(json.data.slots);
          setStats(json.data.stats);
        }
      } catch (err) {
        console.error("Gagal sinkronisasi jadwal ruangan:", err);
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
      colorHex: "#F59E0B",
      dotClass: "bg-amber-500",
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
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal memperbarui profil tempat.");
        return;
      }
      router.refresh();
      showToast("Profil & caption tempat berhasil diperbarui.");
    } catch {
      showToast("Kesalahan jaringan saat menyimpan info tempat.");
    } finally {
      setSavingWs(false);
    }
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
    setFacModalOpen(true);
  };

  const openEditFacilityModal = (fac: MitraFacilityItem) => {
    setEditingFac(fac);
    setFacName(fac.name);
    setFacCategory(fac.category);
    setFacPrice(String(fac.price));
    setFacDescription(fac.description ?? "");
    setFacServings(fac.servings ? String(fac.servings) : "");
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

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: workspace.id,
          name: facName,
          category: facCategory,
          price: Number(facPrice),
          description: facDescription.trim() || null,
          servings:
            facCategory === "MENU_PACKAGE" && facServings
              ? Number(facServings)
              : null,
        }),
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
        showToast(`Perpanjangan ${plan.label} berhasil. Mitra Anda aktif kembali di VeteranSpace.`);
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
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground flex flex-col lg:pl-64 bg-[radial-gradient(circle_at_12%_18%,rgba(109,151,115,0.20),transparent_32%),radial-gradient(circle_at_88%_8%,rgba(255,186,0,0.16),transparent_28%)] bg-fixed">
      <DefaultPasswordBanner mustChange={user.mustChangePassword} />

      {/* Header Khusus Panel Mitra Workspace */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:hidden">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="relative w-9 h-9 rounded-control overflow-hidden border border-line shrink-0"
            >
              <Image src="/hanni.jpg" alt="Logo VeteranSpace" fill className="object-cover" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                  {wsName}
                </h1>
                <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                  Panel Mitra
                </span>
              </div>
              <p className="text-xs text-muted">
                {user.name} ({user.email}) · {wsCity}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user.role === "SUPER_ADMIN" &&
              allWorkspacesForSuperAdmin &&
              allWorkspacesForSuperAdmin.length > 0 && (
                <select
                  aria-label="Pilih workspace mitra untuk ditinjau"
                  value={workspace.slug}
                  onChange={(e) => router.push(`/admin?ws=${e.target.value}`)}
                  className="rounded-control border border-line bg-background px-3 py-2 text-xs font-semibold text-foreground"
                >
                  {allWorkspacesForSuperAdmin.map((w) => (
                    <option key={w.id} value={w.slug}>
                      Lihat Mitra: {w.shortName}
                    </option>
                  ))}
                </select>
              )}

            {user.role === "SUPER_ADMIN" && (
              <Link
                href="/super-admin"
                className="inline-flex min-h-10 items-center px-3 py-2 rounded-control border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-500/20 transition-colors"
              >
                Panel Super Admin
              </Link>
            )}

            <Link
              href={`/workspace/${workspace.slug}`}
              className="inline-flex min-h-10 items-center px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
            >
              Halaman Publik Mitra
            </Link>

            <Link
              href="/kalender"
              className="inline-flex min-h-10 items-center px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
            >
              Kalender Publik
            </Link>

            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="fixed left-0 top-0 z-40 hidden h-screen w-64 flex-col items-stretch gap-2 border-r border-line bg-surface px-4 py-6 lg:flex">
                  <div className="mb-4 border-b border-line pb-5">
                    <div className="flex items-center gap-3">
                      <Link href="/" className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-line">
                        <Image src="/hanni.jpg" alt="Logo VeteranSpace" fill className="object-cover" />
                      </Link>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">{wsName}</p>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Panel Mitra</span>
                      </div>
                    </div>
                    <p className="mt-3 truncate text-xs font-medium text-foreground">{user.name}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                    <p className="text-[11px] text-muted">{wsCity}</p>
                  </div>
                  <p className="px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Menu utama</p>
                  <button
            type="button"
            onClick={() => setActiveTab("keuangan")}
            className={`w-full rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "keuangan"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <span className="mr-3 inline-flex w-4 justify-center" aria-hidden="true">▦</span>Ringkasan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("jadwal")}
            className={`w-full rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "jadwal"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <span className="mr-3 inline-flex w-4 justify-center" aria-hidden="true">◷</span>Kontrol
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("katalog")}
            className={`w-full rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "katalog"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <span className="mr-3 inline-flex w-4 justify-center" aria-hidden="true">⌂</span>Kelola
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("langganan")}
            className={`w-full rounded-xl px-4 py-3 text-left text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === "langganan"
                ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <span className="mr-3 inline-flex w-4 justify-center" aria-hidden="true">$</span>Langganan
            {(workspace.subscriptionStatus === "EXPIRING_SOON" ||
              workspace.subscriptionStatus === "SUSPENDED" ||
              workspace.subscriptionStatus === "TERMINATION_REQUESTED" ||
              workspace.subscriptionStatus === "PENDING_DELETION") && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-status-cancelled text-white text-[10px] font-bold">
                !
              </span>
            )}
          </button>
          <div className="mt-auto w-full border-t border-line pt-4">
            <div className="block w-full">
              <SignOutButton />
            </div>
          </div>
        </div>
        <div className="absolute right-6 top-5 z-20 hidden items-center gap-2 rounded-2xl border border-line bg-surface/90 p-2 shadow-sm backdrop-blur lg:flex">
          <Link href={`/workspace/${workspace.slug}`} className="rounded-xl px-3 py-2 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-foreground">Workspace</Link>
          <Link href="/kalender" className="rounded-xl px-3 py-2 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-foreground">Kalender</Link>
          <span className="px-1 text-xs text-muted">Tampilan</span>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-8 sm:pb-10 space-y-6">
        {/* Peringatan Masa Langganan (H-7, Ditangguhkan, atau Putus Kontrak) */}
        {workspace.subscriptionStatus === "EXPIRING_SOON" && (
          <div className="p-4 sm:p-5 rounded-panel border border-amber-500/45 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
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
              className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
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
              onClick={() => setActiveTab("langganan")}
              className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              Kelola &amp; Perpanjang
            </button>
          </div>
        )}

        {/* TAB 1: KEUANGAN & REKAP PEMINJAMAN (DENGAN GRAFIK + DOWNLOAD + AKSI BATALKAN) */}
        {activeTab === "keuangan" && (
          <div className="space-y-6">
            <RevenueReportSection
              mode="admin"
              entityName={wsName}
              bookings={bookingRecap.map((b) => ({
                id: b.id,
                title: b.title,
                date: b.date,
                roomName: b.roomName,
                workspaceName: wsName,
                totalPrice: b.totalPrice,
                platformFee: b.platformFee,
                vendorNet: b.vendorNet,
                status: b.status,
              }))}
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

        {/* TAB 2: KONTROL SLOT & JADWAL PER RUANGAN */}
        {activeTab === "jadwal" && (
          <div className="space-y-6">
            <section className="rounded-panel border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4">
                          <div className="order-2 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                            <span className="text-xs font-semibold text-muted mr-1">Pilih Ruangan:</span>
                {rooms.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => handleRoomChange(rm.id)}
                    className={`px-3.5 py-2 rounded-control text-xs font-semibold border transition-colors cursor-pointer ${
                      activeRoom?.id === rm.id
                        ? "bg-amber-500 border-amber-500 text-slate-950"
                        : "bg-background border-line text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    {rm.name}
                  </button>
                ))}
              </div>

              <div className="order-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDateChange(shiftIso(selectedDateISO, -1))}
                  className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
                >
                  Sebelumnya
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
                  className="px-3 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
                >
                  Berikutnya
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
                  className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer transition-colors"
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
                <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1 block">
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
            <section className="rounded-panel border border-line bg-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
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
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                >
                  Pratinjau Halaman Publik
                </Link>
              </div>

              <form onSubmit={handleSaveWorkspaceInfo} className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

                <div className="md:col-span-2">
                  <label htmlFor="ws-desc" className="block text-xs font-semibold text-muted mb-1">
                    Caption / Deskripsi Tentang Tempat
                  </label>
                  <textarea
                    id="ws-desc"
                    rows={3}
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ws-city" className="block text-xs font-semibold text-muted mb-1">
                      Kota
                    </label>
                    <input
                      id="ws-city"
                      type="text"
                      value={wsCity}
                      onChange={(e) => setWsCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm text-foreground"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <ImageUploadField
                      label="Foto Sampul Tempat (Upload dari Perangkat atau URL)"
                      value={wsImageUrl}
                      onChange={setWsImageUrl}
                    />
                  </div>
                </div>

                <div className="md:col-span-2 flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingWs}
                    className="px-5 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {savingWs ? "Menyimpan..." : "Simpan Perubahan Tempat"}
                  </button>
                </div>
              </form>
            </section>

            {/* Bagian 2: Kelola Ruangan yang Disewakan */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    Ruangan yang Disewakan ({rooms.filter((r) => r.isActive !== false).length})
                    {rooms.some((r) => r.isActive === false) && (
                      <span className="ml-1.5 text-xs font-normal text-muted">
                        ({rooms.filter((r) => r.isActive === false).length} nonaktif)
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Tambah ruangan baru, ubah tarif sewa per jam, atau sesuaikan deskripsi ruangan.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateRoomModal}
                  className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer transition-colors"
                >
                  + Tambah Ruangan Baru
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {rooms.map((rm) => (
                  <div
                    key={rm.id}
                    className={`p-5 rounded-panel border border-line bg-surface flex flex-col justify-between gap-4 ${
                      rm.isActive === false ? "opacity-70" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                          {rm.type.replace(/_/g, " ")}
                          {rm.isActive === false && (
                            <span className="ml-2 rounded bg-status-cancelled/15 px-1.5 py-0.5 text-[10px] font-bold text-status-cancelled">
                              NONAKTIF
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-mono text-muted tabular-nums">
                          {rm.openTime}–{rm.closeTime}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-foreground mt-1">{rm.name}</h3>
                      <p className="text-xs text-muted mt-1 line-clamp-2">
                        {rm.description || "Belum ada deskripsi ruangan."}
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-line">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-muted">Kapasitas {rm.capacity} org</span>
                        <span className="font-bold font-mono text-amber-700 dark:text-amber-400">
                          Rp {rm.pricePerHour.toLocaleString("id-ID")}/jam
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditRoomModal(rm)}
                          className="flex-1 px-3 py-1.5 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
                        >
                          Ubah Ruangan
                        </button>
                        {rm.isActive === false ? (
                          <button
                            type="button"
                            onClick={() => handleToggleRoomActive(rm, true)}
                            className="px-3 py-1.5 rounded-control border border-status-done/40 text-status-done hover:bg-status-done/10 text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Aktifkan
                          </button>
                        ) : (
                          rooms.filter((r) => r.isActive !== false).length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeactivateRoom(rm)}
                              className="px-3 py-1.5 rounded-control border border-status-cancelled/35 text-status-cancelled hover:bg-status-cancelled/10 text-xs font-semibold cursor-pointer transition-colors"
                            >
                              Nonaktifkan
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Bagian 3: Kelola Menu Kafe, Paket Rekomendasi & Fasilitas */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    Menu Kafe, Paket Rekomendasi &amp; Fasilitas ({facilities.length})
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Kelola menu makanan/minuman, paket rombongan (untuk beberapa orang), dan peralatan tambahan yang dapat dipesan user.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("MENU_PACKAGE")}
                    className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-foreground text-xs font-semibold cursor-pointer transition-colors"
                  >
                    + Paket Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("MENU")}
                    className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-foreground text-xs font-semibold cursor-pointer transition-colors"
                  >
                    + Menu Satuan
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFacilityModal("EQUIPMENT")}
                    className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer transition-colors"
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
                    return (
                      <div
                        key={fac.id}
                        className="p-4 rounded-panel border border-line bg-surface flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-sm font-bold text-foreground block">
                                {fac.name}
                              </span>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-control text-[11px] font-semibold bg-background border border-line text-muted uppercase">
                                {catLabel}
                              </span>
                            </div>
                            <span className="text-sm font-bold font-mono text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                              +Rp {fac.price.toLocaleString("id-ID")}
                            </span>
                          </div>
                          {fac.description && (
                            <p className="text-xs text-muted mt-2 line-clamp-2 leading-relaxed">
                              {fac.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-line">
                          <button
                            type="button"
                            onClick={() => openEditFacilityModal(fac)}
                            className="flex-1 px-3 py-1.5 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFacility(fac)}
                            className="px-3 py-1.5 rounded-control border border-status-cancelled/35 text-status-cancelled hover:bg-status-cancelled/10 text-xs font-semibold cursor-pointer"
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

        {/* TAB 4: LANGGANAN & RATE CARD KEMITRAAN */}
        {activeTab === "langganan" && (
          <div className="space-y-6">
            {/* Ringkasan Status Langganan Saat Ini */}
            <section className="rounded-panel border border-line bg-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Status Paket Kemitraan VeteranSpace
                </span>
                <h2 className="text-xl font-bold text-foreground">
                  {getRateCardPlan(workspace.subscriptionPlan).label} —{" "}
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
                  </strong>{" "}
                  · Biaya paket: Rp {workspace.subscriptionFee.toLocaleString("id-ID")}/bulan
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={submittingSub}
                  onClick={() => handleSubscriptionAction("RENEW")}
                  className="px-4 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingSub
                    ? "Memproses..."
                    : `Perpanjang dengan ${getRateCardPlan(selectedRenewPlan).label}`}
                </button>
              </div>
            </section>

            {/* Pilihan Rate Card Perpanjangan */}
            <section className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Pilih Paket Rate Card Perpanjangan (1 Bulan – 1 Tahun)
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Perpanjangan otomatis menambah sisa masa aktif Anda. Mitra yang ditangguhkan langsung aktif kembali di katalog utama begitu diperpanjang.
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
                          ? "border-amber-500 bg-amber-500/10"
                          : "border-line bg-surface hover:border-amber-500/45"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-foreground">{plan.label}</span>
                          {plan.discountLabel && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950">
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
                            ? "bg-amber-500 border-amber-500 text-slate-950"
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
                        className="px-3.5 py-2 rounded-control bg-status-cancelled text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Ya, Putus Kontrak
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmTerminate(true)}
                      className="px-4 py-2 rounded-control border border-status-cancelled/40 text-status-cancelled hover:bg-status-cancelled/10 text-xs font-semibold cursor-pointer"
                    >
                      Putus Kontrak Mitra
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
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
                className="px-5 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-60"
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
                className="px-5 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-60"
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
