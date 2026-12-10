import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getCurrentMonthPrefix, getMonthlyTopSpenders } from "@/lib/top-spenders";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import {
  UserProfileView,
  type UserBookingCardItem,
  type UserNotificationItem,
} from "@/components/user/UserProfileView";

export const metadata: Metadata = {
  title: "Profil & Total Sewa Saya — VeteranSpace",
  description:
    "Ubah profil penyewa, cek notifikasi pembatalan, panel total sewa, dan e-tiket pemesanan ruangan.",
};

export const instant = false;

export default async function ProfilePage() {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/?auth=login");

  const currentMonth = getCurrentMonthPrefix();
  const [rawBookings, rawNotifications, topSpenders] = await Promise.all([
    prisma.booking.findMany({
      where: {
        createdById: user.id,
        deletedAt: null,
        organization: { isActive: true },
      },
      include: {
        organization: {
          select: {
            name: true,
            slug: true,
            address: true,
            city: true,
            imageUrl: true,
          },
        },
        room: { select: { id: true, name: true } },
        facilities: {
          include: {
            facility: { select: { name: true } },
          },
        },
      },
      orderBy: [{ date: "desc" }, { startTime: "desc" }],
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    getMonthlyTopSpenders(currentMonth, 5),
  ]);

  const bookings: UserBookingCardItem[] = rawBookings.map((b) => ({
    id: b.id,
    title: b.title,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    durationHours: Math.round((b.durationHours ?? 1) * 100) / 100,
    status: b.status,
    cancelReason: b.cancelReason,
    paymentMethod: b.paymentMethod ?? "QRIS_SIMULASI",
    invoiceNumber: b.invoiceNumber ?? "INV-CAMPUS",
    basePrice: Number(b.basePrice),
    addonPrice: Number(b.addonPrice),
    totalPrice: Number(b.totalPrice),
    workspaceName: b.organization.name,
    workspaceSlug: b.organization.slug,
    workspaceAddress: b.organization.address ?? "Surabaya",
    workspaceCity: b.organization.city,
    workspaceImageUrl: b.organization.imageUrl,
    roomName: b.room.name,
    roomId: b.room.id,
    facilities: b.facilities.map((f) => ({
      name: f.facility.name,
      price: Number(f.price),
      quantity: f.quantity ?? 1,
    })),
  }));

  const notifications: UserNotificationItem[] = rawNotifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    bookingId: n.bookingId,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/profile" user={user} />
      <UserProfileView
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone ?? "",
          imageUrl: user.imageUrl ?? null,
          role: user.role,
        }}
        bookings={bookings}
        initialNotifications={notifications}
        topSpenders={topSpenders}
        currentMonth={currentMonth}
      />
      <PublicFooter />
    </div>
  );
}
