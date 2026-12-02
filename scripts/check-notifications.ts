
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const notifications = await prisma.notification.findMany({
    where: { type: "BOOKING_CANCELLED" },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  console.log("Total notifikasi pembatalan:", notifications.length);
  for (const n of notifications) {
    console.log(`- ${n.createdAt}: ${n.title} (user: ${n.userId})`);
  }
  await prisma.$disconnect();
}

main();
