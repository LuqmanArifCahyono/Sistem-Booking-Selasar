import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export const instant = false;

export default async function HomePage() {
  await connection();
  const user = await getSessionUser();

  // Ambil daftar 5 workspace aktif beserta ruangan dan fasilitasnya
  const workspaces = await prisma.organization.findMany({
    where: { isActive: true },
    include: {
      rooms: {
        where: { isActive: true },
        select: { id: true, name: true, pricePerHour: true, type: true, capacity: true },
      },
      facilities: {
        where: { isAvailable: true },
        select: { id: true, name: true, price: true },
      },
      _count: {
        select: { bookings: true },
      },
    },
    orderBy: [{ rating: "desc" }, { name: "asc" }],
  });

  // Hitung metrik sederhana untuk Spotify Wrapped Highlight
  const totalBookings = await prisma.booking.count({ where: { deletedAt: null } });
  const mostPopularWorkspace = workspaces[0] ?? null;

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-black">
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[600px] h-[350px] bg-blue-600/10 blur-[120px] rounded-full" />
        <div className="absolute top-96 right-10 w-[500px] h-[300px] bg-amber-500/10 blur-[130px] rounded-full" />
      </div>

      {/* Navigation Bar */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-[#070A13]/85 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-amber-500/40 ring-1 ring-amber-500/20 shrink-0 shadow-sm transition-transform group-hover:scale-105">
              <Image src="/hanni.jpg" alt="Logo CampusSpace" fill className="object-cover" priority />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
                CampusSpace
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Surabaya
                </span>
              </span>
              <p className="text-[11px] text-slate-400 font-medium">Sewa Workspace & Venue Kampus</p>
            </div>
          </Link>

          {/* Center Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#katalog" className="hover:text-amber-400 transition-colors">
              Katalog Workspace
            </a>
            <a href="#wrapped" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Campus Wrapped
            </a>
            <Link href="/kalender" className="hover:text-amber-400 transition-colors">
              Kalender Jadwal
            </Link>
          </nav>

          {/* Right Action / Auth */}
          <div className="flex items-center gap-3">
            <ThemeToggle />

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href={homePathForRole(user.role)}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 text-black hover:bg-amber-400 transition-all shadow-md shadow-amber-500/20"
                >
                  Dashboard {user.role === "SUPER_ADMIN" ? "Super Admin" : user.role === "ADMIN" ? "Mitra" : "Saya"}
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-white rounded-lg border border-slate-700/80 hover:border-slate-600 bg-slate-900/60 transition-colors"
                >
                  Masuk Penyewa
                </Link>
                <Link
                  href="/admin/login"
                  className="px-3.5 py-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
                >
                  Portal Mitra
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-xs font-medium text-slate-300 mb-6 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          Tugas Besar Basis Data Lanjutan • Marketplace Workspace
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.15]">
          Temukan & Sewa Workspace Terbaik <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-400">
            Tanpa Perlu Chat Admin Manual
          </span>
        </h1>

        <p className="mt-5 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Pilihan ruang kerja, bilik nugas, meeting room private, hingga studio podcast di Surabaya. Cek kalender ketersediaan secara real-time dan bayar instan.
        </p>

        {/* Quick CTA Buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href="#katalog"
            className="px-6 py-3.5 text-sm font-bold rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-lg shadow-amber-500/25 transition-all transform hover:-translate-y-0.5"
          >
            Jelajahi 5 Workspace Mitra →
          </a>
          <Link
            href="/kalender"
            className="px-6 py-3.5 text-sm font-semibold rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700 transition-colors"
          >
            Lihat Kalender Ketersediaan
          </Link>
        </div>
      </section>

      {/* Spotify Wrapped 2026 Highlight Banner */}
      <section id="wrapped" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-slate-900/90 to-slate-900 border border-emerald-500/30 relative overflow-hidden shadow-2xl">
          <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none" />

          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold uppercase tracking-wider mb-2">
                ★ CampusSpace Wrapped 2026
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {mostPopularWorkspace?.name ?? "NugasSpace Surabaya"} Meraih Predikat Terpopuler!
              </h2>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl">
                Berdasarkan data transaksi semester ini, NugasSpace menduduki peringkat #1 dengan total pesanan terbanyak oleh mahasiswa dan komunitas kampus.
              </p>
            </div>

            <div className="flex items-center gap-6 shrink-0 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              <div className="text-center">
                <div className="text-2xl font-black text-emerald-400">#1</div>
                <div className="text-[11px] text-slate-400 uppercase font-semibold">Rank Venue</div>
              </div>
              <div className="w-px h-8 bg-slate-800" />
              <div className="text-center">
                <div className="text-2xl font-black text-amber-400">{totalBookings}</div>
                <div className="text-[11px] text-slate-400 uppercase font-semibold">Total Sesi Sewa</div>
              </div>
              <div className="w-px h-8 bg-slate-800" />
              <div className="text-center">
                <div className="text-2xl font-black text-sky-400">10%</div>
                <div className="text-[11px] text-slate-400 uppercase font-semibold">Fee Komisi</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid Section */}
      <section id="katalog" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Pilihan Workspace Mitra Kami
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Pilih workspace untuk melihat ruangan yang disewakan, fasilitas tambahan, dan kalender ketersediaan.
            </p>
          </div>

          <div className="text-xs font-semibold text-amber-400 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
            5 Mitra Terverifikasi di Surabaya
          </div>
        </div>

        {/* 5 Workspaces Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {workspaces.map((ws) => {
            // Hitung rentang harga ruangan
            const prices = ws.rooms.map((r) => Number(r.pricePerHour));
            const minPrice = prices.length ? Math.min(...prices) : 0;
            const maxPrice = prices.length ? Math.max(...prices) : 0;

            return (
              <div
                key={ws.id}
                className="group rounded-2xl border border-slate-800 bg-slate-900/60 hover:bg-slate-900/90 hover:border-slate-700/80 transition-all duration-300 flex flex-col overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-amber-500/5 hover:-translate-y-1"
              >
                {/* Workspace Image Banner */}
                <div className="relative h-48 w-full overflow-hidden bg-slate-950">
                  {ws.imageUrl ? (
                    <img
                      src={ws.imageUrl}
                      alt={ws.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-700 font-bold">
                      CampusSpace
                    </div>
                  )}

                  {/* Rating Badge */}
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-xs font-bold text-amber-300 flex items-center gap-1 shadow-md">
                    <span>★</span>
                    <span>{ws.rating.toFixed(1)}</span>
                  </div>

                  {/* Category Pill */}
                  <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[10px] font-bold text-slate-300 uppercase tracking-wider">
                    {ws.faculty.replace("_", " ")}
                  </div>
                </div>

                {/* Workspace Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors">
                      {ws.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1 flex items-center gap-1">
                      <span>📍</span> {ws.address}, {ws.city}
                    </p>

                    <p className="text-xs text-slate-300 mt-3 line-clamp-2 leading-relaxed">
                      {ws.description}
                    </p>

                    {/* Room Options Preview */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                      {ws.rooms.map((r) => (
                        <span
                          key={r.id}
                          className="px-2 py-0.5 rounded text-[11px] bg-slate-800/80 text-slate-300 border border-slate-700/50"
                        >
                          {r.name} ({r.capacity} org)
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Price & Action Button */}
                  <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">Tarif Sewa</span>
                      <span className="text-sm font-extrabold text-amber-400">
                        {minPrice === maxPrice
                          ? `Rp ${minPrice.toLocaleString("id-ID")}/jam`
                          : `Rp ${minPrice.toLocaleString("id-ID")} – ${maxPrice.toLocaleString("id-ID")}/jam`}
                      </span>
                    </div>

                    <Link
                      href={`/workspace/${ws.slug}`}
                      className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-black transition-colors shadow-sm"
                    >
                      Lihat Ruangan →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-slate-950 py-8 px-4 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 CampusSpace Marketplace • Tugas Besar Basis Data Lanjutan</p>
          <p className="text-slate-400">Dikembangkan oleh: Luqman, Raka, Yudha</p>
        </div>
      </footer>
    </div>
  );
}
