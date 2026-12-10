import { z } from "zod";
import { prisma } from "@/lib/db";
import { firstIssueMessage, fail, ok, readJson, requireActor, toErrorResponse  } from "@/lib/http";
import { getRateCardPlan } from "@/lib/subscription";
import { recordAudit } from "@/lib/audit";

const subscriptionActionSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  action: z.enum(["RENEW", "TERMINATE_CONTRACT"]),
  planId: z.enum(["1_MONTH", "3_MONTHS", "6_MONTHS", "12_MONTHS"]).optional(),
});

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Hanya pengelola mitra atau super admin yang dapat mengatur langganan.", 403);
    }

    const body = await readJson(request);
    const parsed = subscriptionActionSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Permintaan langganan tidak valid."), 422);
    }

    const targetOrgId =
      actor.role === "SUPER_ADMIN" && parsed.data.organizationId
        ? parsed.data.organizationId
        : actor.organizationId;

    if (!targetOrgId) {
      return fail("Workspace mitra tidak ditemukan.", 400);
    }

    if (actor.role === "ADMIN" && actor.organizationId !== targetOrgId) {
      return fail("Anda hanya dapat mengelola langganan workspace Anda sendiri.", 403);
    }

    const org = await prisma.organization.findUnique({ where: { id: targetOrgId } });
    if (!org) return fail("Workspace mitra tidak ditemukan.", 404);

    const now = new Date();

    if (parsed.data.action === "RENEW") {
      const plan = getRateCardPlan(parsed.data.planId ?? org.subscriptionPlan);

      // Pengajuan perpanjangan tidak langsung mengaktifkan paket sendiri;
      // masuk antrean persetujuan Super Admin terlebih dahulu.
      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          renewalRequestedPlan: plan.id,
          renewalRequestedAt: now,
        },
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_RENEWAL_REQUESTED",
        entity: "Organization",
        entityId: org.id,
        after: {
          requestedPlan: plan.id,
          totalPrice: plan.totalPrice,
          requestedAt: now.toISOString(),
        },
        ip: request.headers.get("x-forwarded-for"),
      });

      return ok({
        id: updated.id,
        pendingApproval: true,
        renewalRequestedPlan: updated.renewalRequestedPlan,
        renewalRequestedAt: updated.renewalRequestedAt?.toISOString() ?? null,
        subscriptionStatus: updated.subscriptionStatus,
      });
    }

    // TERMINATE_CONTRACT: Mitra secara sadar memutus kontrak -> antrean approval hapus Super Admin
    const updated = await prisma.organization.update({
      where: { id: org.id },
      data: {
        subscriptionStatus: "TERMINATION_REQUESTED",
        contractTerminatedAt: now,
        deletionStatus: "CONTRACT_TERMINATED",
        deletionRequestedAt: now,
      },
    });

    await recordAudit({
      actorId: actor.id,
      action: "PARTNER_CONTRACT_TERMINATED",
      entity: "Organization",
      entityId: org.id,
      after: {
        deletionStatus: "CONTRACT_TERMINATED",
        subscriptionStatus: "TERMINATION_REQUESTED",
      },
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok({
      id: updated.id,
      subscriptionStatus: updated.subscriptionStatus,
      deletionStatus: updated.deletionStatus,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
