import { prisma } from "@/lib/db";
import { ok, toErrorResponse } from "@/lib/http";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";

/** Daftar ruang aktif pada mitra aktif publik beserta jam operasionalnya. */
export async function GET() {
  try {
    await syncWorkspaceSubscriptions();
    const rooms = await prisma.room.findMany({
      where: {
        isActive: true,
        organization: PUBLIC_ACTIVE_ORG_WHERE,
      },
      select: { id: true, name: true, slug: true, openTime: true, closeTime: true },
      orderBy: { name: "asc" },
    });

    return ok(rooms);
  } catch (error) {
    return toErrorResponse(error);
  }
}
