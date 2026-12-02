/**
 * QA audit sementara — hanya baca. Menghitung konsistensi data untuk laporan QA.
 * Jalankan: npx tsx scripts/qa-audit.ts
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const orgs = await prisma.organization.findMany({
    select: {
      id: true, name: true, slug: true, isActive: true, approvalStatus: true,
      subscriptionStatus: true, deletionStatus: true,
      _count: { select: { rooms: true, bookings: true, users: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  console.log("=== ORGANIZATIONS ===");
  for (const o of orgs) {
    console.log(
      `${o.slug.padEnd(18)} active=${String(o.isActive).padEnd(5)} approval=${String(o.approvalStatus).padEnd(9)} ` +
      `sub=${String(o.subscriptionStatus).padEnd(14)} del=${String(o.deletionStatus).padEnd(6)} rooms=${o._count.rooms} users=${o._count.users} bookings=${o._count.bookings}  ${o.name}`
    );
  }

  const allBookings = await prisma.booking.findMany({
    select: { id: true, date: true, startTime: true, endTime: true, title: true, status: true, paymentStatus: true, source: true, deletedAt: true, organization: { select: { slug: true } }, room: { select: { name: true } } },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
  console.log(`\n=== BOOKINGS total=${allBookings.length} ===`);
  for (const b of allBookings) {
    console.log(`${b.date} ${b.startTime}-${b.endTime} ${b.organization.slug.padEnd(16)} ${b.status.padEnd(12)} ${b.paymentStatus.padEnd(8)} del=${b.deletedAt ? "Y" : "N"} | ${b.room.name} | ${b.title}`);
  }

  const users = await prisma.user.findMany({ select: { email: true, role: true, isActive: true, mustChangePassword: true, organization: { select: { slug: true } } } });
  console.log(`\n=== USERS total=${users.length} ===`);
  for (const u of users) console.log(`${u.email.padEnd(38)} ${u.role.padEnd(12)} active=${u.isActive} mustChange=${u.mustChangePassword} org=${u.organization?.slug ?? "-"}`);

  const locks = await prisma.slotLock.findMany({ select: { date: true, startTime: true, endTime: true, reason: true, lockedBy: { select: { email: true } } } });
  console.log(`\n=== SLOT LOCKS total=${locks.length} ===`);
  for (const l of locks) console.log(`${l.date} ${l.startTime}-${l.endTime} ${l.reason ?? "-"} by ${l.lockedBy.email}`);

  const notifs = await prisma.notification.count();
  const audits = await prisma.auditLog.count();
  console.log(`\nnotifications=${notifs} auditLogs=${audits}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
