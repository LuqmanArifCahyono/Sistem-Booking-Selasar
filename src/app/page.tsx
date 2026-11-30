import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";

export const instant = false;

function formatCurrency(amount: number) {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export default async function HomePage() {
  await connection();
  const user = await getSessionUser();

  const [rawWorkspaces, activeBookings] = await Promise.all([
    prisma.organization.findMany({
      where: {
        isActive: true,
        rooms: { some: { isActive: true } },
      },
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
      take: 5,
    }),
    prisma.booking.findMany({
      where: {
        deletedAt: null,
        organization: { isActive: true, rooms: { some: { isActive: true } } },
      },
      select: {
        id: true,
        organizationId: true,
        durationHours: true,
      },
    }),
  ]);

  // Hitung metrik nyata per workspace dari database untuk Spotify Wrapped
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
  const totalHours = activeBookings.reduce((sum, b) => sum + (b.durationHours ?? 1), 0);
  const topThree = workspaces.slice(0, 3);
  const maxSessions = Math.max(
    1,
    ...topThree.map((ws) => statsByOrg.get(ws.id)?.sessions ?? 0),
  );
  const mostPopular = workspaces[0] ?? null;

  const featuredTwo = workspaces.slice(0, 2);
  const remainingThree = workspaces.slice(2, 5);

  const renderWorkspaceCard = (
    ws: (typeof workspaces)[number],
    featured: boolean,
    rankIndex: number,
  ) => {
    const prices = ws.rooms.map((r) => Number(r.pricePerHour));
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    const wsStats = statsByOrg.get(ws.id) ?? { sessions: 0, hours: 0 };

    return (
      <article
        key={ws.id}
        className="group rounded-panel border border-line bg-surface overflow-hidden flex flex-col transition-colors hover:border-amber-500/50"
      >
        {/* Foto Workspace dengan Scrim Kontras */}
        <div
          className={`relative w-full overflow-hidden bg-surface-muted ${
            featured ? "h-56 sm:h-64" : "h-48"
          }`}
        >
          {ws.imageUrl ? (
            <img
              src={ws.imageUrl}
              alt={ws.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted font-semibold text-sm">
              {ws.shortName}
            </div>
          )}

          {/* Scrim gelap di bawah agar label kategori & peringkat selalu terbaca */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10 pointer-events-none" />

          {/* Badge peringkat terpopuler (hanya jika ada transaksi nyata) */}
          {rankIndex === 0 && wsStats.sessions > 0 && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-xs font-bold tracking-tight">
              #1 Terpopuler
            </div>
          )}

          {/* Rating */}
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-black/75 border border-white/15 text-xs font-semibold text-amber-300 flex items-center gap-1 tabular-nums">
            <svg
              aria-hidden="true"
              className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <span>{ws.rating.toFixed(1)}</span>
          </div>

          {/* Kategori & Jumlah Ruangan di bagian bawah foto */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs text-white">
            <span className="px-2.5 py-1 rounded-md bg-black/70 border border-white/15 font-semibold uppercase tracking-wider text-[11px]">
              {ws.faculty.replace(/_/g, " ")}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-black/70 border border-white/15 font-medium tabular-nums">
              {ws.rooms.length} ruangan
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 flex-1 flex flex-col">
          <div className="flex-1">
            <h3 className="text-lg font-bold text-foreground tracking-tight group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
              {ws.name}
            </h3>

            <p className="text-xs text-muted mt-1.5 flex items-center gap-1.5">
              <svg
                aria-hidden="true"
                className="w-3.5 h-3.5 shrink-0 text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                />
              </svg>
              <span className="truncate">
                {ws.address}, {ws.city}
              </span>
            </p>

            <p className="text-sm text-muted mt-3 line-clamp-2 leading-relaxed">
              {ws.description}
            </p>

            {/* Daftar Ruangan */}
            <div className="mt-4 pt-3.5 border-t border-line flex flex-wrap gap-1.5">
              {ws.rooms.map((r) => (
                <span
                  key={r.id}
                  className="px-2.5 py-1 rounded-control text-xs bg-surface-muted text-foreground/90 border border-line tabular-nums"
                >
                  {r.name} ({r.capacity} org)
                </span>
              ))}
            </div>
          </div>

          {/* Harga & Tombol Aksi (Rata Bawah Konsisten) */}
          <div className="mt-6 pt-4 border-t border-line flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-muted block">Tarif per jam</span>
              <span className="text-sm sm:text-base font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                {minPrice === maxPrice
                  ? `${formatCurrency(minPrice)}/jam`
                  : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`}
              </span>
            </div>

            <Link
              href={`/workspace/${ws.slug}`}
              className="inline-flex min-h-11 items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap active:scale-[0.99]"
            >
              Lihat Ruangan
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/" user={user} />

      <main className="flex-1">
        {/* Hero Editorial Split (Anti-Center Bias) */}
        <section className="border-b border-line bg-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Kiri: Proposisi Nilai & 2 CTA */}
              <div className="lg:col-span-7 space-y-6">
                <h1 className="text-3xl sm:text-5xl font-bold text-foreground tracking-tight leading-[1.1] text-balance">
                  Sewa workspace dan studio Surabaya tanpa chat admin manual
                </h1>

                <p className="text-base text-muted max-w-[58ch] leading-relaxed">
                  Bandingkan jadwal kosong dari lima mitra ruang kerja, pilih fasilitas tambahan, dan kunci ruangan secara real-time dalam satu sistem.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#katalog"
                    className="inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm font-semibold rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors active:scale-[0.99]"
                  >
                    Jelajahi 5 Workspace
                  </a>
                  <Link
                    href="/kalender"
                    className="inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm font-semibold rounded-control border border-line bg-background hover:bg-surface-muted text-foreground transition-colors"
                  >
                    Cek Kalender Ketersediaan
                  </Link>
                </div>
              </div>

              {/* Kanan: CampusSpace Wrapped 2026 (Berbasis Data Nyata DB) */}
              <div
                id="wrapped"
                className="lg:col-span-5 rounded-panel border border-line bg-background p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      CampusSpace Wrapped 2026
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
                            {stats.sessions} sesi · {stats.hours} jam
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
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-line text-center">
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
                  <div className="p-2.5 rounded-control bg-surface border border-line">
                    <div className="text-lg font-bold font-mono tabular-nums text-foreground">
                      {totalHours}
                    </div>
                    <div className="text-xs text-muted">Jam Terpakai</div>
                  </div>
                </div>

                <Link
                  href="/wrapped"
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors"
                >
                  Buka CampusSpace Wrapped Lengkap
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Katalog 5 Mitra Workspace (Grid 2 + 3 Tanpa Sel Kosong) */}
        <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                Lima Mitra Workspace Surabaya
              </h2>
              <p className="text-sm text-muted mt-1.5 max-w-[60ch]">
                Pilih tempat untuk melihat daftar ruangan, harga sewa per jam, fasilitas tambahan, dan kalender ketersediaan masing-masing.
              </p>
            </div>

            <Link
              href="/kalender"
              className="inline-flex min-h-10 items-center text-sm font-semibold text-amber-700 dark:text-amber-400 hover:underline shrink-0"
            >
              Bandingkan jadwal semua ruangan
            </Link>
          </div>

          {workspaces.length === 0 ? (
            <div className="p-12 rounded-panel border border-line bg-surface text-center">
              <p className="text-base font-semibold text-foreground">
                Belum ada workspace aktif yang tersedia.
              </p>
              <p className="text-sm text-muted mt-1">
                Hubungi super admin untuk mengaktifkan mitra workspace.
              </p>
            </div>
          ) : (
            <div className="space-y-6 sm:space-y-8">
              {/* Baris 1: 2 Workspace Utama */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                {featuredTwo.map((ws, idx) => renderWorkspaceCard(ws, true, idx))}
              </div>

              {/* Baris 2: 3 Workspace Pendukung */}
              {remainingThree.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                  {remainingThree.map((ws, idx) => renderWorkspaceCard(ws, false, idx + 2))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Footer Minimalis & Terarah */}
      <footer className="border-t border-line bg-surface py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <span className="font-semibold text-foreground">CampusSpace</span> • Marketplace Ruang Kerja & Venue Surabaya
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/kalender" className="hover:text-foreground transition-colors">
              Kalender Ketersediaan
            </Link>
            <Link href="/login" className="hover:text-foreground transition-colors">
              Masuk Penyewa
            </Link>
            <Link href="/admin/login" className="hover:text-foreground transition-colors">
              Portal Mitra & Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
