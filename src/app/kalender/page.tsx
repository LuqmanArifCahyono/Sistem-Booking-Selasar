import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AmbientBackground } from "@/components/ui/AmbientBackground";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";
import {
  CampusCalendarClient,
  type CalendarBooking,
  type CalendarSlotLock,
  type CalendarWorkspace,
} from "@/components/workspace/CampusCalendarClient";

export const metadata: Metadata = {
  title: "Kalender Ketersediaan — VeteranSpace",
  description:
    "Jadwal real-time ruangan kerja, meeting room, dan studio kreatif pada mitra workspace VeteranSpace.",
};

export const instant = false;

function localTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface KalenderPageProps {
  searchParams?: Promise<{ booking?: string }>;
}

export default async function KalenderPage({ searchParams }: KalenderPageProps) {
  await connection();
  await syncWorkspaceSubscriptions();
  const [user, resolvedSearchParams] = await Promise.all([
    getSessionUser(),
    searchParams ?? Promise.resolve<{ booking?: string }>({}),
  ]);
  const rawBooking = resolvedSearchParams?.booking;
  const initialBookingFocus: "room" | "menu" | null =
    rawBooking === "menu" ? "menu" : rawBooking === "room" || rawBooking === "1" ? "room" : null;

  const [workspaceRows, bookingRows, slotLockRows] = await Promise.all([
    prisma.organization.findMany({
      where: PUBLIC_ACTIVE_ORG_WHERE,
      include: {
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            slug: true,
            capacity: true,
            pricePerHour: true,
            type: true,
            imageUrl: true,
            openTime: true,
            closeTime: true,
          },
          orderBy: { pricePerHour: "asc" },
        },
        facilities: {
          where: { isAvailable: true },
          select: {
            id: true,
            name: true,
            category: true,
            price: true,
            icon: true,
            description: true,
            servings: true,
            imageUrl: true,
          },
          orderBy: [{ category: "asc" }, { price: "asc" }],
        },
      },
      orderBy: [{ rating: "desc" }, { name: "asc" }],
    }),
    prisma.booking.findMany({
      where: {
        deletedAt: null,
        status: { not: "DIBATALKAN" },
        organization: PUBLIC_ACTIVE_ORG_WHERE,
      },
      include: {
        organization: { select: { name: true, shortName: true, slug: true } },
        room: { select: { name: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.slotLock.findMany({
      where: {
        OR: [
          { roomId: null },
          { room: { isActive: true, organization: PUBLIC_ACTIVE_ORG_WHERE } },
        ],
      },
      select: {
        id: true,
        date: true,
        startTime: true,
        endTime: true,
        reason: true,
        roomId: true,
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
  ]);

  const workspaces: CalendarWorkspace[] = workspaceRows.map((ws) => ({
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    shortName: ws.shortName,
    city: ws.city,
    faculty: ws.faculty,
    colorHex: ws.colorHex,
    imageUrl: ws.imageUrl,
    rooms: ws.rooms.map((r) => ({
      ...r,
      pricePerHour: Number(r.pricePerHour),
    })),
    facilities: ws.facilities.map((f) => ({
      id: f.id,
      name: f.name,
      category: f.category,
      price: Number(f.price),
      icon: f.icon,
      description: f.description,
      servings: f.servings,
      imageUrl: f.imageUrl,
    })),
  }));

  const bookings: CalendarBooking[] = bookingRows.map((b) => {
    // Identitas pemesan & nominal hanya untuk yang berhak: Super Admin,
    // pembuat booking itu sendiri, atau admin mitra pemilik workspace.
    // Kalender publik tetap dapat judul kegiatan (keterbacaan jadwal),
    // tanpa nama, nomor WhatsApp, keperluan internal, dan angka rupiah.
    const canSeeSensitive =
      !!user &&
      (user.role === "SUPER_ADMIN" ||
        b.createdById === user.id ||
        (user.role === "ADMIN" && user.organizationId === b.organizationId));

    return {
      id: b.id,
      title: b.title,
      date: b.date,
      startTime: b.startTime,
      endTime: b.endTime,
      durationHours: b.durationHours,
      status: b.status,
      purpose: canSeeSensitive ? b.purpose : null,
      pjName: canSeeSensitive ? b.pjName : undefined,
      totalPrice: canSeeSensitive ? Number(b.totalPrice) : undefined,
      organizationId: b.organizationId,
      organizationName: b.organization.name,
      organizationShortName: b.organization.shortName,
      organizationSlug: b.organization.slug,
      roomId: b.roomId,
      roomName: b.room.name,
    };
  });

  const slotLocks: CalendarSlotLock[] = slotLockRows.map((l) => ({
    id: l.id,
    date: l.date,
    startTime: l.startTime,
    endTime: l.endTime,
    reason: l.reason,
    roomId: l.roomId,
  }));

  return (
    <div className="relative isolate min-h-screen bg-background text-foreground flex flex-col">
      <AmbientBackground />
      <PublicNavbar activePath="/kalender" user={user} />
      <div className="relative z-10 flex-1 flex flex-col">
        <CampusCalendarClient
          todayIso={localTodayIso()}
          initialBookingFocus={initialBookingFocus}
          workspaces={workspaces}
          bookings={bookings}
          slotLocks={slotLocks}
          currentUser={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  phone: user.phone ?? "",
                }
              : null
          }
        />
      </div>
      <PublicFooter />
    </div>
  );
}
