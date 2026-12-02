import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { AuthTriggerButton } from "@/components/auth/AuthTriggerButton";
import {
  HomeCatalogClient,
  type HomeWorkspaceCardData,
} from "@/components/workspace/HomeCatalogClient";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";

export const instant = false;

export default async function HomePage() {
  await connection();
  await syncWorkspaceSubscriptions();
  const user = await getSessionUser();

  const [rawWorkspaces, activeBookings] = await Promise.all([
    prisma.organization.findMany({
      where: PUBLIC_ACTIVE_ORG_WHERE,
      include: {
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            pricePerHour: true,
            type: true,
            capacity: true,
          },
        },
        facilities: {
          where: { isAvailable: true },
          select: { id: true, name: true, price: true },
        },
        _count: {
          select: {
            bookings: {
              where: { deletedAt: null },
            },
          },
        },
      },
      orderBy: [{ rating: "desc" }, { name: "asc" }],
    }),
    prisma.booking.findMany({
      where: {
        deletedAt: null,
        organization: PUBLIC_ACTIVE_ORG_WHERE,
      },
      select: {
        id: true,
        organizationId: true,
        durationHours: true,
      },
    }),
  ]);

  // Hitung metrik nyata per workspace dari database untuk VeteranSpace Wrapped
  const statsByOrg = new Map<string, { sessions: number; hours: number }>();
  for (const b of activeBookings) {
    const cur = statsByOrg.get(b.organizationId) ?? { sessions: 0, hours: 0 };
    cur.sessions += 1;
    cur.hours += b.durationHours ?? 1;
    statsByOrg.set(b.organizationId, cur);
  }

  // Urutkan agar workspace dengan sesi terbanyak (NugasSpace) menempati posisi #1
  const workspaces = [...rawWorkspaces].sort((a, b) => {
    const aSessions = statsByOrg.get(a.id)?.sessions ?? a._count.bookings;
    const bSessions = statsByOrg.get(b.id)?.sessions ?? b._count.bookings;
    if (bSessions !== aSessions) return bSessions - aSessions;
    return b.rating - a.rating;
  });

  const totalBookings = activeBookings.length;
  const topThree = workspaces.slice(0, 3);
  const maxSessions = Math.max(
    1,
    ...topThree.map((ws) => statsByOrg.get(ws.id)?.sessions ?? 0),
  );
  const mostPopular = workspaces[0] ?? null;

  const catalogData: HomeWorkspaceCardData[] = workspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    shortName: ws.shortName,
    slug: ws.slug,
    faculty: ws.faculty,
    description: ws.description,
    address: ws.address,
    city: ws.city,
    rating: ws.rating,
    imageUrl: ws.imageUrl,
    sessions: statsByOrg.get(ws.id)?.sessions ?? ws._count.bookings,
    rooms: ws.rooms.map((r) => ({
      id: r.id,
      name: r.name,
      pricePerHour: Number(r.pricePerHour),
      type: r.type,
      capacity: r.capacity,
    })),
    facilities: ws.facilities.map((f) => ({
      id: f.id,
      name: f.name,
      price: Number(f.price),
    })),
  }));

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/" user={user} />

      <main className="flex-1">
        {/* Hero Editorial Split */}
        <section className="border-b border-line bg-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Kiri: Proposisi Nilai */}
              <div className="lg:col-span-7 space-y-6">
                <h1 className="text-3xl sm:text-5xl font-bold text-foreground tracking-tight leading-[1.1] text-balance">
                  Sewa workspace dan studio Surabaya tanpa chat admin manual
                </h1>

                <p className="text-base text-muted max-w-[58ch] leading-relaxed">
                  Cari tempat kerja terdekat, bandingkan jadwal kosong, pesan paket menu rombongan, dan kunci ruangan secara real-time di VeteranSpace.
                </p>
              </div>

              {/* Kanan: VeteranSpace Wrapped 2026 */}
              <div
                id="wrapped"
                className="lg:col-span-5 rounded-panel border border-line bg-background p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      VeteranSpace Wrapped 2026
                    </span>
                    <h2 className="text-xl font-bold text-foreground tracking-tight mt-1">
                      {mostPopular?.shortName ?? "NugasSpace"} paling sering disewa
                    </h2>
                  </div>
                  <div className="px-2.5 py-1 rounded-control bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold tabular-nums shrink-0">
                    Rank #1
                  </div>
                </div>

                {/* Leaderboard 3 Teratas */}
                <div className="space-y-3.5">
                  {topThree.map((ws, idx) => {
                    const stats = statsByOrg.get(ws.id) ?? { sessions: 0, hours: 0 };
                    const barPercent = Math.round((stats.sessions / maxSessions) * 100);
                    return (
                      <div key={ws.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <Link
                            href={`/workspace/${ws.slug}`}
                            className="font-semibold text-foreground hover:text-amber-700 dark:hover:text-amber-400 transition-colors truncate"
                          >
                            {idx + 1}. {ws.name}
                          </Link>
                          <span className="text-muted font-mono tabular-nums shrink-0 ml-2">
                            {stats.sessions} sesi
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              idx === 0 ? "bg-amber-500" : "bg-foreground/30"
                            }`}
                            style={{ width: `${Math.max(8, barPercent)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Angka Ringkasan Nyata */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-line text-center">
                  <div className="p-2.5 rounded-control bg-surface border border-line">
                    <div className="text-lg font-bold font-mono tabular-nums text-foreground">
                      {workspaces.length}
                    </div>
                    <div className="text-xs text-muted">Mitra Aktif</div>
                  </div>
                  <div className="p-2.5 rounded-control bg-surface border border-line">
                    <div className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {totalBookings}
                    </div>
                    <div className="text-xs text-muted">Sesi Sewa</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Katalog & Pencarian Mitra Workspace */}
        <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                Mitra Workspace VeteranSpace Surabaya
              </h2>
              <p className="text-sm text-muted mt-1.5 max-w-[62ch]">
                Gunakan kolom pencarian di bawah untuk menemukan tempat, ruangan, harga, atau menu makanan &amp; minuman favorit Anda.
              </p>
            </div>

            <Link
              href="/kalender"
              className="inline-flex min-h-10 items-center text-sm font-semibold text-amber-700 dark:text-amber-400 hover:underline shrink-0"
            >
              Bandingkan jadwal semua ruangan
            </Link>
          </div>

          <HomeCatalogClient workspaces={catalogData} />
        </section>
      </main>

      {/* Footer Minimalis & Terarah */}
      <footer className="border-t border-line bg-surface py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <span className="font-semibold text-foreground">VeteranSpace</span> • Marketplace Ruang Kerja &amp; Venue Surabaya
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/kalender" className="hover:text-foreground transition-colors">
              Kalender Ketersediaan
            </Link>
            <Link href="/mitra/daftar" className="hover:text-foreground transition-colors font-semibold text-amber-700 dark:text-amber-400">
              Gabung Jadi Mitra
            </Link>
            <AuthTriggerButton
              tab="login"
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Masuk
            </AuthTriggerButton>
          </div>
        </div>
      </footer>
    </div>
  );
}
