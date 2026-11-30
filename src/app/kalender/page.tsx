import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import {
  CampusCalendarClient,
  type CalendarBooking,
  type CalendarWorkspace,
} from "@/components/workspace/CampusCalendarClient";

export const metadata: Metadata = {
  title: "Kalender Ketersediaan — CampusSpace",
  description:
    "Jadwal real-time ruangan kerja, meeting room, dan studio kreatif pada lima mitra workspace Surabaya.",
};

export const instant = false;

function localTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default async function KalenderPage() {
  await connection();
  const user = await getSessionUser();

  const [workspaceRows, bookingRows] = await Promise.all([
    prisma.organization.findMany({
      where: {
        isActive: true,
        rooms: { some: { isActive: true } },
      },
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
            openTime: true,
            closeTime: true,
          },
          orderBy: { pricePerHour: "asc" },
        },
      },
      orderBy: [{ rating: "desc" }, { name: "asc" }],
      take: 5,
    }),
    prisma.booking.findMany({
      where: {
        deletedAt: null,
        status: { not: "DIBATALKAN" },
        organization: {
          isActive: true,
          rooms: { some: { isActive: true } },
        },
      },
      include: {
        organization: { select: { name: true, slug: true } },
        room: { select: { name: true } },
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
    colorHex: ws.colorHex,
    rooms: ws.rooms.map((r) => ({
      ...r,
      pricePerHour: Number(r.pricePerHour),
    })),
  }));

  const bookings: CalendarBooking[] = bookingRows.map((b) => ({
    id: b.id,
    title: b.title,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    durationHours: b.durationHours,
    status: b.status,
    purpose: b.purpose,
    pjName: b.pjName,
    organizationId: b.organizationId,
    organizationName: b.organization.name,
    organizationSlug: b.organization.slug,
    roomId: b.roomId,
    roomName: b.room.name,
  }));

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/kalender" user={user} />
      <CampusCalendarClient
        todayIso={localTodayIso()}
        workspaces={workspaces}
        bookings={bookings}
      />
    </div>
  );
}
