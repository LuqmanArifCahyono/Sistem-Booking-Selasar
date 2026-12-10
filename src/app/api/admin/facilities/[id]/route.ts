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

type Params = { params: Promise<{ id: string }> };

const updateFacilitySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.enum(["EQUIPMENT", "COMFORT", "MENU", "MENU_PACKAGE", "BEVERAGE"]).optional(),
  price: z.coerce.number().min(0).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  servings: z.coerce.number().int().min(1).max(200).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  icon: z.string().trim().max(40).nullable().optional(),
  isAvailable: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Akses ditolak.", 403);
    }

    const existing = await prisma.facility.findUnique({ where: { id } });
    if (!existing) return fail("Fasilitas tidak ditemukan.", 404);

    if (actor.role === "ADMIN" && existing.organizationId !== actor.organizationId) {
      return fail("Anda hanya dapat mengubah fasilitas milik workspace Anda sendiri.", 403);
    }

    const body = await readJson(request);
    const parsed = updateFacilitySchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data fasilitas tidak valid."), 422);
    }

    const updated = await prisma.facility.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description?.trim() || null }
          : {}),
        ...(parsed.data.servings !== undefined ? { servings: parsed.data.servings } : {}),
        ...(parsed.data.imageUrl !== undefined
          ? { imageUrl: parsed.data.imageUrl?.trim() || null }
          : {}),
        ...(parsed.data.icon !== undefined ? { icon: parsed.data.icon } : {}),
        ...(parsed.data.isAvailable !== undefined
          ? { isAvailable: parsed.data.isAvailable }
          : {}),
      },
    });

    return ok({
      ...updated,
      price: Number(updated.price),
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

    const existing = await prisma.facility.findUnique({ where: { id } });
    if (!existing) return fail("Fasilitas tidak ditemukan.", 404);

    if (actor.role === "ADMIN" && existing.organizationId !== actor.organizationId) {
      return fail("Anda hanya dapat menghapus fasilitas milik workspace Anda sendiri.", 403);
    }

    await prisma.facility.update({
      where: { id },
      data: { isAvailable: false },
    });

    return ok({ id, isAvailable: false });
  } catch (error) {
    return toErrorResponse(error);
  }
}
