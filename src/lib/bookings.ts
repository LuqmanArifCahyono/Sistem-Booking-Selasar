/**
 * Lapisan service peminjaman.
 *
 * Semua aturan bisnis ada di sini, bukan di route handler:
 * - validasi jam operasional
 * - penolakan bentrok (booking lain + slot yang dikunci)
 * - pemeriksaan kepemilikan (admin hanya boleh mengubah miliknya)
 * - pencatatan audit
 *
 * Route handler cukup memanggil fungsi di file ini lalu menerjemahkan error
 * menjadi status HTTP.
 */

import { prisma } from "./db";
import { recordAudit } from "./audit";
import { resolveBookingStatus, timeToMinutes } from "./booking-status";
import {
  ForbiddenError,
  assertCanCreateBooking,
  assertCanMutateBooking,
  canMutateBooking,
  type Actor,
} from "./rbac";
import {
  describeConflict,
  findConflict,
  isPastDate,
  validateTimeRange,
  type ConflictSource,
} from "./validators";
import type { BookingDTO, BookingStatus } from "@/types/domain";

// ---------------------------------------------------------------------------
// Error yang bisa diterjemahkan jadi status HTTP
// ---------------------------------------------------------------------------

export class BookingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "BookingError";
    this.status = status;
  }
}

export class ConflictError extends BookingError {
  constructor(message: string) {
    super(message, 409);
    this.name = "ConflictError";
  }
}

// ---------------------------------------------------------------------------
// Tipe input
// ---------------------------------------------------------------------------

export interface BookingInput {
  title: string;
  organizationId: string;
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  pjName: string;
  pjContact: string;
  purpose?: string;
  facilityIds?: string[];
  facilityItems?: Array<{ id: string; quantity: number }>;
  paymentMethod?: string;
}

export interface BookingFilters {
  date?: string;
  from?: string;
  to?: string;
  organizationId?: string;
  roomId?: string;
  includeDeleted?: boolean;
}

// ---------------------------------------------------------------------------
// Pemetaan ke DTO
// ---------------------------------------------------------------------------

type DecimalLike = number | { toString(): string } | null | undefined;

type BookingFacilityRow = {
  id: string;
  facilityId: string;
  price: DecimalLike;
  quantity: number | null;
  facility?: { name: string } | null;
};

type BookingRow = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string | null;
  pjName: string;
  pjContact: string;
  status: string;
  createdAt: Date;
  createdById: string;
  organizationId: string;
  roomId: string;
  durationHours?: number | null;
  basePrice?: DecimalLike;
  addonPrice?: DecimalLike;
  totalPrice?: DecimalLike;
  platformFee?: DecimalLike;
  vendorNet?: DecimalLike;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  invoiceNumber?: string | null;
  organization: { name: string; shortName: string; colorHex: string };
  room: { name: string };
  createdBy: { name: string };
  facilities?: BookingFacilityRow[];
};

/**
 * Apakah pemakai sesi boleh melihat data pribadi & finansial booking ini?
 * - Super Admin: semua.
 * - Pembuat booking: miliknya sendiri.
 * - Admin mitra: booking di workspace-nya.
 * - Selain itu (termasuk pengunjung anonim): tidak.
 */
function canViewSensitive(row: BookingRow, actor: Actor | null): boolean {
  if (!actor) return false;
  if (actor.role === "SUPER_ADMIN") return true;
  if (row.createdById === actor.id) return true;
  if (actor.role === "ADMIN" && actor.organizationId === row.organizationId) return true;
  return false;
}

