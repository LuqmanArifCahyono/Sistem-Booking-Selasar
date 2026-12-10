import { z } from "zod";
import { prisma } from "@/lib/db";
import { firstIssueMessage, fail, ok, readJson, requireActor, toErrorResponse  } from "@/lib/http";
import { addMonths, getRateCardPlan } from "@/lib/subscription";
import { recordAudit } from "@/lib/audit";

type Params = { params: Promise<{ id: string }> };

const partnerAdminActionSchema = z.object({
  action: z.enum([
    "APPROVE_NEW",
    "REJECT_NEW",
    "APPROVE_RENEWAL",
    "REJECT_RENEWAL",
    "EXTEND",
    "SUSPEND",
    "UNSUSPEND",
    "APPROVE_DELETE",
    "CANCEL_DELETION",
  ]),
  planId: z.enum(["1_MONTH", "3_MONTHS", "6_MONTHS", "12_MONTHS"]).optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  try {
    const actor = await requireActor();
    if (actor.role !== "SUPER_ADMIN") {
      return fail("Hanya Super Admin yang dapat melakukan persetujuan mitra.", 403);
    }

    const { id } = await params;
    const org = await prisma.organization.findUnique({
      where: { id },
      include: {
        users: { select: { id: true, email: true } },
      },
    });

    if (!org) return fail("Mitra workspace tidak ditemukan.", 404);

    const body = await readJson(request);
    const parsed = partnerAdminActionSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Aksi tidak valid."), 422);
    }

    const now = new Date();
    const { action, planId } = parsed.data;
    const ip = request.headers.get("x-forwarded-for");

    if (action === "APPROVE_NEW") {
      const plan = getRateCardPlan(planId ?? org.subscriptionPlan);
      const expiresAt = addMonths(now, plan.durationMonths);

      const updated = await prisma.$transaction(async (tx) => {
        const savedOrg = await tx.organization.update({
          where: { id: org.id },
          data: {
            isActive: true,
            approvalStatus: "APPROVED",
            approvedAt: now,
            subscriptionPlan: plan.id,
            subscriptionFee: plan.monthlyRate,
            subscriptionStatus: "ACTIVE",
            subscriptionPaidAt: now,
            subscriptionExpiresAt: expiresAt,
            suspendedAt: null,
            contractTerminatedAt: null,
            deletionStatus: "NONE",
            deletionRequestedAt: null,
          },
        });

        await tx.user.updateMany({
          where: { organizationId: org.id, role: "ADMIN" },
          data: { isActive: true },
        });

        return savedOrg;
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_APPROVED",
        entity: "Organization",
        entityId: org.id,
        after: { name: updated.name, plan: plan.id, expiresAt: expiresAt.toISOString() },
        ip,
      });

      return ok({ id: updated.id, approvalStatus: updated.approvalStatus, subscriptionStatus: updated.subscriptionStatus });
    }

    if (action === "REJECT_NEW") {
      await prisma.organization.update({
        where: { id: org.id },
        data: {
          isActive: false,
          approvalStatus: "REJECTED",
          subscriptionStatus: "SUSPENDED",
        },
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_REJECTED",
        entity: "Organization",
        entityId: org.id,
        after: { name: org.name, approvalStatus: "REJECTED" },
        ip,
      });

      return ok({ id: org.id, approvalStatus: "REJECTED" });
    }

    if (action === "REJECT_RENEWAL") {
      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          renewalRequestedPlan: null,
          renewalRequestedAt: null,
        },
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_RENEWAL_REJECTED",
        entity: "Organization",
        entityId: org.id,
        after: { name: updated.name },
        ip,
      });

      return ok({ id: updated.id, renewalRequestedPlan: null });
    }

    if (action === "EXTEND" || action === "APPROVE_RENEWAL" || action === "CANCEL_DELETION") {
      const plan = getRateCardPlan(
        planId ?? org.renewalRequestedPlan ?? org.subscriptionPlan,
      );
      const isRenewalOrExtend = action === "EXTEND" || action === "APPROVE_RENEWAL";
      const baseDate =
        isRenewalOrExtend && org.subscriptionExpiresAt && org.subscriptionExpiresAt > now
          ? org.subscriptionExpiresAt
          : action === "CANCEL_DELETION"
            ? addMonths(now, 1)
            : now;
      const expiresAt = isRenewalOrExtend ? addMonths(baseDate, plan.durationMonths) : baseDate;

      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          isActive: true,
          approvalStatus: "APPROVED",
          subscriptionPlan: plan.id,
          subscriptionFee: plan.monthlyRate,
          subscriptionStatus: "ACTIVE",
          subscriptionPaidAt: now,
          subscriptionExpiresAt: expiresAt,
          renewalRequestedPlan: null,
          renewalRequestedAt: null,
          suspendedAt: null,
          contractTerminatedAt: null,
          deletionStatus: "NONE",
          deletionRequestedAt: null,
        },
      });

      await recordAudit({
        actorId: actor.id,
        action:
          action === "APPROVE_RENEWAL"
            ? "PARTNER_RENEWAL_APPROVED"
            : action === "EXTEND"
              ? "PARTNER_SUBSCRIPTION_EXTEND"
              : "PARTNER_DELETION_CANCELLED",
        entity: "Organization",
        entityId: org.id,
        after: { name: updated.name, plan: plan.id, expiresAt: expiresAt.toISOString() },
        ip,
      });

      return ok({ id: updated.id, subscriptionStatus: updated.subscriptionStatus });
    }

    if (action === "SUSPEND") {
      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          subscriptionStatus: "SUSPENDED",
          suspendedAt: now,
        },
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_SUSPENDED",
        entity: "Organization",
        entityId: org.id,
        after: { name: updated.name, subscriptionStatus: "SUSPENDED" },
        ip,
      });

      return ok({ id: updated.id, subscriptionStatus: updated.subscriptionStatus });
    }

    if (action === "UNSUSPEND") {
      const hasValidExpiry = org.subscriptionExpiresAt && org.subscriptionExpiresAt > now;
      const nextExpiresAt = hasValidExpiry ? org.subscriptionExpiresAt : addMonths(now, 1);
      const daysLeft = Math.ceil((nextExpiresAt!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const nextStatus = daysLeft <= 7 ? "EXPIRING_SOON" : "ACTIVE";

      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          subscriptionStatus: nextStatus,
          subscriptionExpiresAt: nextExpiresAt,
          suspendedAt: null,
          deletionStatus: "NONE",
          deletionRequestedAt: null,
        },
      });

      await recordAudit({
        actorId: actor.id,
        action: "PARTNER_DELETION_CANCELLED",
        entity: "Organization",
        entityId: org.id,
        after: { name: updated.name, subscriptionStatus: nextStatus },
        ip,
      });

      return ok({ id: updated.id, subscriptionStatus: updated.subscriptionStatus });
    }

    // APPROVE_DELETE: Hapus permanen mitra dari web utama dan database setelah approval Super Admin
    await prisma.$transaction(async (tx) => {
      const bookingRows = await tx.booking.findMany({
        where: { organizationId: org.id },
        select: { id: true },
      });
      const bookingIds = bookingRows.map((b) => b.id);
      const roomRows = await tx.room.findMany({
        where: { organizationId: org.id },
        select: { id: true },
      });
      const roomIds = roomRows.map((r) => r.id);
      const partnerUserIds = org.users.map((u) => u.id);

      if (roomIds.length > 0 || partnerUserIds.length > 0) {
        await tx.slotLock.deleteMany({
          where: {
            OR: [
              ...(roomIds.length > 0 ? [{ roomId: { in: roomIds } }] : []),
              ...(partnerUserIds.length > 0 ? [{ lockedById: { in: partnerUserIds } }] : []),
            ],
          },
        });
      }

      if (bookingIds.length > 0) {
        await tx.bookingFacility.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.notification.deleteMany({ where: { bookingId: { in: bookingIds } } });
        await tx.booking.deleteMany({ where: { organizationId: org.id } });
      }

      if (partnerUserIds.length > 0) {
        const userBookings = await tx.booking.findMany({
          where: { createdById: { in: partnerUserIds } },
          select: { id: true },
        });
        const userBookingIds = userBookings.map((b) => b.id);
        if (userBookingIds.length > 0) {
          await tx.bookingFacility.deleteMany({ where: { bookingId: { in: userBookingIds } } });
          await tx.notification.deleteMany({ where: { bookingId: { in: userBookingIds } } });
          await tx.booking.deleteMany({ where: { id: { in: userBookingIds } } });
        }
      }

      await tx.facility.deleteMany({ where: { organizationId: org.id } });
      await tx.room.deleteMany({ where: { organizationId: org.id } });

      if (partnerUserIds.length > 0) {
        await tx.notification.deleteMany({ where: { userId: { in: partnerUserIds } } });
        await tx.auditLog.deleteMany({ where: { actorId: { in: partnerUserIds } } });
        await tx.user.deleteMany({ where: { organizationId: org.id } });
      }

      await tx.organization.delete({ where: { id: org.id } });
    });

    await recordAudit({
      actorId: actor.id,
      action: "PARTNER_DELETED_PERMANENT",
      entity: "Organization",
      entityId: org.id,
      before: { name: org.name, slug: org.slug, deletionStatus: org.deletionStatus },
      ip,
    });

    return ok({ id: org.id, deleted: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
