import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  fail,
  firstIssueMessage,
  ok,
  readJson,
  requireActor,
  toErrorResponse,
} from "@/lib/http";
import { timeSchema, validateOperatingHours } from "@/lib/validators";

type Params = { params: Promise<{ id: string }> };

const updateRoomSchema = z.object({
  name: z.string().trim().min(2, "Nama ruangan minimal 2 karakter.").max(100).optional(),
  type: z.enum(["POD", "MEETING_ROOM", "STUDIO", "EVENT_SPACE"]).optional(),
  capacity: z.coerce.number().int().min(1).max(500).optional(),
  pricePerHour: z.coerce.number().min(0).optional(),
  openTime: timeSchema.optional(),
  closeTime: timeSchema.optional(),
  description: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  imageUrl: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Akses ditolak.", 403);
    }

    const existing = await prisma.room.findUnique({ where: { id } });
    if (!existing) return fail("Ruangan tidak ditemukan.", 404);

    if (actor.role === "ADMIN" && existing.organizationId !== actor.organizationId) {
      return fail("Anda hanya dapat mengubah ruangan milik workspace Anda sendiri.", 403);
    }

    const body = await readJson(request);
    const parsed = updateRoomSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data ruangan tidak valid."), 422);
    }

    // Bandingkan nilai efektif (lama + perubahan) supaya mengubah salah satu
    // jam saja tidak bisa menghasilkan rentang terbalik.
    const hoursError = validateOperatingHours(
      parsed.data.openTime ?? existing.openTime,
      parsed.data.closeTime ?? existing.closeTime,
    );
    if (hoursError) {
      return fail(hoursError, 422);
    }

    const updated = await prisma.room.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
        ...(parsed.data.capacity !== undefined ? { capacity: parsed.data.capacity } : {}),
        ...(parsed.data.pricePerHour !== undefined
          ? { pricePerHour: parsed.data.pricePerHour }
          : {}),
        ...(parsed.data.openTime !== undefined ? { openTime: parsed.data.openTime } : {}),
        ...(parsed.data.closeTime !== undefined ? { closeTime: parsed.data.closeTime } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description || null }
          : {}),
        ...(parsed.data.imageUrl !== undefined
          ? { imageUrl: parsed.data.imageUrl || null }
          : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      },
    });

    return ok({
      ...updated,
      pricePerHour: Number(updated.pricePerHour),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Akses ditolak.", 403);
    }

    const existing = await prisma.room.findUnique({ where: { id } });
    if (!existing) return fail("Ruangan tidak ditemukan.", 404);

    if (actor.role === "ADMIN" && existing.organizationId !== actor.organizationId) {
      return fail("Anda hanya dapat menonaktifkan ruangan milik workspace Anda sendiri.", 403);
    }

    await prisma.room.update({
      where: { id },
      data: { isActive: false },
    });

    return ok({ id, isActive: false });
  } catch (error) {
    return toErrorResponse(error);
  }
}
