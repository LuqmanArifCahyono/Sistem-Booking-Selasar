import { prisma } from "@/lib/db";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { getActor } from "@/lib/session";
import { isAdmin, isSuperAdmin } from "@/lib/rbac";

/**
 * Jejak audit platform.
 *
 * Hanya untuk pemakai yang sudah masuk:
 * - Super Admin melihat seluruh jejak lintas mitra.
 * - Admin mitra hanya melihat aksi yang dilakukan akun di workspace-nya.
 * - Penyewa (USER) tidak berhak sama sekali.
 *
 * Sebelumnya rute ini terbuka tanpa sesi sehingga siapa pun bisa membaca
 * nama aktor, peran, payload before/after, bahkan IP.
 */
export async function GET(request: Request) {
  try {
    const actor = await getActor();
    if (!actor) {
      return fail("Anda harus masuk terlebih dahulu.", 401);
    }

    const superAdmin = isSuperAdmin(actor);
    const admin = isAdmin(actor);

    if (!superAdmin && !admin) {
      return fail(
        "Hanya pengelola mitra atau super admin yang dapat melihat jejak audit.",
        403,
      );
    }

    if (admin && !actor.organizationId) {
      return fail("Akun pengelola ini belum terhubung ke workspace mana pun.", 403);
    }

    const { searchParams } = new URL(request.url);
    const requestedLimit = Number(searchParams.get("limit") ?? 30);
    const take = Math.min(
      Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 30, 1),
      100,
    );

    const logs = await prisma.auditLog.findMany({
      where: superAdmin ? {} : { actor: { organizationId: actor.organizationId } },
      take,
      orderBy: { createdAt: "desc" },
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            role: true,
            organizationId: true,
            organization: { select: { id: true, name: true, shortName: true } },
          },
        },
      },
    });

    return ok(logs);
  } catch (error) {
    return toErrorResponse(error);
  }
}
