import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { WorkspaceDetailClient } from "@/components/workspace/WorkspaceDetailClient";

export const instant = false;

interface WorkspacePageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspacePage(props: WorkspacePageProps) {
  await connection();
  const { slug } = await props.params;
  const user = await getSessionUser();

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
      },
      facilities: {
        where: { isAvailable: true },
        select: {
          id: true,
          name: true,
          category: true,
          price: true,
          icon: true,
        },
      },
    },
  });

  if (!ws) notFound();

  // Ambil booking untuk workspace ini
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

  return (
    <WorkspaceDetailClient
      workspace={formattedWorkspace}
      bookings={formattedBookings}
      currentUser={user ? { id: user.id, name: user.name, email: user.email } : null}
    />
  );
}
