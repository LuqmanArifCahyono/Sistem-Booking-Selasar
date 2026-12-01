import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { WorkspaceDetailClient } from "@/components/workspace/WorkspaceDetailClient";
import { PublicNavbar } from "@/components/layout/PublicNavbar";

export const instant = false;

interface WorkspacePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    room?: string;
    date?: string;
    start?: string;
    tab?: string;
  }>;
}

export default async function WorkspacePage(props: WorkspacePageProps) {
  await connection();
  const [{ slug }, query, user] = await Promise.all([
    props.params,
    props.searchParams,
    getSessionUser(),
  ]);

  const ws = await prisma.organization.findUnique({
    where: { slug },
    include: {
      rooms: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          capacity: true,
          type: true,
          pricePerHour: true,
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
        },
      },
    },
  });

  if (!ws || !ws.isActive || ws.rooms.length === 0) notFound();

  const bookings = await prisma.booking.findMany({
    where: {
      organizationId: ws.id,
      deletedAt: null,
      status: { not: "DIBATALKAN" },
    },
    include: {
      room: { select: { name: true } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  const formattedWorkspace = {
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    shortName: ws.shortName,
    faculty: ws.faculty,
    description: ws.description,
    address: ws.address,
    city: ws.city,
    rating: ws.rating,
    imageUrl: ws.imageUrl,
    colorHex: ws.colorHex,
    rooms: ws.rooms.map((r) => ({
      ...r,
      pricePerHour: Number(r.pricePerHour),
    })),
    facilities: ws.facilities.map((f) => ({
      ...f,
      price: Number(f.price),
    })),
  };

  const formattedBookings = bookings.map((b) => ({
    id: b.id,
    title: b.title,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    status: b.status,
    roomName: b.room.name,
    roomId: b.roomId,
    durationHours: b.durationHours,
    totalPrice: Number(b.totalPrice),
  }));

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/workspace" user={user} />
      <WorkspaceDetailClient
        workspace={formattedWorkspace}
        bookings={formattedBookings}
        todayIso={todayIso}
        initialTab={
          query.tab === "menu"
            ? "menu"
            : query.tab === "calendar"
              ? "calendar"
              : query.tab === "facilities"
                ? "facilities"
                : "rooms"
        }
        initialRoomId={query.room}
        initialDate={query.date}
        initialStartTime={query.start}
        currentUser={
          user
            ? { id: user.id, name: user.name, email: user.email, phone: user.phone ?? "" }
            : null
        }
      />
    </div>
  );
}