function toDTO(row: BookingRow, actor: Actor | null): BookingDTO {
  const base = {
    id: row.id,
    title: row.title,
    date: row.date,
    startTime: row.startTime,
    endTime: row.endTime,
    // Keperluan bebas-teks bisa memuat info internal, jadi hanya untuk yang berhak.
    purpose: null as string | null,
    status: resolveBookingStatus(row) as BookingStatus,
    organizationId: row.organizationId,
    organizationName: row.organization.name,
    organizationShortName: row.organization.shortName,
    organizationColorHex: row.organization.colorHex,
    roomId: row.roomId,
    roomName: row.room.name,
    createdAt: row.createdAt.toISOString(),
  };

  // Kalender publik: cukup informasi keterbacaan jadwal. Tanpa identitas
  // pemesan, nomor WhatsApp, nomor invoice, maupun angka finansial.
  if (!canViewSensitive(row, actor)) {
    return { ...base, canMutate: false };
  }

  return {
    ...base,
    purpose: row.purpose,
    pjName: row.pjName,
    pjContact: row.pjContact,
    createdById: row.createdById,
    createdByName: row.createdBy.name,
    durationHours: row.durationHours ? Number(row.durationHours) : 1,
    basePrice: row.basePrice ? Number(row.basePrice) : 0,
    addonPrice: row.addonPrice ? Number(row.addonPrice) : 0,
    totalPrice: row.totalPrice ? Number(row.totalPrice) : 0,
    platformFee: row.platformFee ? Number(row.platformFee) : 0,
    vendorNet: row.vendorNet ? Number(row.vendorNet) : 0,
    paymentStatus: row.paymentStatus ?? "PAID",
    paymentMethod: row.paymentMethod ?? null,
    invoiceNumber: row.invoiceNumber ?? null,
    facilities:
      row.facilities?.map((f) => ({
        id: f.id,
        facilityId: f.facilityId,
        name: f.facility?.name ?? "Fasilitas Tambahan",
        price: Number(f.price) || 0,
        quantity: f.quantity || 1,
      })) ?? [],
    canMutate: canMutateBooking(actor, row),
  };
}

