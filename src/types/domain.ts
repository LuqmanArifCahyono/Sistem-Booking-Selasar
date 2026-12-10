/**
 * Model domain VeteranSpace — satu-satunya sumber kebenaran untuk tipe & enum.
 *
 * Aturan: TIDAK ADA kelas Tailwind, hex warna, atau string presentasi di sini.
 * Warna dan gaya hidup di lapisan UI (src/lib/theme.ts), bukan di data.
 *
 * Enum disimpan sebagai String di database supaya schema tetap portabel
 * antara SQLite (dev) dan Postgres/Supabase (produksi).
 */

// ---------------------------------------------------------------------------
// Peran & jabatan
// ---------------------------------------------------------------------------

export const ROLES = ["USER", "ADMIN", "SUPER_ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const POSITIONS = ["MANAGER", "OPERASIONAL", "FINANCE"] as const;
export type Position = (typeof POSITIONS)[number];

export const POSITION_LABELS: Record<Position, string> = {
  MANAGER: "Manajer",
  OPERASIONAL: "Operasional",
  FINANCE: "Keuangan",
};

export const ROLE_LABELS: Record<Role, string> = {
  USER: "Penyewa / Customer",
  ADMIN: "Admin Mitra Workspace",
  SUPER_ADMIN: "Super Admin Platform",
};

/** Batas akun admin per himpunan (ketua, sekretaris, bendahara). */
export const MAX_ADMINS_PER_ORGANIZATION = 3;

// ---------------------------------------------------------------------------
// Fakultas & organisasi
// ---------------------------------------------------------------------------

export const FACULTIES = ["FIK", "FISIP"] as const;
export type Faculty = (typeof FACULTIES)[number];

export const FACULTY_LABELS: Record<Faculty, string> = {
  FIK: "Fakultas Ilmu Komputer",
  FISIP: "Fakultas Ilmu Sosial dan Ilmu Politik",
};

// ---------------------------------------------------------------------------
// Status peminjaman
// ---------------------------------------------------------------------------

export const BOOKING_STATUSES = [
  "DIJADWALKAN",
  "SELESAI",
  "KADALUWARSA",
  "DIBATALKAN",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  DIJADWALKAN: "Dijadwalkan",
  SELESAI: "Selesai",
  KADALUWARSA: "Kadaluwarsa",
  DIBATALKAN: "Dibatalkan",
};

/** Status yang benar-benar disimpan di kolom `Booking.status`. */
export const STORED_BOOKING_STATUSES = ["DIJADWALKAN", "SELESAI", "DIBATALKAN"] as const;
export type StoredBookingStatus = (typeof STORED_BOOKING_STATUSES)[number];

// ---------------------------------------------------------------------------
// Batas operasional selasar
// ---------------------------------------------------------------------------

export const SELASAR_OPEN_TIME = "08:00";
export const SELASAR_CLOSE_TIME = "21:00";
export const TIMEZONE_LABEL = "WIB";

// ---------------------------------------------------------------------------
// Bentuk data yang dikirim ke UI
// ---------------------------------------------------------------------------

export interface OrganizationDTO {
  id: string;
  name: string;
  slug: string;
  shortName: string;
  faculty: string;
  studyProgram: string | null;
  colorHex: string;
  description?: string | null;
  address?: string | null;
  city?: string;
  rating?: number;
  imageUrl?: string | null;
  subscriptionFee?: number;
  subscriptionStatus?: string;
  rooms?: RoomDTO[];
  facilities?: FacilityDTO[];
}

export interface RoomDTO {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  capacity: number;
  type: string; // POD | MEETING_ROOM | EVENT_SPACE | STUDIO
  pricePerHour: number;
  imageUrl?: string | null;
  openTime: string;
  closeTime: string;
  organizationId?: string | null;
  organizationName?: string | null;
}

export interface FacilityDTO {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
  isAvailable: boolean;
}

export interface BookingDTO {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  purpose: string | null;
  /**
   * Data pribadi pemesan. Hanya terisi bila pemakai sesi berhak melihatnya
   * (pembuat booking, admin mitra pemilik workspace, atau Super Admin).
   * Untuk kalender publik field ini kosong agar nomor WhatsApp tidak bocor.
   */
  pjName?: string;
  pjContact?: string;
  status: BookingStatus; // sudah termasuk KADALUWARSA hasil hitungan
  organizationId: string;
  organizationName: string;
  organizationShortName: string;
  organizationColorHex: string;
  roomId: string;
  roomName: string;
  createdById?: string;
  createdByName?: string;
  createdAt: string; // ISO
  durationHours?: number;
  basePrice?: number;
  addonPrice?: number;
  totalPrice?: number;
  platformFee?: number;
  vendorNet?: number;
  paymentStatus?: string;
  paymentMethod?: string | null;
  invoiceNumber?: string | null;
  facilities?: {
    id: string;
    facilityId: string;
    name: string;
    price: number;
    quantity: number;
  }[];
  /** true jika pemakai sesi boleh mengubah/menghapus booking ini. */
  canMutate: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  imageUrl?: string | null;
  role: Role;
  position: Position | null;
  organizationId: string | null;
  organizationName: string | null;
  mustChangePassword: boolean;
  unreadNotifications?: number;
}
