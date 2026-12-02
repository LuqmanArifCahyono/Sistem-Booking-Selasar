import { prisma } from "@/lib/db";

export {
  RATE_CARD_PLANS,
  RATE_CARD_BY_ID,
  getRateCardPlan,
  type SubscriptionPlanId,
  type RateCardPlan,
} from "@/lib/rate-cards";

export function addMonths(from: Date, months: number): Date {
  const next = new Date(from);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function computeDaysRemaining(expiresAt: Date | null | undefined, now = new Date()): number | null {
  if (!expiresAt) return null;
  const diffMs = expiresAt.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function computeDaysExpired(expiresAt: Date | null | undefined, now = new Date()): number {
  if (!expiresAt) return 0;
  const diffMs = now.getTime() - expiresAt.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Filter Prisma `where` untuk mitra yang layak tampil di web utama publik:
 * harus sudah disetujui Super Admin, aktif, dan langganannya belum habis/ditangguhkan.
 */
export const PUBLIC_ACTIVE_ORG_WHERE = {
  isActive: true,
  approvalStatus: "APPROVED",
  subscriptionStatus: { in: ["ACTIVE", "EXPIRING_SOON"] },
  rooms: { some: { isActive: true } },
};

/**
 * Sinkronisasi status langganan seluruh mitra yang sudah disetujui secara lazy:
 * - <= 7 hari menjelang habis -> EXPIRING_SOON (tetap tayang, muncul warning di Admin & Super Admin)
 * - Melewati batas habis (< 30 hari) -> SUSPENDED (ditangguhkan dari web utama hingga diperpanjang atau putus kontrak)
 * - Melewati batas habis >= 30 hari tanpa putus kontrak -> PENDING_DELETION + deletionStatus = AUTO_EXPIRED_30D (menunggu approval hapus Super Admin)
 */
export async function syncWorkspaceSubscriptions(): Promise<void> {
  const now = new Date();
  const orgs = await prisma.organization.findMany({
    where: {
      isActive: true,
      approvalStatus: "APPROVED",
      subscriptionExpiresAt: { not: null },
    },
    select: {
      id: true,
      subscriptionExpiresAt: true,
      subscriptionStatus: true,
      suspendedAt: true,
      deletionStatus: true,
      deletionRequestedAt: true,
    },
  });

  const updates: Promise<unknown>[] = [];

  for (const org of orgs) {
    if (!org.subscriptionExpiresAt) continue;
    if (org.deletionStatus === "CONTRACT_TERMINATED") continue;

    const msUntilExpiry = org.subscriptionExpiresAt.getTime() - now.getTime();
    const daysLeft = Math.ceil(msUntilExpiry / (1000 * 60 * 60 * 24));
    const daysExpired = msUntilExpiry < 0 ? Math.floor(-msUntilExpiry / (1000 * 60 * 60 * 24)) : 0;

    if (msUntilExpiry <= 0) {
      if (daysExpired >= 30) {
        if (org.deletionStatus !== "AUTO_EXPIRED_30D" || org.subscriptionStatus !== "PENDING_DELETION") {
          updates.push(
            prisma.organization.update({
              where: { id: org.id },
              data: {
                subscriptionStatus: "PENDING_DELETION",
                suspendedAt: org.suspendedAt ?? org.subscriptionExpiresAt,
                deletionStatus: "AUTO_EXPIRED_30D",
                deletionRequestedAt: org.deletionRequestedAt ?? now,
              },
            }),
          );
        }
      } else if (org.subscriptionStatus !== "SUSPENDED") {
        updates.push(
          prisma.organization.update({
            where: { id: org.id },
            data: {
              subscriptionStatus: "SUSPENDED",
              suspendedAt: org.suspendedAt ?? org.subscriptionExpiresAt,
            },
          }),
        );
      }
    } else if (org.subscriptionStatus === "ACTIVE" || org.subscriptionStatus === "EXPIRING_SOON") {
      // Hanya sinkronkan ACTIVE <-> EXPIRING_SOON; jangan timpa status SUSPENDED (penangguhan manual),
      // TERMINATION_REQUESTED, atau PENDING_DELETION sebelum diperpanjang/dipulihkan eksplisit.
      if (daysLeft <= 7) {
        if (org.subscriptionStatus !== "EXPIRING_SOON") {
          updates.push(
            prisma.organization.update({
              where: { id: org.id },
              data: { subscriptionStatus: "EXPIRING_SOON" },
            }),
          );
        }
      } else if (org.subscriptionStatus !== "ACTIVE") {
        updates.push(
          prisma.organization.update({
            where: { id: org.id },
            data: {
              subscriptionStatus: "ACTIVE",
              suspendedAt: null,
            },
          }),
        );
      }
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}
