import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { type AccountRowData } from "@/components/superadmin/AccountTable";
import { type OrganizationOption } from "@/components/superadmin/CreateAdminForm";
import {
  type SuperAdminAuditLogRow,
  SuperAdminPanelClient,
} from "@/components/superadmin/SuperAdminPanelClient";
import { type SuperAdminPartnerRow } from "@/components/superadmin/SuperAdminPartnersPanel";
import {
  computeDaysExpired,
  computeDaysRemaining,
  syncWorkspaceSubscriptions,
} from "@/lib/subscription";

export const metadata: Metadata = {
  title: "Panel Super Admin — VeteranSpace",
};

export const instant = false;

export default async function SuperAdminPage() {
  await connection();
  await syncWorkspaceSubscriptions();
  const user = await getSessionUser();

  const [accounts, organizations, activeBookings, totalBookings, mustChange, auditLogs, allWorkspaces, allBookings] =
    await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          position: true,
          mustChangePassword: true,
          isActive: true,
          organization: { select: { name: true } },
        },
        orderBy: [{ role: "asc" }, { email: "asc" }],
      }),
      prisma.organization.findMany({
        where: { isActive: true, approvalStatus: "APPROVED", rooms: { some: { isActive: true } } },
        select: { id: true, shortName: true, faculty: true },
        orderBy: [{ faculty: "asc" }, { name: "asc" }],
      }),
      prisma.booking.count({ where: { deletedAt: null, status: "DIJADWALKAN" } }),
      prisma.booking.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { mustChangePassword: true, isActive: true } }),
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          entity: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
      }),
      prisma.organization.findMany({
        where: {
          // Sembunyikan organisasi legacy (nonaktif) dari kontrol rate card,
          // tetapi pengajuan mitra baru (PENDING) tetap tampil untuk disetujui.
          approvalStatus: { in: ["PENDING", "APPROVED"] },
          OR: [{ approvalStatus: "PENDING" }, { isActive: true }],
        },
        include: {
          rooms: { where: { isActive: true }, select: { id: true } },
          users: {
            where: { role: "ADMIN" },
            select: { name: true, email: true },
            take: 1,
          },
          bookings: { where: { deletedAt: null } },
        },
        orderBy: [{ approvalStatus: "desc" }, { rating: "desc" }, { name: "asc" }],
      }),
      prisma.booking.findMany({
        where: { deletedAt: null },
        include: {
          organization: { select: { name: true } },
          room: { select: { name: true } },
        },
      }),
    ]);

  let totalGrossTurnover = 0;
  let totalPlatformCommission = 0;
  let totalProductiveHours = 0;
  const wsCounter = new Map<string, number>();
  const roomCounter = new Map<string, number>();

  allBookings.forEach((b) => {
    totalGrossTurnover += Number(b.totalPrice);
    totalPlatformCommission += Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1);
    totalProductiveHours += b.durationHours ?? 1;
    wsCounter.set(b.organization.name, (wsCounter.get(b.organization.name) ?? 0) + 1);
    const roomKey = `${b.room.name} (${b.organization.name})`;
    roomCounter.set(roomKey, (roomCounter.get(roomKey) ?? 0) + 1);
  });

  const topEntry = (counter: Map<string, number>): string =>
    [...counter.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Belum ada data";
  totalProductiveHours = Math.round(totalProductiveHours * 100) / 100;

  // Hanya mitra yang benar-benar beroperasi (aktif + punya ruangan aktif).
  // Organisasi legacy hasil migrasi (isActive=false, tanpa ruangan) tidak boleh
  // ikut dihitung sebagai mitra berbayar.
  const approvedWorkspaces = allWorkspaces.filter(
    (w) =>
      w.approvalStatus === "APPROVED" &&
      w.isActive &&
      w.rooms.length > 0 &&
      // Samakan dengan katalog publik: mitra ditangguhkan tidak dihitung aktif.
      (w.subscriptionStatus === "ACTIVE" || w.subscriptionStatus === "EXPIRING_SOON"),
  );
  const totalMonthlySubscription = approvedWorkspaces.reduce(
    (sum, ws) => sum + (Number(ws.subscriptionFee) || 250000),
    0,
  );

  const workspacesBreakdown = approvedWorkspaces.map((ws) => {
    const wsGross = ws.bookings.reduce((sum, b) => sum + Number(b.totalPrice), 0);
    const wsCommission = Math.round(wsGross * 0.1);
    const wsNet = wsGross - wsCommission;

    return {
      id: ws.id,
      name: ws.name,
      shortName: ws.shortName,
      city: ws.city || "Surabaya",
      bookingCount: ws.bookings.length,
      totalGrossRevenue: wsGross,
      platformCommission: wsCommission,
      vendorNetRevenue: wsNet,
      subscriptionFee: Number(ws.subscriptionFee) || 250000,
      subscriptionStatus: ws.subscriptionStatus || "ACTIVE",
    };
  });

  const partnerRows: SuperAdminPartnerRow[] = allWorkspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    shortName: ws.shortName,
    slug: ws.slug,
    city: ws.city || "Surabaya",
    address: ws.address,
    faculty: ws.faculty,
    approvalStatus: ws.approvalStatus,
    subscriptionPlan: ws.subscriptionPlan || "1_MONTH",
    subscriptionFee: Number(ws.subscriptionFee) || 250000,
    subscriptionStatus: ws.subscriptionStatus || "ACTIVE",
    subscriptionExpiresAt: ws.subscriptionExpiresAt?.toISOString() ?? null,
    daysRemaining: computeDaysRemaining(ws.subscriptionExpiresAt),
    daysExpired: computeDaysExpired(ws.subscriptionExpiresAt),
    deletionStatus: ws.deletionStatus || "NONE",
    roomsCount: ws.rooms.length,
    adminName: ws.users[0]?.name ?? null,
    adminEmail: ws.users[0]?.email ?? null,
  }));

  const rows: AccountRowData[] = accounts.map((account) => ({
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    position: account.position,
    organizationName: account.organization?.name ?? null,
    mustChangePassword: account.mustChangePassword,
    isActive: account.isActive,
  }));

  const organizationOptions: OrganizationOption[] = organizations.map((org) => ({
    id: org.id,
    shortName: org.shortName,
    faculty: org.faculty,
  }));

  const auditRows: SuperAdminAuditLogRow[] = auditLogs.map((log) => ({
    id: log.id,
    action: log.action,
    entity: log.entity,
    createdAt: log.createdAt.toISOString(),
    actor: { name: log.actor.name, email: log.actor.email },
  }));

  const stats = [
    { label: "Jadwal Aktif", value: activeBookings, hint: "Sesi booking terkonfirmasi" },
    { label: "Total Transaksi", value: totalBookings, hint: "Seluruh riwayat jadwal tercatat" },
    { label: "Workspace Mitra", value: approvedWorkspaces.length, hint: "Mitra aktif & beroperasi" },
    { label: "Password Default", value: mustChange, hint: `Dari total ${rows.length} akun terdaftar` },
  ];

  return (
    <SuperAdminPanelClient
      user={{
        name: user?.name ?? "Super Admin",
        email: user?.email ?? "",
        mustChangePassword: Boolean(user?.mustChangePassword),
      }}
      stats={stats}
      revenueBookings={allBookings.map((b) => ({
        id: b.id,
        title: b.title,
        date: b.date,
        roomName: b.room.name,
        workspaceName: b.organization.name,
        totalPrice: Number(b.totalPrice),
        platformFee: Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1),
        vendorNet: Number(b.vendorNet) || Math.round(Number(b.totalPrice) * 0.9),
        status: b.status,
      }))}
      partners={partnerRows}
      financials={{
        totalPlatformCommission,
        totalMonthlySubscription,
        totalGrossTurnover,
        totalProductiveHours,
        mostPopularWorkspace: topEntry(wsCounter),
        mostPopularRoom: topEntry(roomCounter),
        workspacesBreakdown,
      }}
      organizations={organizationOptions}
      accounts={rows}
      auditLogs={auditRows}
    />
  );
}
