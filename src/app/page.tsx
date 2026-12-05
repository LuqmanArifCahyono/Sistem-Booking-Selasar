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
        {/* Hero pencarian workspace */}
        <section className="bg-background">
          <div className="mx-auto max-w-[1180px] px-4 pb-14 pt-16 sm:px-8 sm:pb-20 sm:pt-24">
            <div className="mx-auto max-w-4xl space-y-6 text-center">
              {/* Kiri: Proposisi Nilai */}
              <div className="space-y-6">
                <h1 className="text-4xl font-semibold tracking-[-0.055em] leading-[1.04] text-foreground text-balance sm:text-6xl lg:text-[76px]">
                  Tempat kerja yang pas.
              <br className="hidden sm:block" /> Waktu Anda tetap milik Anda.
                </h1>

                <p className="mx-auto max-w-[58ch] text-base leading-relaxed text-muted sm:text-lg">
                  Pilih workspace di Surabaya, lihat ketersediaan ruang, lalu pesan sesuai jadwal Anda.
                </p>
              </div>

              <div className="mx-auto grid w-full max-w-4xl gap-3 rounded-[22px] border border-line bg-surface p-3 text-left shadow-[0_10px_30px_rgba(13,13,13,0.045)] sm:grid-cols-[1.35fr_1fr_0.8fr_auto] sm:items-end sm:gap-2 sm:p-3">
                <label className="flex min-h-14 flex-col justify-center px-3">
                  <span className="text-xs font-semibold text-foreground">Area</span>
                  <input
                    name="area"
                    type="search"
                    placeholder="Surabaya"
                    className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/80 placeholder:text-muted focus:outline-none focus:ring-0"
                  />
                </label>
                <label className="flex min-h-14 flex-col justify-center border-t border-line px-3 sm:border-l sm:border-t-0">
                  <span className="text-xs font-semibold text-foreground">Tanggal</span>
                  <input
                    name="tanggal"
                    type="date"
                    className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/80 focus:outline-none focus:ring-0"
                  />
                </label>
                <label className="flex min-h-14 flex-col justify-center border-t border-line px-3 sm:border-l sm:border-t-0">
                  <span className="text-xs font-semibold text-foreground">Kapasitas</span>
                  <select name="kapasitas" defaultValue="" className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/80 focus:outline-none focus:ring-0">
                    <option value="">Berapa orang</option>
                    <option value="1">1–4 orang</option>
                    <option value="5">5–10 orang</option>
                    <option value="11">11+ orang</option>
                  </select>
                </label>
                <a
                  href="#katalog"
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Cari ruang
                </a>
              </div>

              {/* Statistik pemakaian workspace */}
              <div className="mx-auto mt-3 grid w-full max-w-3xl grid-cols-2 gap-4 rounded-[18px] border border-line bg-surface p-5 text-center sm:grid-cols-4 sm:gap-6 sm:p-6">
                <div>
                  <div className="text-2xl font-semibold tracking-tight text-foreground">{workspaces.length}</div>
                  <div className="mt-1 text-xs text-muted">Mitra aktif</div>
                </div>
                <div>
                  <div className="text-2xl font-semibold tracking-tight text-accent">{totalBookings}</div>
                  <div className="mt-1 text-xs text-muted">Sesi pemesanan</div>
                </div>
                <div className="col-span-2 flex flex-col items-center justify-center border-t border-line pt-4 sm:col-span-2 sm:border-l sm:border-t-0 sm:pt-0 sm:pl-5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Paling sering dipilih</span>
                  <Link href={mostPopular ? `/workspace/${mostPopular.slug}` : "#katalog"} className="mt-1 text-base font-semibold text-foreground hover:text-accent">
                    {mostPopular?.shortName ?? "Jelajahi workspace"}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Katalog workspace */}
        <section id="katalog" className="mx-auto max-w-[1340px] px-4 py-12 sm:px-8 sm:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Jelajahi workspace
              </h2>
              <p className="text-sm text-muted mt-1.5 max-w-[62ch]">
                Temukan ruang berdasarkan lokasi, tanggal, kapasitas, atau fasilitas yang Anda butuhkan.
              </p>
            </div>

            <Link
              href="/kalender"
              className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline shrink-0"
            >
              Lihat kalender ketersediaan
            </Link>
          </div>

          <HomeCatalogClient workspaces={catalogData} />
        </section>
      </main>

      {/* Footer Minimalis & Terarah */}
      <footer className="border-t border-line bg-background py-8 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <span className="font-semibold text-foreground">VeteranSpace</span> • Booking workspace &amp; venue di Surabaya
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/kalender" className="hover:text-foreground transition-colors">
              Kalender Ketersediaan
            </Link>
            <Link href="/mitra/daftar" className="hover:text-accent transition-colors font-semibold text-accent">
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
