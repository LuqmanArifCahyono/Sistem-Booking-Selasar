import { requireActor, ok, toErrorResponse, fail } from "@/lib/http";
import { getAdminTimeline, toISO } from "@/lib/admin-timeline";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Akses khusus Sub-Admin dan Super Admin.", 403);
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date") || toISO(new Date());
    let roomId = searchParams.get("roomId") || undefined;

    // Admin hanya boleh melihat timeline ruangan milik workspace-nya sendiri.
    // Tanpa ini, request tanpa roomId jatuh ke ruangan pertama di database
    // (bisa milik mitra lain atau data legacy).
    if (actor.role === "ADMIN") {
      const ownRoom = roomId
        ? await prisma.room.findFirst({
            where: { id: roomId, organizationId: actor.organizationId ?? "__none__" },
            select: { id: true },
          })
        : await prisma.room.findFirst({
            where: { organizationId: actor.organizationId ?? "__none__", isActive: true },
            orderBy: { createdAt: "asc" },
            select: { id: true },
          });
      if (!ownRoom) return fail("Ruangan tidak ditemukan pada workspace Anda.", 404);
      roomId = ownRoom.id;
    }

    const timeline = await getAdminTimeline(dateParam, roomId);
    return ok(timeline);
  } catch (error) {
    return toErrorResponse(error);
  }
}
