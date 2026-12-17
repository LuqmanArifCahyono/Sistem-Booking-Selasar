import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { canLockSlot, ForbiddenError } from "@/lib/rbac";
import { PUBLIC_ACTIVE_ORG_WHERE } from "@/lib/subscription";
import { slotLockSchema, rangesOverlap, validateTimeRange } from "@/lib/validators";
import { firstIssueMessage, ok, fail, toErrorResponse, readJson, requireActor  } from "@/lib/http";

/**
 * Slot yang ditutup pengelola.
 *
 * Kunci SELALU terikat ke satu ruangan (`roomId`). Kunci warisan tanpa `roomId`
 * tetap dibaca sebagai kunci global agar data lama tidak hilang, tetapi semua
 * kunci baru wajib menyebut ruangan.
 */

/** GET /api/slots/lock?date=YYYY-MM-DD&roomId=... */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const roomId = searchParams.get("roomId");

    const locks = await prisma.slotLock.findMany({
      where: {
        ...(date ? { date } : {}),
        AND: [
          ...(roomId ? [{ OR: [{ roomId }, { roomId: null }] }] : []),
          {
            OR: [
              { roomId: null },
              { room: { isActive: true, organization: PUBLIC_ACTIVE_ORG_WHERE } },
            ],
          },
        ],
      },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        reason: true,
        roomId: true,
        createdAt: true,
        lockedBy: { select: { name: true } },
      },
      take: 200,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    return ok(locks);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST - tutup satu rentang waktu pada satu ruangan. */
export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    if (!canLockSlot(actor)) throw new ForbiddenError("Hanya pengelola yang boleh menutup slot.");

    const body = await readJson(request);
    const parsed = slotLockSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data tidak valid."), 422);
    }

    const { roomId, date, startTime, endTime, reason } = parsed.data;

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, name: true, openTime: true, closeTime: true, organizationId: true },
    });
    if (!room) return fail("Ruangan tidak ditemukan.", 404);
    if (actor.role === "ADMIN" && room.organizationId !== actor.organizationId) {
      return fail("Anda hanya boleh menutup slot pada ruangan milik workspace Anda.", 403);
    }

    const timeError = validateTimeRange(startTime, endTime, {
      open: room.openTime,
      close: room.closeTime,
    });
    if (timeError) return fail(timeError, 422);

    const [sameRoomBookings, sameRoomLocks] = await Promise.all([
      prisma.booking.findMany({
        where: { date, roomId, deletedAt: null, status: { not: "DIBATALKAN" } },
        select: { id: true, title: true, startTime: true, endTime: true },
      }),
      prisma.slotLock.findMany({
        where: { date, OR: [{ roomId }, { roomId: null }] },
        select: { id: true, startTime: true, endTime: true },
      }),
    ]);

    const clash = sameRoomBookings.find((b) => rangesOverlap(parsed.data, b));
    if (clash) {
      return fail(
        `Tidak bisa menutup slot: masih ada jadwal "${clash.title}" (${clash.startTime}–${clash.endTime}) di ${room.name}. Batalkan jadwal itu lebih dulu.`,
        409,
      );
    }

    const alreadyLocked = sameRoomLocks.find((l) => rangesOverlap(parsed.data, l));
    if (alreadyLocked) {
      return fail(`Slot ${startTime}–${endTime} di ${room.name} sudah dikunci sebelumnya.`, 409);
    }

    const lock = await prisma.slotLock.create({
      data: {
        roomId,
        date,
        startTime,
        endTime,
        reason: reason?.trim() || null,
        lockedById: actor.id,
      },
      select: { id: true, roomId: true, date: true, startTime: true, endTime: true, reason: true },
    });

    await recordAudit({
      actorId: actor.id,
      action: "SLOT_LOCK",
      entity: "SlotLock",
      entityId: lock.id,
      after: lock,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(lock, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * DELETE - buka kembali slot.
 * Menerima `?id=<lockId>` (disarankan) atau, untuk kompatibilitas klien lama,
 * body `{ roomId, date, startTime, endTime }`.
 */
export async function DELETE(request: Request) {
  try {
    const actor = await requireActor();
    if (!canLockSlot(actor)) throw new ForbiddenError("Hanya pengelola yang boleh membuka slot.");

    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");

    if (!id) {
      const body = (await request.json().catch(() => null)) as
        | { roomId?: string; date?: string; startTime?: string; endTime?: string }
        | null;

      if (body?.date && body?.startTime && body?.endTime) {
        const found = await prisma.slotLock.findFirst({
          where: {
            date: body.date,
            startTime: body.startTime,
            endTime: body.endTime,
            ...(body.roomId ? { OR: [{ roomId: body.roomId }, { roomId: null }] } : {}),
          },
          select: { id: true },
        });
        id = found?.id ?? null;
      }
    }

    if (!id) {
      return fail("Parameter id (atau roomId + date + startTime + endTime) wajib diisi.", 422);
    }

    const lock = await prisma.slotLock.findUnique({
      where: { id },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        reason: true,
        roomId: true,
        lockedById: true,
      },
    });
    if (!lock) return fail("Kunci slot tidak ditemukan.", 404);

    const room = lock.roomId
      ? await prisma.room.findUnique({
          where: { id: lock.roomId },
          select: { organizationId: true },
        })
      : null;

    const ownsRoom =
      actor.role === "ADMIN" && !!room?.organizationId && room.organizationId === actor.organizationId;
    const isCreator = lock.lockedById === actor.id;

    if (actor.role !== "SUPER_ADMIN" && !isCreator && !ownsRoom) {
      throw new ForbiddenError(
        "Slot ini ditutup oleh akun lain. Hanya pembuatnya, pengelola ruangan, atau Super Admin yang boleh membukanya.",
      );
    }

    await prisma.slotLock.delete({ where: { id } });

    await recordAudit({
      actorId: actor.id,
      action: "SLOT_UNLOCK",
      entity: "SlotLock",
      entityId: id,
      before: lock,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok({ id, deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
