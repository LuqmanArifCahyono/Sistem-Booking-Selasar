import { prisma } from "@/lib/db";
import { ok, toErrorResponse } from "@/lib/http";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";

/** Daftar mitra aktif publik untuk dropdown dan filter kalender. */
export async function GET() {
  try {
    await syncWorkspaceSubscriptions();
    const organizations = await prisma.organization.findMany({
      where: PUBLIC_ACTIVE_ORG_WHERE,
      select: {
        id: true,
        name: true,
        slug: true,
        shortName: true,
        faculty: true,
        studyProgram: true,
        colorHex: true,
      },
      orderBy: [{ faculty: "asc" }, { name: "asc" }],
    });

    return ok(organizations);
  } catch (error) {
    return toErrorResponse(error);
  }
}
