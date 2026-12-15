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
import { safeImageUrlSchema } from "@/lib/validators";

const FACILITY_CATEGORIES = [
  "EQUIPMENT",
  "COMFORT",
  "MENU",
  "MENU_PACKAGE",
  "BEVERAGE",
] as const;

const createFacilitySchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2, "Nama item minimal 2 karakter.").max(120),
  category: z.enum(FACILITY_CATEGORIES).default("EQUIPMENT"),
  price: z.coerce.number().min(0, "Harga tidak boleh negatif."),
  description: z.string().trim().max(500).nullable().optional().or(z.literal("")),
  servings: z.coerce.number().int().min(1).max(200).nullable().optional(),
  imageUrl: safeImageUrlSchema.nullable().optional().or(z.literal("")),
  icon: z.string().trim().max(40).optional(),
});

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Hanya pengelola mitra atau super admin yang dapat menambah fasilitas.", 403);
    }

    const body = await readJson(request);
    const parsed = createFacilitySchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data fasilitas tidak valid."), 422);
    }

    const targetOrgId =
      actor.role === "SUPER_ADMIN" && parsed.data.organizationId
        ? parsed.data.organizationId
        : actor.organizationId;

    if (!targetOrgId) {
      return fail("Workspace target tidak ditemukan.", 400);
    }

    if (actor.role === "ADMIN" && actor.organizationId !== targetOrgId) {
      return fail("Anda hanya dapat menambah fasilitas pada workspace Anda sendiri.", 403);
    }

    const defaultIcon =
      parsed.data.icon ||
      (parsed.data.category === "MENU_PACKAGE"
        ? "package"
        : parsed.data.category === "MENU" || parsed.data.category === "BEVERAGE"
          ? "utensils"
          : "projector");

    const created = await prisma.facility.create({
      data: {
        organizationId: targetOrgId,
        name: parsed.data.name,
        category: parsed.data.category,
        price: parsed.data.price,
        description: parsed.data.description?.trim() || null,
        servings: parsed.data.category === "MENU_PACKAGE" ? parsed.data.servings ?? null : null,
        imageUrl: parsed.data.imageUrl?.trim() || null,
        icon: defaultIcon,
        isAvailable: true,
      },
    });

    return ok(
      {
        ...created,
        price: Number(created.price),
      },
      201,
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
