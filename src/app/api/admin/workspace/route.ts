import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { firstIssueMessage, fail, ok, readJson, requireActor, toErrorResponse } from "@/lib/http";
import { mitraProfileInfoSchema } from "@/lib/mitra-profile";
import { safeImageUrlSchema } from "@/lib/validators";

const updateWorkspaceSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(3, "Nama tempat minimal 3 karakter.").max(120).optional(),
  shortName: z.string().trim().min(2, "Nama singkat minimal 2 karakter.").max(60).optional(),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(60).optional(),
  imageUrl: safeImageUrlSchema.optional().or(z.literal("")),
  logoUrl: safeImageUrlSchema.optional().or(z.literal("")),
  profileInfo: mitraProfileInfoSchema.optional(),
});

export async function PATCH(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Hanya pengelola mitra atau super admin yang dapat mengubah info tempat.", 403);
    }

    const body = await readJson(request);
    const parsed = updateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data workspace tidak valid."), 422);
    }

    const targetOrgId =
      actor.role === "SUPER_ADMIN" && parsed.data.organizationId
        ? parsed.data.organizationId
        : actor.organizationId;

    if (!targetOrgId) {
      return fail("Workspace target tidak ditemukan.", 400);
    }

    if (actor.role === "ADMIN" && actor.organizationId !== targetOrgId) {
      return fail("Anda hanya dapat mengubah informasi tempat Anda sendiri.", 403);
    }

    const updateData: Prisma.OrganizationUpdateInput = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.shortName !== undefined) updateData.shortName = parsed.data.shortName;
    if (parsed.data.description !== undefined) updateData.description = parsed.data.description || null;
    if (parsed.data.address !== undefined) updateData.address = parsed.data.address || null;
    if (parsed.data.city !== undefined) updateData.city = parsed.data.city || "Surabaya";
    if (parsed.data.imageUrl !== undefined) updateData.imageUrl = parsed.data.imageUrl || null;
    if (parsed.data.logoUrl !== undefined) updateData.logoUrl = parsed.data.logoUrl || null;
    if (parsed.data.profileInfo !== undefined) {
      updateData.profileInfo = parsed.data.profileInfo as Prisma.InputJsonValue;
    }

    if (Object.keys(updateData).length === 0) {
      return fail("Tidak ada perubahan data yang dikirim.", 400);
    }

    const updated = await prisma.organization.update({
      where: { id: targetOrgId },
      data: updateData,
      select: {
        id: true,
        name: true,
        shortName: true,
        slug: true,
        description: true,
        address: true,
        city: true,
        imageUrl: true,
        logoUrl: true,
        profileInfo: true,
      },
    });

    return ok(updated);
  } catch (error) {
    return toErrorResponse(error);
  }
}
