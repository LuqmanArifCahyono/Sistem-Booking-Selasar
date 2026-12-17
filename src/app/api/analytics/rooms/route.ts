import { z } from "zod";
import { requireActor, ok, fail, toErrorResponse } from "@/lib/http";
import { ForbiddenError } from "@/lib/rbac";
import { dateSchema } from "@/lib/validators";
import { getRoomUsageAnalytics } from "@/lib/room-analytics";

const querySchema = z
  .object({
    startDate: dateSchema,
    endDate: dateSchema,
    organizationId: z.string().trim().min(1).optional(),
    roomId: z.string().trim().min(1).optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "Tanggal selesai harus sama atau lebih besar dari tanggal mulai.",
    path: ["endDate"],
  });

export async function GET(request: Request) {
  try {
    const actor = await requireActor();

    if (actor.role === "USER") {
      throw new ForbiddenError(
        "Hanya pengelola mitra atau Super Admin yang dapat mengakses analitik ruangan.",
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      startDate: searchParams.get("startDate") ?? "",
      endDate: searchParams.get("endDate") ?? "",
      organizationId: searchParams.get("organizationId") || undefined,
      roomId: searchParams.get("roomId") || undefined,
    });

    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message || "Parameter tanggal analitik tidak valid.",
        422,
      );
    }

    // Admin mitra dikunci ketat ke organizationId miliknya sendiri
    const scopedOrgId =
      actor.role === "ADMIN"
        ? actor.organizationId ?? undefined
        : parsed.data.organizationId;

    if (actor.role === "ADMIN" && !scopedOrgId) {
      throw new ForbiddenError("Akun admin belum terhubung ke mitra workspace.");
    }

    const report = await getRoomUsageAnalytics({
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      organizationId: scopedOrgId,
      roomId: parsed.data.roomId,
    });

    return ok(report);
  } catch (error) {
    return toErrorResponse(error);
  }
}
