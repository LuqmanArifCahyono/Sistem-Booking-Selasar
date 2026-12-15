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
import { safeImageUrlSchema, timeSchema, validateOperatingHours } from "@/lib/validators";

const createRoomSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2, "Nama ruangan minimal 2 karakter.").max(100),
  type: z.enum(["POD", "MEETING_ROOM", "STUDIO", "EVENT_SPACE"]).default("MEETING_ROOM"),
  capacity: z.coerce.number().int().min(1, "Kapasitas minimal 1 orang.").max(500),
  pricePerHour: z.coerce.number().min(0, "Tarif per jam tidak boleh negatif."),
  openTime: timeSchema.default("08:00"),
  closeTime: timeSchema.default("22:00"),
  description: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  imageUrl: safeImageUrlSchema.nullable().optional().or(z.literal("")),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Hanya pengelola mitra atau super admin yang dapat menambah ruangan.", 403);
    }

    const body = await readJson(request);
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data ruangan tidak valid."), 422);
    }

    // Jam tutup harus setelah jam buka. Ruangan dengan rentang terbalik akan
    // tampil di katalog tetapi tidak punya satu slot pun yang bisa dipesan.
    const hoursError = validateOperatingHours(parsed.data.openTime, parsed.data.closeTime);
    if (hoursError) {
      return fail(hoursError, 422);
    }

    const targetOrgId =
      actor.role === "SUPER_ADMIN" && parsed.data.organizationId
        ? parsed.data.organizationId
        : actor.organizationId;

    if (!targetOrgId) {
      return fail("Workspace target tidak ditemukan.", 400);
    }

    if (actor.role === "ADMIN" && actor.organizationId !== targetOrgId) {
      return fail("Anda hanya dapat menambah ruangan pada tempat Anda sendiri.", 403);
    }

    const baseSlug = slugify(parsed.data.name) || "ruangan";
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

    const created = await prisma.room.create({
      data: {
        organizationId: targetOrgId,
        name: parsed.data.name,
        slug: uniqueSlug,
        type: parsed.data.type,
        capacity: parsed.data.capacity,
        pricePerHour: parsed.data.pricePerHour,
        openTime: parsed.data.openTime,
        closeTime: parsed.data.closeTime,
        description: parsed.data.description || null,
        imageUrl: parsed.data.imageUrl || null,
        isActive: true,
      },
    });

    return ok(
      {
        ...created,
        pricePerHour: Number(created.pricePerHour),
      },
      201,
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
