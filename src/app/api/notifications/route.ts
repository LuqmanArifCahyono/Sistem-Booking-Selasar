import { prisma } from "@/lib/db";
import { ok, requireActor, toErrorResponse } from "@/lib/http";

export async function GET() {
  try {
    const actor = await requireActor();
    const notifications = await prisma.notification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return ok(notifications);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST() {
  try {
    const actor = await requireActor();
    await prisma.notification.updateMany({
      where: { userId: actor.id, isRead: false },
      data: { isRead: true },
    });
    return ok({ readAll: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
