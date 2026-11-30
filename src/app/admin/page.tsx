import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/guard";
import { getAdminTimeline, toISO, toDMY } from "@/lib/admin-timeline";
import { AdminClient } from "@/components/admin/AdminClient";
import { MitraFinancialRecap } from "@/components/admin/MitraFinancialRecap";
import type { AdminOrganizationFilter, AdminActivityLogItem } from "@/types/admin";

export const metadata: Metadata = {
  title: "Panel Pengelola Mitra — CampusSpace",
};

export const instant = false;

const DOT_MAP: Record<string, string> = {
  "#2563EB": "bg-blue-600",
  "#7C3AED": "bg-purple-600",
  "#059669": "bg-emerald-600",
  "#DB2777": "bg-pink-600",
  "#D97706": "bg-amber-500",
  "#0891B2": "bg-cyan-600",
};

export default async function AdminPage() {
  await connection();
  const user = await requireRole(["ADMIN", "SUPER_ADMIN"], "/admin");
  const initialDateISO = toISO(new Date());

  const [dbOrgs, room, auditLogsRaw] = await Promise.all([
    prisma.organization.findMany({
      where: { isActive: true, rooms: { some: { isActive: true } } },
      orderBy: [{ rating: "desc" }, { name: "asc" }],
    }),
    prisma.room.findFirst({
      where: user.organizationId ? { organizationId: user.organizationId, isActive: true } : { isActive: true },
      select: { id: true, name: true, openTime: true, closeTime: true },
    }),
    prisma.auditLog.findMany({
      take: 30,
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
    }),
  ]);

  const activeRoom = room ?? {
    id: "default-room",
    name: "Ruangan Mitra",
    openTime: "08:00",
    closeTime: "22:00",
  };

  const timelineData = await getAdminTimeline(initialDateISO, activeRoom.id);

  const initialOrganizations: AdminOrganizationFilter[] = dbOrgs.map((org) => ({
    id: org.id,
    name: org.name,
    colorHex: org.colorHex,
    dotClass: DOT_MAP[org.colorHex] || "bg-blue-600",
    checked: true,
  }));

  const initialActivityLogs: AdminActivityLogItem[] = auditLogsRaw.map((log) => {
    let beforeObj: Record<string, unknown> = {};
    let afterObj: Record<string, unknown> = {};
    try { if (log.before) beforeObj = JSON.parse(log.before); } catch {}
    try { if (log.after) afterObj = JSON.parse(log.after); } catch {}

    const isBooking = log.action === "BOOKING_CREATE";
    const title = (afterObj.title as string) || (beforeObj.title as string) || "Peminjaman Ruang";
    const rawDate = (afterObj.date as string) || (beforeObj.date as string) || toISO(log.createdAt);
    const start = (afterObj.startTime as string) || (beforeObj.startTime as string) || "08:00";
    const end = (afterObj.endTime as string) || (beforeObj.endTime as string) || "10:00";

    return {
      id: log.id,
      type: isBooking ? ("booking" as const) : ("batal" as const),
      organizationId: log.actor.organizationId || "lainnya",
      organizationName: log.actor.organization?.name || "Pengelola Workspace",
      personInCharge: log.actor.name,
      eventName: title,
      date: rawDate.includes("-") ? toDMY(rawDate) : rawDate,
      timeRange: `${start.replace(":", ".")} - ${end.replace(":", ".")} WIB`,
      timestamp: `${toDMY(toISO(log.createdAt))} • ${log.createdAt.toISOString().slice(11, 16)} WIB`,
      slotTag: isBooking ? "Booking Baru" : "Slot Otomatis Dibuka",
      reason: (afterObj.reason as string) || "Pelepasan jadwal oleh peminjam.",
      cancellationStatus: "Pembatalan Mandiri User",
    };
  });

  // Ambil data spesifik workspace mitra jika user adalah ADMIN
  let myWorkspace = null;
  let grossRevenue = 0;
  let platformFeeCut = 0;
  let netRevenue = 0;
  let bookingRecapList: any[] = [];

  const targetOrgId = user.organizationId || dbOrgs[0]?.id;

  if (targetOrgId) {
    myWorkspace = await prisma.organization.findUnique({
      where: { id: targetOrgId },
      include: {
        bookings: {
          where: { deletedAt: null },
          include: {
            room: { select: { name: true } },
            createdBy: { select: { name: true, email: true } },
            facilities: {
              include: { facility: { select: { name: true } } },
            },
          },
          orderBy: [{ date: "desc" }, { startTime: "desc" }],
        },
      },
    });

    if (myWorkspace) {
      grossRevenue = myWorkspace.bookings.reduce((sum, b) => sum + Number(b.totalPrice), 0);
      platformFeeCut = Math.round(grossRevenue * 0.1);
      netRevenue = grossRevenue - platformFeeCut;

      bookingRecapList = myWorkspace.bookings.map((b) => ({
        id: b.id,
        title: b.title,
        date: b.date,
        startTime: b.startTime,
        endTime: b.endTime,
        roomName: b.room.name,
        customerName: b.pjName || b.createdBy.name,
        customerEmail: b.createdBy.email,
        totalPrice: Number(b.totalPrice),
        platformFee: Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1),
        vendorNet: Number(b.vendorNet) || Math.round(Number(b.totalPrice) * 0.9),
        paymentStatus: b.paymentStatus ?? "PAID",
        invoiceNumber: b.invoiceNumber,
        facilityNames: b.facilities.map((f) => f.facility.name),
      }));
    }
  }

  return (
    <div className="space-y-6">
      {/* Financial & Transaction Recap for Mitra */}
      {myWorkspace && (
        <MitraFinancialRecap
          workspaceName={myWorkspace.name}
          grossRevenue={grossRevenue}
          platformFeeCut={platformFeeCut}
          netRevenue={netRevenue}
          subscriptionFee={Number(myWorkspace.subscriptionFee) || 250000}
          subscriptionStatus={myWorkspace.subscriptionStatus || "ACTIVE"}
          bookingRecap={bookingRecapList}
        />
      )}

      {/* Existing Interactive Slot Management & Timeline */}
      <AdminClient
        initialSlots={timelineData.slots}
        initialStats={timelineData.stats}
        initialActivityLogs={initialActivityLogs}
        initialOrganizations={initialOrganizations}
        initialDateISO={initialDateISO}
        room={activeRoom}
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          position: user.position,
          organizationId: user.organizationId,
          organizationName: myWorkspace?.name ?? null,
          mustChangePassword: user.mustChangePassword,
        }}
      />
    </div>
  );
}
