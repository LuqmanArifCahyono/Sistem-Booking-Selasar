import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getCurrentMonthPrefix, getMonthlyTopSpenders } from "@/lib/top-spenders";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AmbientBackground } from "@/components/ui/AmbientBackground";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";
import {
  CampusWrappedClient,
  type WrappedFacilityStat,
  type WrappedRoomStat,
  type WrappedWorkspaceStat,
} from "@/components/workspace/CampusWrappedClient";

export const metadata: Metadata = {
  title: "VeteranSpace Wrapped 2026 — Statistik Venue & Ruangan Terpopuler",
  description:
    "Kilas balik data nyata venue, ruangan, dan fasilitas tambahan paling sering disewa di VeteranSpace Surabaya.",
};

export const instant = false;

export default async function WrappedPage() {
  await connection();
  await syncWorkspaceSubscriptions();
  const user = await getSessionUser();

  const currentMonth = getCurrentMonthPrefix();
  const [workspacesRaw, bookingsRaw, bookingFacilitiesRaw, topSpenders] = await Promise.all([
    prisma.organization.findMany({
      where: PUBLIC_ACTIVE_ORG_WHERE,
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
    }),
    prisma.booking.findMany({
      where: {
        deletedAt: null,
        status: { not: "DIBATALKAN" },
        organization: PUBLIC_ACTIVE_ORG_WHERE,
      },
      select: {
        id: true,
        organizationId: true,
        roomId: true,
        totalPrice: true,
      },
    }),
    prisma.bookingFacility.findMany({
      where: {
        booking: {
          deletedAt: null,
          status: { not: "DIBATALKAN" },
          organization: PUBLIC_ACTIVE_ORG_WHERE,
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
    getMonthlyTopSpenders(currentMonth, 5),
  ]);

  const wsMap = new Map<string, { sessions: number; revenue: number }>();
  const roomMap = new Map<string, { sessions: number }>();

  for (const b of bookingsRaw) {
    const price = Number(b.totalPrice);

    const w = wsMap.get(b.organizationId) ?? { sessions: 0, revenue: 0 };
    w.sessions += 1;
    w.revenue += price;
    wsMap.set(b.organizationId, w);

    const r = roomMap.get(b.roomId) ?? { sessions: 0 };
    r.sessions += 1;
    roomMap.set(b.roomId, r);
  }

  const workspaces: WrappedWorkspaceStat[] = workspacesRaw
    .map((ws) => {
      const st = wsMap.get(ws.id) ?? { sessions: 0, revenue: 0 };
      return {
        id: ws.id,
        name: ws.name,
        shortName: ws.shortName,
        slug: ws.slug,
        city: ws.city,
        faculty: ws.faculty,
        sessions: st.sessions,
        revenue: st.revenue,
        rating: ws.rating,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || b.rating - a.rating);

  const rooms: WrappedRoomStat[] = workspacesRaw
    .flatMap((ws) =>
      ws.rooms.map((room) => {
        const st = roomMap.get(room.id) ?? { sessions: 0 };
        return {
          id: room.id,
          name: room.name,
          workspaceName: ws.shortName,
          workspaceSlug: ws.slug,
          capacity: room.capacity,
          pricePerHour: Number(room.pricePerHour),
          sessions: st.sessions,
        };
      }),
    )
    .sort((a, b) => b.sessions - a.sessions || a.pricePerHour - b.pricePerHour);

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

  // Total harus sama dengan jumlah sesi pada daftar mitra yang dirender,
  // supaya angka "Total N sesi" tidak bertentangan dengan rinciannya.
  const totalSessions = [...wsMap.values()].reduce((sum, w) => sum + w.sessions, 0);

  return (
    <div className="relative isolate min-h-screen bg-background text-foreground flex flex-col">
      <AmbientBackground />
      <PublicNavbar activePath="/wrapped" user={user} />
      <div className="relative z-10 flex-1 flex flex-col">
        <CampusWrappedClient
          workspaces={workspaces}
          rooms={rooms}
          facilities={facilities}
          totalSessions={totalSessions}
          topSpenders={topSpenders}
        />
      </div>
      <PublicFooter />
    </div>
  );
}
