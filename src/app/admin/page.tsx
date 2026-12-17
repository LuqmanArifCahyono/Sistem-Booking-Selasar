import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/guard";
import { getAdminTimeline, toISO } from "@/lib/admin-timeline";
import {
  computeDaysExpired,
  computeDaysRemaining,
  syncWorkspaceSubscriptions,
} from "@/lib/subscription";
import { normalizeMitraProfileInfo } from "@/lib/mitra-profile";
import {
  MitraPanelClient,
  type MitraFacilityItem,
  type MitraRoomItem,
  type MitraWorkspaceOption,
} from "@/components/admin/MitraPanelClient";
import type {
  BookingRecapItem,
  RoomRevenueSummary,
} from "@/components/admin/MitraFinancialRecap";

export const metadata: Metadata = {
  title: "Panel Pengelola Mitra - VeteranSpace",
};

export const instant = false;

interface AdminPageProps {
  searchParams: Promise<{ ws?: string }>;
}

export default async function AdminPage(props: AdminPageProps) {
  await connection();
  await syncWorkspaceSubscriptions();
  const [user, query] = await Promise.all([
    requireRole(["ADMIN", "SUPER_ADMIN"], "/admin"),
    props.searchParams,
  ]);

  const initialDateISO = toISO(new Date());

  // Jika SUPER_ADMIN, boleh memilih mitra lewat ?ws=slug; jika ADMIN, dikunci ketat ke organizationId miliknya.
  const allWorkspaces =
    user.role === "SUPER_ADMIN"
      ? await prisma.organization.findMany({
          where: { isActive: true, rooms: { some: { isActive: true } } },
          select: { id: true, name: true, shortName: true, slug: true },
          orderBy: [{ rating: "desc" }, { name: "asc" }],
        })
      : [];

  let targetOrg = null;

  if (user.role === "ADMIN" && user.organizationId) {
    targetOrg = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      include: {
        rooms: {
          // Ruangan nonaktif tetap diambil supaya pengelola bisa mengaktifkannya lagi.
          include: {
            reviews: {
              select: { rating: true, reasonTag: true, comment: true },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: [{ isActive: "desc" }, { pricePerHour: "asc" }],
        },
        facilities: {
          where: { isAvailable: true },
          orderBy: { price: "asc" },
        },
        bookings: {
          where: { deletedAt: null },
          include: {
            room: { select: { id: true, name: true } },
            createdBy: { select: { name: true, email: true } },
            facilities: {
              include: { facility: { select: { name: true } } },
            },
          },
          orderBy: [{ date: "desc" }, { startTime: "desc" }],
        },
      },
    });
  } else {
    const selectedSlug = query.ws || allWorkspaces[0]?.slug;
    if (selectedSlug) {
      targetOrg = await prisma.organization.findUnique({
        where: { slug: selectedSlug },
        include: {
          rooms: {
            where: { isActive: true },
            include: {
              reviews: {
                select: { rating: true, reasonTag: true, comment: true },
                orderBy: { createdAt: "desc" },
              },
            },
            orderBy: { pricePerHour: "asc" },
          },
          facilities: {
            where: { isAvailable: true },
            orderBy: { price: "asc" },
          },
          bookings: {
            where: { deletedAt: null },
            include: {
              room: { select: { id: true, name: true } },
              createdBy: { select: { name: true, email: true } },
              facilities: {
                include: { facility: { select: { name: true } } },
              },
            },
            orderBy: [{ date: "desc" }, { startTime: "desc" }],
          },
        },
      });
    }
  }

  if (!targetOrg) {
    notFound();
  }

  const rooms: MitraRoomItem[] = targetOrg.rooms.map((r) => {
    const reviewCount = r.reviews.length;
    const avgRating =
      reviewCount > 0
        ? Math.round((r.reviews.reduce((s, rv) => s + rv.rating, 0) / reviewCount) * 10) / 10
        : 0;
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      type: r.type,
      capacity: r.capacity,
      pricePerHour: Number(r.pricePerHour),
      openTime: r.openTime,
      closeTime: r.closeTime,
      description: r.description,
      imageUrl: r.imageUrl,
      isActive: r.isActive,
      reviewCount,
      avgRating,
      topReasonTag: r.reviews[0]?.reasonTag ?? null,
      latestReviewComment: r.reviews[0]?.comment ?? null,
    };
  });

  const facilities: MitraFacilityItem[] = targetOrg.facilities.map((f) => ({
    id: f.id,
    name: f.name,
    category: f.category,
    price: Number(f.price),
    description: f.description,
    servings: f.servings,
    imageUrl: f.imageUrl,
  }));

  const activeRoomId = rooms[0]?.id ?? "default-room";
  const timelineData = await getAdminTimeline(initialDateISO, activeRoomId);

  const nonCancelledBookings = targetOrg.bookings.filter(
    (b) => b.status !== "DIBATALKAN",
  );
  const grossRevenue = nonCancelledBookings.reduce(
    (sum, b) => sum + Number(b.totalPrice),
    0,
  );
  const platformFeeCut = Math.round(grossRevenue * 0.1);
  const netRevenue = grossRevenue - platformFeeCut;

  // Hitung performa per ruangan milik workspace ini
  const roomBreakdown: RoomRevenueSummary[] = rooms.map((rm) => {
    const rmBookings = nonCancelledBookings.filter((b) => b.roomId === rm.id);
    const rmGross = rmBookings.reduce((sum, b) => sum + Number(b.totalPrice), 0);
    const rmNet = rmBookings.reduce(
      (sum, b) => sum + (Number(b.vendorNet) || Math.round(Number(b.totalPrice) * 0.9)),
      0,
    );
    const rmHours = rmBookings.reduce((sum, b) => sum + (b.durationHours ?? 1), 0);
    return {
      roomId: rm.id,
      roomName: rm.name,
      sessions: rmBookings.length,
      hours: rmHours,
      grossRevenue: rmGross,
      vendorNet: rmNet,
    };
  });

  const bookingRecap: BookingRecapItem[] = targetOrg.bookings.map((b) => ({
    id: b.id,
    title: b.title,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    durationHours: b.durationHours ?? 1,
    roomId: b.roomId,
    roomName: b.room.name,
    customerName: b.pjName || b.createdBy.name,
    customerEmail: b.createdBy.email,
    totalPrice: Number(b.totalPrice),
    platformFee: Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1),
    vendorNet: Number(b.vendorNet) || Math.round(Number(b.totalPrice) * 0.9),
    paymentStatus: b.paymentStatus ?? "PAID",
    status: b.status,
    cancelReason: b.cancelReason,
    invoiceNumber: b.invoiceNumber,
    facilityNames: b.facilities.map((f) => f.facility.name),
  }));

  const superAdminOptions: MitraWorkspaceOption[] = allWorkspaces.map((w) => ({
    id: w.id,
    name: w.name,
    shortName: w.shortName,
    slug: w.slug,
  }));

  const daysRemaining = computeDaysRemaining(targetOrg.subscriptionExpiresAt);
  const daysExpired = computeDaysExpired(targetOrg.subscriptionExpiresAt);

  return (
    <MitraPanelClient
      workspace={{
        id: targetOrg.id,
        name: targetOrg.name,
        shortName: targetOrg.shortName,
        slug: targetOrg.slug,
        description: targetOrg.description,
        city: targetOrg.city,
        address: targetOrg.address,
        imageUrl: targetOrg.imageUrl,
        logoUrl: targetOrg.logoUrl,
        rating: targetOrg.rating,
        profileInfo: normalizeMitraProfileInfo(targetOrg.profileInfo, {
          name: targetOrg.name,
          city: targetOrg.city,
          address: targetOrg.address,
          description: targetOrg.description,
          imageUrl: targetOrg.imageUrl,
          roomImages: targetOrg.rooms.map((r) => r.imageUrl),
        }),
        subscriptionPlan: targetOrg.subscriptionPlan || "1_MONTH",
        subscriptionFee: Number(targetOrg.subscriptionFee) || 250000,
        subscriptionStatus: targetOrg.subscriptionStatus || "ACTIVE",
        subscriptionExpiresAt: targetOrg.subscriptionExpiresAt?.toISOString() ?? null,
        renewalRequestedPlan: targetOrg.renewalRequestedPlan ?? null,
        renewalRequestedAt: targetOrg.renewalRequestedAt?.toISOString() ?? null,
        deletionStatus: targetOrg.deletionStatus || "NONE",
        daysRemaining,
        daysExpired,
      }}
      allWorkspacesForSuperAdmin={
        user.role === "SUPER_ADMIN" ? superAdminOptions : undefined
      }
      rooms={rooms}
      facilities={facilities}
      initialActiveRoomId={activeRoomId}
      initialSlots={timelineData.slots}
      initialStats={timelineData.stats}
      initialDateISO={initialDateISO}
      grossRevenue={grossRevenue}
      platformFeeCut={platformFeeCut}
      netRevenue={netRevenue}
      roomBreakdown={roomBreakdown}
      bookingRecap={bookingRecap}
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        mustChangePassword: user.mustChangePassword,
      }}
    />
  );
}
