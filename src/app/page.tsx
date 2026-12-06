import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { AuthTriggerButton } from "@/components/auth/AuthTriggerButton";
import { AmbientBackground } from "@/components/ui/AmbientBackground";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";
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
    <div className="relative isolate min-h-screen bg-background text-foreground flex flex-col overflow-x-clip">
      <AmbientBackground />
      <PublicNavbar activePath="/" user={user} />

      <main className="relative z-10 flex-1">
        {/* Hero pencarian workspace dengan Parallax Effect & Latar Putih Eye-Catching */}
        <section className="relative overflow-hidden">
          {/* Lapisan Parallax Dekoratif (Palet #6D9773, #0C3B2E, #FFBA00, #FFBA00 - Tanpa Stroke) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <ParallaxLayer speed={-0.22} maxOffset={120} className="absolute -left-24 -top-16">
              <div className="h-72 w-72 rounded-full bg-[#6D9773]/18 blur-3xl dark:bg-[#6D9773]/20 sm:h-96 sm:w-96" />
            </ParallaxLayer>
            <ParallaxLayer speed={0.18} maxOffset={110} className="absolute -right-20 top-8">
              <div className="h-64 w-64 rounded-full bg-[#FFBA00]/18 blur-3xl dark:bg-[#FFBA00]/15 sm:h-88 sm:w-88" />
            </ParallaxLayer>
            <ParallaxLayer speed={-0.14} maxOffset={90} className="absolute bottom-6 left-1/3">
              <div className="h-56 w-56 rounded-full bg-[#FFBA00]/16 blur-3xl dark:bg-[#FFBA00]/15 sm:h-72 sm:w-72" />
            </ParallaxLayer>
            <ParallaxLayer speed={0.26} maxOffset={130} className="hidden lg:block absolute right-14 bottom-10">
              <div className="h-16 w-16 rounded-2xl rotate-12 bg-[#FFBA00]/25 blur-[2px]" />
            </ParallaxLayer>
            <ParallaxLayer speed={-0.28} maxOffset={130} className="hidden lg:block absolute left-16 top-32">
              <div className="h-12 w-12 rounded-full bg-[#6D9773]/28 blur-[1px]" />
            </ParallaxLayer>
          </div>

          <div className="relative mx-auto w-full max-w-[1340px] px-4 pb-16 pt-16 sm:px-8 sm:pb-24 sm:pt-24">
            <div className="mx-auto max-w-4xl space-y-7 text-center">
              {/* Proposisi Nilai dengan Parallax Halus */}
              <ParallaxLayer speed={-0.06} maxOffset={50}>
                <div className="space-y-6">
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#6D9773]/14 px-4 py-1.5 text-xs font-semibold text-[#0C3B2E] dark:bg-[#144B3B] dark:text-[#FFBA00]">
                    <span className="h-2 w-2 rounded-full bg-[#FFBA00]" />
                    <span>Ruang Kerja &amp; Venue Pilihan</span>
                  </div>

                  <h1 className="text-4xl font-semibold tracking-[-0.055em] leading-[1.04] text-foreground text-balance sm:text-6xl lg:text-[76px]">
                    Tempat kerja yang{" "}
                    <span className="text-[#6D9773] dark:text-[#FFBA00]">pas</span>.
                    <br className="hidden sm:block" /> Waktu Anda tetap{" "}
                    <span className="underline decoration-[#FFBA00] decoration-4 underline-offset-8">
                      milik Anda
                    </span>
                    .
                  </h1>

                  <p className="mx-auto max-w-[58ch] text-base leading-relaxed text-muted sm:text-lg">
                    Pilih workspace favorit Anda, lihat ketersediaan ruang secara real-time, lalu pesan sesuai jadwal.
                  </p>
                </div>
              </ParallaxLayer>

              {/* Bar Pencarian tanpa stroke tipis */}
              <ParallaxLayer speed={0.03} maxOffset={35}>
                <div className="mx-auto grid w-full max-w-4xl gap-3 rounded-[24px] bg-surface p-3 text-left shadow-[0_14px_42px_rgba(12,59,46,0.08)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] sm:grid-cols-[1.35fr_1fr_0.8fr_auto] sm:items-end sm:gap-2 sm:p-3">
                  <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70">
                    <span className="text-xs font-semibold text-foreground">Area</span>
                    <input
                      name="area"
                      type="search"
                      placeholder="Cari kawasan atau lokasi"
                      className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 placeholder:text-muted focus:outline-none focus:ring-0"
                    />
                  </label>
                  <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70 sm:border-l sm:border-line">
                    <span className="text-xs font-semibold text-foreground">Tanggal</span>
                    <input
                      name="tanggal"
                      type="date"
                      className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 focus:outline-none focus:ring-0"
                    />
                  </label>
                  <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70 sm:border-l sm:border-line">
                    <span className="text-xs font-semibold text-foreground">Kapasitas</span>
                    <select name="kapasitas" defaultValue="" className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 focus:outline-none focus:ring-0">
                      <option value="">Berapa orang</option>
                      <option value="1">1–4 orang</option>
                      <option value="5">5–10 orang</option>
                      <option value="11">11+ orang</option>
                    </select>
                  </label>
                  <a
                    href="#katalog"
                    className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 text-sm font-semibold text-accent-foreground shadow-[0_8px_20px_rgba(12,59,46,0.2)] transition-all hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:shadow-[0_8px_20px_rgba(255,186,0,0.22)]"
                  >
                    Cari ruang
                  </a>
                </div>
              </ParallaxLayer>

              {/* Statistik pemakaian workspace tanpa stroke luar */}
              <ParallaxLayer speed={0.05} maxOffset={40}>
                <div className="mx-auto mt-3 grid w-full max-w-3xl grid-cols-2 gap-4 rounded-[22px] bg-surface p-5 text-center shadow-[0_10px_32px_rgba(12,59,46,0.06)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.4)] sm:grid-cols-4 sm:gap-6 sm:p-6">
                  <div>
                    <div className="text-2xl font-semibold tracking-tight text-[#0C3B2E] dark:text-[#F8FAF9]">
                      {workspaces.length}
                    </div>
                    <div className="mt-1 text-xs text-muted">Mitra aktif</div>
                  </div>
                  <div>
                    <div className="text-2xl font-semibold tracking-tight text-[#FFBA00] dark:text-[#FFBA00]">
                      {totalBookings}
                    </div>
                    <div className="mt-1 text-xs text-muted">Sesi pemesanan</div>
                  </div>
                  <div className="col-span-2 flex flex-col items-center justify-center border-t border-line pt-4 sm:col-span-2 sm:border-l sm:border-t-0 sm:pt-0 sm:pl-5">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6D9773] dark:text-[#FFBA00]">
                      Paling sering dipilih
                    </span>
                    <Link
                      href={mostPopular ? `/workspace/${mostPopular.slug}` : "#katalog"}
                      className="mt-1 text-base font-semibold text-foreground transition-colors hover:text-[#FFBA00] dark:hover:text-[#FFBA00]"
                    >
                      {mostPopular?.shortName ?? "Jelajahi workspace"}
                    </Link>
                  </div>
                </div>
              </ParallaxLayer>
            </div>
          </div>
        </section>

        {/* Katalog workspace */}
        <section id="katalog" className="relative mx-auto max-w-[1340px] px-4 py-12 sm:px-8 sm:py-16 space-y-8">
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
              className="group relative inline-flex min-h-10 items-center py-1 text-sm font-semibold text-accent shrink-0"
            >
              <span>Lihat kalender ketersediaan</span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1 left-1/2 h-[2px] w-0 -translate-x-1/2 rounded-full bg-accent transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:w-full"
              />
            </Link>
          </div>

          <HomeCatalogClient workspaces={catalogData} />
        </section>
      </main>

      {/* Footer Minimalis & Terarah */}
      <footer className="relative z-10 border-t border-line bg-transparent py-8 px-4 sm:px-8">
        <div className="max-w-[1340px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <span className="font-semibold text-foreground">VeteranSpace</span> • Booking workspace &amp; venue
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
