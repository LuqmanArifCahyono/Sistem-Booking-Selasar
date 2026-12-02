
import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const actor = await prisma.user.findUnique({ where: { email: "superadmin@campusspace.id" }, select: { id: true } });

  // 1) Nonaktifkan super admin legacy
  const legacy = await prisma.user.findUnique({ where: { email: "superadmin@selasarspace.id" }, select: { id: true, isActive: true } });
  if (legacy?.isActive) {
    await prisma.user.update({ where: { id: legacy.id }, data: { isActive: false } });
    if (actor) {
      await prisma.auditLog.create({
        data: {
          action: "USER_DEACTIVATE",
          entity: "User",
          entityId: legacy.id,
          actorId: actor.id,
          before: JSON.stringify({ email: "superadmin@selasarspace.id", isActive: true }),
          after: JSON.stringify({ email: "superadmin@selasarspace.id", isActive: false, reason: "Akun super admin legacy (pra-rebranding) dinonaktifkan" }),
        },
      });
    }
    console.log("super admin legacy dinonaktifkan");
  } else {
    console.log("super admin legacy sudah nonaktif / tidak ada");
  }

  // 2) Migrasi jabatan lama -> jabatan mitra
  const map: Record<string, string> = { KETUA: "MANAGER", SEKRETARIS: "OPERASIONAL", BENDAHARA: "FINANCE" };
  for (const [from, to] of Object.entries(map)) {
    const res = await prisma.user.updateMany({ where: { position: from }, data: { position: to } });
    if (res.count) console.log(`position ${from} -> ${to}: ${res.count} akun`);
  }

  const positions = await prisma.user.groupBy({ by: ["position"], _count: { id: true } });
  console.log("SEBARAN POSITION:", JSON.stringify(positions));
  const supers = await prisma.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { email: true, isActive: true } });
  console.log("SUPER ADMIN:", JSON.stringify(supers));
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
