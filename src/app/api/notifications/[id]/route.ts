import { prisma } from "@/lib/db";
import { fail, ok, requireActor, toErrorResponse } from "@/lib/http";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const actor = await requireActor();

    const notif = await prisma.notification.findFirst({
      where: { id, userId: actor.id },
    });
    if (!notif) return fail("Notifikasi tidak ditemukan.", 404);

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return ok(updated);
  } catch (error) {
    return toErrorResponse(error);
  }
}
