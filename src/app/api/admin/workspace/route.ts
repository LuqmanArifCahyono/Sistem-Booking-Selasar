import { z } from "zod";
import { prisma } from "@/lib/db";
import { firstIssueMessage, fail, ok, readJson, requireActor, toErrorResponse  } from "@/lib/http";

const updateWorkspaceSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(3, "Nama tempat minimal 3 karakter.").max(120),
  shortName: z.string().trim().min(2, "Nama singkat minimal 2 karakter.").max(60),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(60).optional(),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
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

    const updated = await prisma.organization.update({
      where: { id: targetOrgId },
      data: {
        name: parsed.data.name,
        shortName: parsed.data.shortName,
        description: parsed.data.description || null,
        address: parsed.data.address || null,
        city: parsed.data.city || "Surabaya",
        imageUrl: parsed.data.imageUrl || null,
      },
      select: {
        id: true,
        name: true,
        shortName: true,
        slug: true,
        description: true,
        address: true,
        city: true,
        imageUrl: true,
      },
    });

    return ok(updated);
  } catch (error) {
    return toErrorResponse(error);
  }
}
