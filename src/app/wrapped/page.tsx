import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import {
  CampusWrappedClient,
  type WrappedFacilityStat,
  type WrappedRoomStat,
  type WrappedWorkspaceStat,
} from "@/components/workspace/CampusWrappedClient";

export const metadata: Metadata = {
  title: "CampusSpace Wrapped 2026 — Statistik Venue & Ruangan Terpopuler",
  description:
    "Kilas balik data nyata venue, ruangan, dan fasilitas tambahan paling sering disewa di CampusSpace Surabaya.",
};

export const instant = false;

export default async function WrappedPage() {
  await connection();
  const user = await getSessionUser();

  const [workspacesRaw, bookingsRaw, bookingFacilitiesRaw] = await Promise.all([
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
            capacity: true,
            pricePerHour: true,
          },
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
      select: {
        id: true,
        organizationId: true,
        roomId: true,
        durationHours: true,
        totalPrice: true,
      },
    }),
    prisma.bookingFacility.findMany({
      where: {
        booking: {
          deletedAt: null,
          status: { not: "DIBATALKAN" },
          organization: { isActive: true, rooms: { some: { isActive: true } } },
        },
      },
      include: {
        facility: {
          select: {
            id: true,
            name: true,
            price: true,
            organization: { select: { shortName: true } },
          },
        },
      },
    }),
  ]);

  // Agregasi per workspace
  const wsMap = new Map<string, { sessions: number; hours: number; revenue: number }>();
  const roomMap = new Map<string, { sessions: number; hours: number }>();

  for (const b of bookingsRaw) {
    const hours = b.durationHours ?? 1;
    const price = Number(b.totalPrice);

    const w = wsMap.get(b.organizationId) ?? { sessions: 0, hours: 0, revenue: 0 };
    w.sessions += 1;
    w.hours += hours;
    w.revenue += price;
    wsMap.set(b.organizationId, w);

    const r = roomMap.get(b.roomId) ?? { sessions: 0, hours: 0 };
    r.sessions += 1;
    r.hours += hours;
    roomMap.set(b.roomId, r);
  }

  const workspaces: WrappedWorkspaceStat[] = workspacesRaw
    .map((ws) => {
      const st = wsMap.get(ws.id) ?? { sessions: 0, hours: 0, revenue: 0 };
      return {
        id: ws.id,
        name: ws.name,
        shortName: ws.shortName,
        slug: ws.slug,
        city: ws.city,
        faculty: ws.faculty,
        sessions: st.sessions,
        hours: st.hours,
        revenue: st.revenue,
        rating: ws.rating,
      };
    })
    .sort((a, b) => b.hours - a.hours || b.sessions - a.sessions || b.rating - a.rating);

  const rooms: WrappedRoomStat[] = workspacesRaw
    .flatMap((ws) =>
      ws.rooms.map((room) => {
        const st = roomMap.get(room.id) ?? { sessions: 0, hours: 0 };
        return {
          id: room.id,
          name: room.name,
          workspaceName: ws.shortName,
          workspaceSlug: ws.slug,
          capacity: room.capacity,
          pricePerHour: Number(room.pricePerHour),
          sessions: st.sessions,
          hours: st.hours,
        };
      }),
    )
    .sort((a, b) => b.hours - a.hours || b.sessions - a.sessions);

  const facCountMap = new Map<string, WrappedFacilityStat>();
  for (const bf of bookingFacilitiesRaw) {
    const key = bf.facility.id;
    const cur = facCountMap.get(key) ?? {
      name: bf.facility.name,
      workspaceName: bf.facility.organization?.shortName ?? "Mitra Workspace",
      count: 0,
      price: Number(bf.facility.price),
    };
    cur.count += bf.quantity;
    facCountMap.set(key, cur);
  }
  const facilities = [...facCountMap.values()].sort((a, b) => b.count - a.count);

  const totalSessions = bookingsRaw.length;
  const totalHours = bookingsRaw.reduce((sum, b) => sum + (b.durationHours ?? 1), 0);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/wrapped" user={user} />
      <CampusWrappedClient
        workspaces={workspaces}
        rooms={rooms}
        facilities={facilities}
        totalSessions={totalSessions}
        totalHours={totalHours}
      />
    </div>
  );
}
