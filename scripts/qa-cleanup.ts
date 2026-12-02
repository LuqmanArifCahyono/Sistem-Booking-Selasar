/**
 * Pembersihan data uji & duplikat hasil edit jadwal.
 *
 * Dry-run (default):  npx tsx scripts/qa-cleanup.ts
 * Terapkan:           npx tsx scripts/qa-cleanup.ts --apply
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";

const APPLY = process.argv.includes("--apply");
const QA_BOOKING_PREFIXES = ["QA TEST", "QA AUDIT"];

async function main() {
  const qaBookings = await prisma.booking.findMany({
    where: { OR: QA_BOOKING_PREFIXES.map((p) => ({ title: { startsWith: p } })) },
    select: { id: true, title: true, date: true, organization: { select: { slug: true } } },
  });

  const qaRooms = await prisma.room.findMany({
    where: { name: { startsWith: "QA Test" } },
    select: { id: true, name: true, isActive: true },
  });

  const qaUsers = await prisma.user.findMany({
    where: { email: { startsWith: "qa." } },
    select: { id: true, email: true },
  });

  const qaFacilities = await prisma.facility.findMany({
    where: { name: { startsWith: "QA Test" } },
    select: { id: true, name: true },
  });

  // Duplikat warisan: jadwal yang sudah di-soft-delete tapi tersisa banyak salinan.
  const legacyDuplicates = await prisma.booking.groupBy({
    by: ["date", "startTime", "endTime", "title", "organizationId"],
    where: { deletedAt: { not: null } },
    _count: { id: true },
    having: { id: { _count: { gt: 1 } } },
  });

  console.log(`Mode: ${APPLY ? "APPLY" : "DRY-RUN"}`);
  console.log(`Booking QA      : ${qaBookings.length}`);
  console.log(`Ruangan QA      : ${qaRooms.length}`);
  console.log(`Akun QA         : ${qaUsers.length}`);
  console.log(`Fasilitas QA    : ${qaFacilities.length}`);
  console.log(`Grup duplikat   : ${legacyDuplicates.length}`);

  let dupRows = 0;
  for (const g of legacyDuplicates) {
    const rows = await prisma.booking.findMany({
      where: {
        date: g.date,
        startTime: g.startTime,
        endTime: g.endTime,
        title: g.title,
        organizationId: g.organizationId,
        deletedAt: { not: null },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    dupRows += Math.max(0, rows.length - 1);
  }
  console.log(`Baris duplikat berlebih: ${dupRows}`);

  if (!APPLY) {
    console.log("\nTidak ada yang dihapus. Jalankan dengan --apply untuk menerapkan.");
    return;
  }

  const delBookings = await prisma.booking.deleteMany({ where: { OR: QA_BOOKING_PREFIXES.map((p) => ({ title: { startsWith: p } })) } });
  const delFacilities = await prisma.facility.deleteMany({ where: { name: { startsWith: "QA Test" } } });
  const delRooms = await prisma.room.deleteMany({ where: { name: { startsWith: "QA Test" } } });
  const delUsers = await prisma.user.deleteMany({ where: { email: { startsWith: "qa." } } });

  let removedDup = 0;
  for (const g of legacyDuplicates) {
    const rows = await prisma.booking.findMany({
      where: {
        date: g.date,
        startTime: g.startTime,
        endTime: g.endTime,
        title: g.title,
        organizationId: g.organizationId,
        deletedAt: { not: null },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    const extra = rows.slice(1).map((r) => r.id);
    if (extra.length) {
      const res = await prisma.booking.deleteMany({ where: { id: { in: extra } } });
      removedDup += res.count;
    }
  }

  console.log(`Dihapus: ${delBookings.count} booking QA, ${delFacilities.count} fasilitas, ${delRooms.count} ruangan, ${delUsers.count} akun, ${removedDup} duplikat.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
