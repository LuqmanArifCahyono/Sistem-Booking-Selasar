/**
 * Klien Prisma tunggal untuk seluruh aplikasi.
 *
 * Prisma 7 mewajibkan driver adapter. Adapter dipilih otomatis dari bentuk
 * DATABASE_URL, jadi pindah dari SQLite lokal ke MySQL/TiDB Cloud cukup
 * mengganti satu baris di .env - tidak ada kode yang berubah.
 */

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function buildMariaDbAdapter(url: string): PrismaMariaDb {
  const parsed = new URL(url);
  const sslParam = parsed.searchParams.get("ssl");
  const sslAccept = parsed.searchParams.get("sslaccept");
  const useSsl = sslParam === "true" || sslAccept === "strict" || parsed.hostname.includes("tidbcloud.com");

  return new PrismaMariaDb({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, "") || undefined,
    ssl: useSsl
      ? { rejectUnauthorized: sslAccept === "strict" }
      : undefined,
    // Konfigurasi pool tangguh untuk serverless DB (TiDB Cloud / cloud MySQL):
    // Bawaan mariadb connectTimeout hanya 1000ms yang sering timeout saat cold handshake TLS.
    connectTimeout: 20000,
    acquireTimeout: 30000,
    connectionLimit: 5,
  });
}

function buildClient(): PrismaClient {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error(
      "DATABASE_URL belum di-set. Salin .env.example menjadi .env lalu jalankan npm run db:migrate.",
    );
  }

  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }

  if (url.startsWith("mysql://") || url.startsWith("mariadb://")) {
    return new PrismaClient({ adapter: buildMariaDbAdapter(url) });
  }

  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const prisma = globalForPrisma.prisma ?? buildClient();

// Simpan instance Prisma di globalThis (termasuk warm container serverless) agar pool
// koneksi TiDB tidak terduplikasi dan memicu pool exhaustion.
globalForPrisma.prisma = prisma;
