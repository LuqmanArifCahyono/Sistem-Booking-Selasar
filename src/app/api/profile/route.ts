import { z } from "zod";
import { prisma } from "@/lib/db";
import { firstIssueMessage, fail, ok, readJson, requireActor, toErrorResponse  } from "@/lib/http";
import { safeImageUrlSchema } from "@/lib/validators";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  phone: z
    .string()
    .trim()
    .max(25, "Nomor kontak terlalu panjang.")
    .regex(/^[0-9+\-\s]*$/, "Nomor kontak hanya boleh berisi angka, spasi, +, atau -.")
    .optional()
    .or(z.literal("")),
  imageUrl: safeImageUrlSchema.nullable().optional().or(z.literal("")),
});

export async function PATCH(request: Request) {
  try {
    const actor = await requireActor();
    const body = await readJson(request);
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data profil tidak valid."), 422);
    }

    const updated = await prisma.user.update({
      where: { id: actor.id },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone ? parsed.data.phone : null,
        ...(parsed.data.imageUrl !== undefined
          ? { imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl.trim() : null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        imageUrl: true,
        role: true,
      },
    });

    return ok(updated);
  } catch (error) {
    return toErrorResponse(error);
  }
}
