import "dotenv/config";
import { prisma } from "../src/lib/db";
import { writeFileSync, mkdirSync } from "node:fs";

const MODELS = ["user","organization","room","facility","bookingFacility","booking","slotLock","auditLog","notification"] as const;

async function main() {
  const data: Record<string, unknown[]> = {};
  for (const m of MODELS) {
    // @ts-expect-error dynamic delegate
    data[m] = await prisma[m].findMany();
  }
  mkdirSync("database_backup", { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const path = `database_backup/qa-backup-${stamp}.json`;
  writeFileSync(path, JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? String(v) : v), 2));
  console.log("SAVED", path);
  console.log("COUNTS", JSON.stringify(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]))));
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