const includeRelations = {
  organization: { select: { name: true, shortName: true, colorHex: true } },
  room: { select: { name: true } },
  createdBy: { select: { name: true } },
  facilities: {
    select: {
      id: true,
      facilityId: true,
      price: true,
      quantity: true,
      facility: { select: { name: true } },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// Baca
// ---------------------------------------------------------------------------

export async function listBookings(
  filters: BookingFilters,
  actor: Actor | null,
): Promise<BookingDTO[]> {
  const where: Record<string, unknown> = {};

  if (!(filters.includeDeleted === true && actor?.role === "SUPER_ADMIN")) {
    where.deletedAt = null;
  }
  if (filters.date) where.date = filters.date;
  if (filters.organizationId) where.organizationId = filters.organizationId;
  if (filters.roomId) where.roomId = filters.roomId;

  if (filters.from || filters.to) {
    where.date = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }

  const rows = await prisma.booking.findMany({
    where,
    include: includeRelations,
    take: 500,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return rows.map((row) => toDTO(row as BookingRow, actor));
}

export async function getBookingById(
  id: string,
  actor: Actor | null,
): Promise<BookingDTO | null> {
  const row = await prisma.booking.findFirst({
    where: { id, deletedAt: null },
    include: includeRelations,
  });
  return row ? toDTO(row as BookingRow, actor) : null;
}

// ---------------------------------------------------------------------------
// Bentrok
// ---------------------------------------------------------------------------

/**
 * Kumpulkan semua yang menempati slot pada satu tanggal: booking aktif
 * (kecuali yang dibatalkan dan kecuali dirinya sendiri) plus slot yang dikunci.
 * Waktu pembuatan ikut diambil karena aturan produknya "yang mengisi lebih
 * dulu menang", jadi pesan bentrok harus bisa menyebut kapan pemesan sebelumnya
 * masuk.
 */
export async function collectOccupants(
  date: string,
  roomId?: string,
  excludeBookingId?: string,
): Promise<ConflictSource[]> {
  const [bookings, locks] = await Promise.all([
    prisma.booking.findMany({
      where: {
        date,
        ...(roomId ? { roomId } : {}),
        deletedAt: null,
        status: { not: "DIBATALKAN" },
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      },
      select: {
        id: true,
        title: true,
        date: true,
        startTime: true,
        endTime: true,
        createdAt: true,
        organization: { select: { shortName: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.slotLock.findMany({
      where: { date, ...(roomId ? { OR: [{ roomId }, { roomId: null }] } : {}) },
      select: {
        id: true,
        reason: true,
        date: true,
        startTime: true,
        endTime: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return [
    ...bookings.map((booking) => ({
      id: booking.id,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      title: booking.title,
      organizationName: booking.organization.shortName,
      createdAt: booking.createdAt,
      kind: "booking" as const,
    })),
    ...locks.map((lock) => ({
      id: lock.id,
      date: lock.date,
      startTime: lock.startTime,
      endTime: lock.endTime,
      title: lock.reason ?? "Slot ditutup pengelola",
      createdAt: lock.createdAt,
      kind: "lock" as const,
    })),
  ];
}

async function assertNoConflict(
  input: { date: string; startTime: string; endTime: string; roomId?: string },
  window: { open: string; close: string },
  excludeBookingId?: string,
): Promise<void> {
  const timeError = validateTimeRange(input.startTime, input.endTime, window);
  if (timeError) throw new BookingError(timeError, 422);

  const occupants = await collectOccupants(input.date, input.roomId, excludeBookingId);
  const conflict = findConflict(input, occupants);
  if (conflict) throw new ConflictError(describeConflict(conflict));
}

// ---------------------------------------------------------------------------
// Tulis
// ---------------------------------------------------------------------------

export async function createBooking(
  input: BookingInput,
  actor: Actor,
  ip?: string | null,
): Promise<BookingDTO> {
  assertCanCreateBooking(actor, input.organizationId);

  const [organization, room] = await Promise.all([
    prisma.organization.findFirst({
      where: { id: input.organizationId, isActive: true },
    }),
    prisma.room.findFirst({ where: { id: input.roomId, isActive: true } }),
  ]);

  if (!organization) throw new BookingError("Workspace tidak ditemukan.", 404);
  if (!room) throw new BookingError("Ruang tidak ditemukan.", 404);

  // Ruangan harus benar-benar milik workspace yang dipilih. Tanpa ini, body
  // permintaan bisa memasangkan ruangan mitra A dengan organizationId mitra B
  // sehingga booking, komisi, dan rekap finansial jatuh ke tenant yang salah.
  if (room.organizationId !== input.organizationId) {
    throw new BookingError(
      "Ruangan yang dipilih bukan bagian dari workspace tersebut.",
      422,
    );
  }

  // Tanggal mundur menghasilkan booking yang lahir sudah kedaluwarsa dan
  // memakai nomor invoice bulan lampau. Tolak lebih awal.
  if (isPastDate(input.date)) {
    throw new BookingError(
      "Tanggal peminjaman tidak boleh di masa lalu. Pilih tanggal hari ini atau setelahnya.",
      422,
    );
  }

  // Mitra yang ditangguhkan berhenti menerima pesanan baru, tetapi booking
  // yang sudah ada tetap berlaku (keputusan produk: opsi B).
  if (organization.subscriptionStatus === "SUSPENDED") {
    throw new BookingError(
      "Mitra ini sedang ditangguhkan sehingga belum bisa menerima pemesanan baru. Silakan pilih workspace lain.",
      409,
    );
  }

  // Periksa bentrok khusus untuk ruangan ini
  await assertNoConflict(
    { ...input, roomId: room.id },
    { open: room.openTime, close: room.closeTime },
  );

  // Kalkulasi Finansial (Durasi, Tarif Kamar, Fasilitas Tambahan, Komisi 10%)
  const startMins = timeToMinutes(input.startTime);
  const endMins = timeToMinutes(input.endTime);
  const durationHours = Math.max(0.5, (endMins - startMins) / 60);

  const pricePerHour = Number(room.pricePerHour) || 0;
  const basePrice = Math.round(durationHours * pricePerHour);

  let addonPrice = 0;
  const selectedFacilities: {
    id: string;
    quantity: number;
    price: number;
    totalPrice: number;
  }[] = [];

  // Gabungkan input berbasis kuantitas (facilityItems) atau daftar ID sederhana (facilityIds)
  const qtyByFacilityId = new Map<string, number>();
  if (input.facilityItems && input.facilityItems.length > 0) {
    for (const item of input.facilityItems) {
      const qty = Math.max(1, Math.min(100, Math.round(item.quantity)));
      qtyByFacilityId.set(item.id, (qtyByFacilityId.get(item.id) ?? 0) + qty);
    }
  } else if (input.facilityIds && input.facilityIds.length > 0) {
    for (const fid of input.facilityIds) {
      qtyByFacilityId.set(fid, (qtyByFacilityId.get(fid) ?? 0) + 1);
    }
  }

  if (qtyByFacilityId.size > 0) {
    const requestedIds = Array.from(qtyByFacilityId.keys());
    const facilities = await prisma.facility.findMany({
      where: {
        id: { in: requestedIds },
        isAvailable: true,
        OR: [{ organizationId: input.organizationId }, { organizationId: null }],
      },
    });
    for (const f of facilities) {
      const unitPrice = Number(f.price) || 0;
      const quantity = qtyByFacilityId.get(f.id) ?? 1;
      const lineTotal = unitPrice * quantity;
      addonPrice += lineTotal;
      selectedFacilities.push({
        id: f.id,
        quantity,
        price: unitPrice,
        totalPrice: lineTotal,
      });
    }
  }

  const totalPrice = basePrice + addonPrice;
  const platformFee = Math.round(totalPrice * 0.1); // 10% Komisi Super Admin
  const vendorNet = totalPrice - platformFee; // 90% Hak Mitra
  // Invoice sekuensial per organisasi & bulan: INV-{org}-{yyyymm}-{seq}
  const orgPrefix = (organization.slug || "GEN").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const [year, month] = [
    Number(input.date.slice(0, 4)),
    Number(input.date.slice(5, 7)),
  ];
  const monthTag = `${year}${String(month).padStart(2, "0")}`;
  // Hitung jumlah booking di bulan ini untuk organisasi ini (date = "YYYY-MM-DD")
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const seq = await prisma.booking.count({
    where: {
      organizationId: organization.id,
      deletedAt: null,
      date: {
        startsWith: monthPrefix,
      },
    },
  }) + 1;
  const invoiceNumber = `INV-${orgPrefix}-${monthTag}-${String(seq).padStart(4, "0")}`;

  const bookingSource =
    actor.role === "ADMIN" && actor.organizationId !== input.organizationId
      ? "USER"
      : actor.role;

  const created = await prisma.booking.create({
    data: {
      title: input.title,
      organizationId: input.organizationId,
      roomId: input.roomId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      durationHours,
      basePrice,
      addonPrice,
      totalPrice,
      platformFee,
      vendorNet,
      paymentStatus: "PAID",
      paymentMethod: input.paymentMethod ?? "QRIS_SIMULASI",
      paidAt: new Date(),
      invoiceNumber,
      pjName: input.pjName,
      pjContact: input.pjContact,
      purpose: input.purpose?.trim() || null,
      status: "DIJADWALKAN",
      source: bookingSource,
      createdById: actor.id,
      facilities: {
        create: selectedFacilities.map((f) => ({
          facilityId: f.id,
          quantity: f.quantity,
          price: f.price,
          totalPrice: f.totalPrice,
        })),
      },
    },
    include: includeRelations,
  });

  await recordAudit({
    actorId: actor.id,
    action: "BOOKING_CREATE",
    entity: "Booking",
    entityId: created.id,
    after: {
      title: created.title,
      date: created.date,
      startTime: created.startTime,
      endTime: created.endTime,
      organizationId: created.organizationId,
      totalPrice,
      platformFee,
      vendorNet,
    },
    ip,
  });

  return toDTO(created, actor);
}

export async function updateBooking(
  id: string,
  input: Partial<BookingInput>,
  actor: Actor,
  ip?: string | null,
): Promise<BookingDTO> {
  const existing = await prisma.booking.findFirst({
    where: { id, deletedAt: null },
    include: includeRelations,
  });
  if (!existing) throw new BookingError("Jadwal tidak ditemukan.", 404);

  assertCanMutateBooking(actor, existing);

  if (input.organizationId && input.organizationId !== existing.organizationId) {
    // Memindahkan jadwal ke workspace lain hanya boleh dilakukan Super Admin.
    if (actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenError("Hanya Super Admin yang dapat memindahkan jadwal ke workspace lain.");
    }
    assertCanCreateBooking(actor, input.organizationId);
  }

  const next = {
    date: input.date ?? existing.date,
    startTime: input.startTime ?? existing.startTime,
    endTime: input.endTime ?? existing.endTime,
  };

  // Hanya periksa saat tanggal benar-benar diubah, supaya admin tetap bisa
  // menyunting judul/jam pada jadwal lama tanpa ditolak.
  if (input.date && input.date !== existing.date && isPastDate(input.date)) {
    throw new BookingError(
      "Tanggal peminjaman tidak boleh di masa lalu. Pilih tanggal hari ini atau setelahnya.",
      422,
    );
  }

  const targetRoomId = input.roomId ?? existing.roomId;
  const targetOrgId = input.organizationId ?? existing.organizationId;
  const room = await prisma.room.findFirst({
    where: { id: targetRoomId, isActive: true },
    select: { openTime: true, closeTime: true, organizationId: true },
  });
  if (!room) throw new BookingError("Ruang tidak ditemukan.", 404);

  // Sama seperti saat membuat booking: ruangan dan workspace harus sepasang.
  if (room.organizationId !== targetOrgId) {
    throw new BookingError(
      "Ruangan yang dipilih bukan bagian dari workspace tersebut.",
      422,
    );
  }

  await assertNoConflict(next, { open: room.openTime, close: room.closeTime }, id);

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.organizationId !== undefined
        ? { organizationId: input.organizationId }
        : {}),
      ...(input.roomId !== undefined ? { roomId: input.roomId } : {}),
      ...(input.date !== undefined ? { date: input.date } : {}),
      ...(input.startTime !== undefined ? { startTime: input.startTime } : {}),
      ...(input.endTime !== undefined ? { endTime: input.endTime } : {}),
      ...(input.pjName !== undefined ? { pjName: input.pjName } : {}),
      ...(input.pjContact !== undefined ? { pjContact: input.pjContact } : {}),
      ...(input.purpose !== undefined
        ? { purpose: input.purpose.trim() || null }
        : {}),
    },
    include: includeRelations,
  });

  await recordAudit({
    actorId: actor.id,
    action: "BOOKING_UPDATE",
    entity: "Booking",
    entityId: id,
    before: {
      title: existing.title,
      date: existing.date,
      startTime: existing.startTime,
      endTime: existing.endTime,
      status: existing.status,
    },
    after: {
      title: updated.title,
      date: updated.date,
      startTime: updated.startTime,
      endTime: updated.endTime,
      status: updated.status,
    },
    ip,
  });

  return toDTO(updated as BookingRow, actor);
}

/** Soft delete: data tetap tersimpan untuk audit. */
export async function deleteBooking(
  id: string,
  actor: Actor,
  ip?: string | null,
): Promise<void> {
  const existing = await prisma.booking.findFirst({
    where: { id, deletedAt: null },
    include: includeRelations,
  });
  if (!existing) throw new BookingError("Jadwal tidak ditemukan.", 404);

  assertCanMutateBooking(actor, existing);

  await prisma.booking.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      status: "DIBATALKAN",
      paymentStatus: "CANCELLED",
      cancelledAt: new Date(),
      cancelReason: "Dihapus oleh pengelola workspace.",
    },
  });

  if (
    (actor.role === "ADMIN" || actor.role === "SUPER_ADMIN") &&
    existing.createdById !== actor.id
  ) {
    await prisma.notification.create({
      data: {
        userId: existing.createdById,
        bookingId: existing.id,
        type: "BOOKING_CANCELLED",
        title: `Pemesanan di ${existing.organization.name} Dibatalkan`,
        message: `Jadwal "${existing.title}" untuk ruang ${existing.room.name} pada ${existing.date} (${existing.startTime}–${existing.endTime}) dibatalkan oleh pengelola.`,
      },
    });
  }

  await recordAudit({
    actorId: actor.id,
    action: "BOOKING_DELETE",
    entity: "Booking",
    entityId: id,
    before: {
      title: existing.title,
      date: existing.date,
      startTime: existing.startTime,
      endTime: existing.endTime,
    },
    ip,
  });
}

/**
 * Tandai selesai atau batalkan.
 *
 * KADALUWARSA tidak pernah disimpan: kalau admin menekan "Tandai Selesai"
 * pada jadwal yang sudah lewat, statusnya menjadi SELESAI.
 */
export async function setBookingStatus(
  id: string,
  status: "SELESAI" | "DIBATALKAN",
  actor: Actor,
  reason?: string,
  ip?: string | null,
): Promise<BookingDTO> {
  const existing = await prisma.booking.findFirst({
    where: { id, deletedAt: null },
    include: includeRelations,
  });
  if (!existing) throw new BookingError("Jadwal tidak ditemukan.", 404);

  assertCanMutateBooking(actor, existing);

  const updated = await prisma.booking.update({
    where: { id },
    data:
      status === "SELESAI"
        ? { status: "SELESAI", completedAt: new Date() }
        : {
            status: "DIBATALKAN",
            paymentStatus: "CANCELLED",
            cancelledAt: new Date(),
            cancelReason: reason?.trim() || "Dibatalkan oleh pengelola workspace.",
          },
    include: includeRelations,
  });

  if (status === "DIBATALKAN") {
    const cleanReason = reason?.trim() || existing.cancelReason;
    // 1) Notifikasi ke pencipta pesanan (jika pembatalan oleh admin/penyewa lain & bukan dirinya)
    const isMitraOrSuperCancel =
      actor.role === "ADMIN" || actor.role === "SUPER_ADMIN";
    if (isMitraOrSuperCancel && existing.createdById !== actor.id) {
      await prisma.notification.create({
        data: {
          userId: existing.createdById,
          bookingId: existing.id,
          type: "BOOKING_CANCELLED",
          title: `Pesanan di ${existing.organization.name} Dibatalkan Pengelola`,
          message: `Reservasi ruang ${existing.room.name} (${existing.title}) pada ${existing.date} pukul ${existing.startTime}–${existing.endTime} telah dibatalkan.${
            cleanReason ? ` Alasan: ${cleanReason}` : ""
          }`,
        },
      });
    }
    // 2) Notifikasi ke semua admin organisasi terkait (jika pembatalan oleh penyewa/pengelola lain)
    if (actor.role === "USER" || actor.role === "SUPER_ADMIN") {
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN", organizationId: existing.organizationId, isActive: true },
        select: { id: true },
      });
      for (const admin of admins) {
        if (admin.id === actor.id) continue;
        await prisma.notification.create({
          data: {
            userId: admin.id,
            bookingId: existing.id,
            type: "BOOKING_CANCELLED",
            title: `Pembatalan Pesanan di ${existing.organization.name}`,
            message: `Pesanan ${existing.title} (ruang ${existing.room.name}) pada ${existing.date} ${existing.startTime}–${existing.endTime} telah dibatalkan.${
              cleanReason ? ` Alasan: ${cleanReason}` : ""
            }`,
          },
        });
      }
    }
  }

  await recordAudit({
    actorId: actor.id,
    action: status === "SELESAI" ? "BOOKING_COMPLETE" : "BOOKING_CANCEL",
    entity: "Booking",
    entityId: id,
    before: { status: existing.status },
    after: { status: updated.status, reason: reason ?? null },
    ip,
  });

  return toDTO(updated as BookingRow, actor);
}

// ---------------------------------------------------------------------------
// Ketersediaan
// ---------------------------------------------------------------------------

export interface AvailabilityGap {
  startTime: string;
  endTime: string;
}

/** Jam kosong pada satu tanggal, dihitung dari jam operasional ruang. */
export async function getAvailability(
  date: string,
  roomId: string,
): Promise<{ open: string; close: string; occupied: ConflictSource[]; gaps: AvailabilityGap[] }> {
  const room = await prisma.room.findFirst({ where: { id: roomId, isActive: true } });
  if (!room) throw new BookingError("Ruang tidak ditemukan.", 404);

  const occupants = await collectOccupants(date, roomId);
  const sorted = [...occupants].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
  );

  const gaps: AvailabilityGap[] = [];
  let cursor = room.openTime;

  for (const slot of sorted) {
    if (timeToMinutes(slot.startTime) > timeToMinutes(cursor)) {
      gaps.push({ startTime: cursor, endTime: slot.startTime });
    }
    if (timeToMinutes(slot.endTime) > timeToMinutes(cursor)) {
      cursor = slot.endTime;
    }
  }

  if (timeToMinutes(cursor) < timeToMinutes(room.closeTime)) {
    gaps.push({ startTime: cursor, endTime: room.closeTime });
  }

  return { open: room.openTime, close: room.closeTime, occupied: sorted, gaps };
}
