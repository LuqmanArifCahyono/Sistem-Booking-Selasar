import { notFound } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { syncWorkspaceSubscriptions } from "@/lib/subscription";
import { normalizeMitraProfileInfo } from "@/lib/mitra-profile";
import { WorkspaceDetailClient } from "@/components/workspace/WorkspaceDetailClient";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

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
  await syncWorkspaceSubscriptions();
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
          reviews: {
            select: {
              id: true,
              rating: true,
              reasonTag: true,
              sentiment: true,
              comment: true,
              createdAt: true,
              user: { select: { name: true, imageUrl: true } },
            },
            orderBy: { createdAt: "desc" },
          },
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
      },
    },
  });

  if (!ws || !ws.isActive || ws.approvalStatus !== "APPROVED" || ws.rooms.length === 0) {
    notFound();
  }

  if (!["ACTIVE", "EXPIRING_SOON"].includes(ws.subscriptionStatus)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <PublicNavbar activePath="/workspace" user={user} />
        <main className="flex-1 max-w-2xl mx-auto px-4 py-16 flex items-center justify-center">
          <div className="w-full p-8 rounded-panel border border-line bg-surface text-center space-y-4">
            <span className="inline-block px-3 py-1 rounded-control text-xs font-semibold bg-status-cancelled/10 text-status-cancelled border border-status-cancelled/25">
              Mitra Sedang Ditangguhkan
            </span>
            <h1 className="text-2xl font-bold text-foreground">{ws.name}</h1>
            <p className="text-sm text-muted leading-relaxed">
              Halaman penyewaan workspace ini sedang ditangguhkan sementara karena masa langganan kemitraan telah berakhir. Pengelola dapat mengaktifkan kembali melalui Panel Mitra.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link
                href="/"
                className="px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                Kembali ke Katalog Workspace
              </Link>
              <Link
                href="/kalender"
                className="px-4 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-foreground text-xs font-semibold transition-colors"
              >
                Lihat Workspace Lain
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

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
    logoUrl: ws.logoUrl,
    colorHex: ws.colorHex,
    profileInfo: normalizeMitraProfileInfo(ws.profileInfo, {
      name: ws.name,
      city: ws.city,
      address: ws.address,
      description: ws.description,
      imageUrl: ws.imageUrl,
      roomImages: ws.rooms.map((r) => r.imageUrl),
    }),
    rooms: ws.rooms.map((r) => {
      const reviewCount = r.reviews.length;
      const avgRating =
        reviewCount > 0
          ? Math.round((r.reviews.reduce((s, rv) => s + rv.rating, 0) / reviewCount) * 10) / 10
          : 0;
      return {
        id: r.id,
        name: r.name,
        slug: r.slug,
        description: r.description,
        capacity: r.capacity,
        type: r.type,
        pricePerHour: Number(r.pricePerHour),
        imageUrl: r.imageUrl,
        openTime: r.openTime,
        closeTime: r.closeTime,
        reviewCount,
        avgRating,
        reviews: r.reviews.map((rv) => ({
          id: rv.id,
          roomId: r.id,
          rating: rv.rating,
          reasonTag: rv.reasonTag,
          sentiment: rv.sentiment,
          comment: rv.comment,
          createdAt: rv.createdAt.toISOString(),
          userName: rv.user.name,
          userImageUrl: rv.user.imageUrl,
        })),
      };
    }),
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
                : query.tab === "about"
                  ? "about"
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
      <PublicFooter />
    </div>
  );
}
