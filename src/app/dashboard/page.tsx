import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { SignOutButton } from "@/components/layout/SignOutButton";

export const instant = false;

export default async function CustomerDashboardPage() {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  // Ambil pemesanan yang dibuat oleh user ini
  const bookings = await prisma.booking.findMany({
    where: {
      createdById: user.id,
      deletedAt: null,
    },
    include: {
      organization: { select: { name: true, slug: true, city: true } },
      room: { select: { name: true, pricePerHour: true } },
      facilities: {
        include: {
          facility: { select: { name: true } },
        },
      },
    },
    orderBy: [{ date: "desc" }, { startTime: "desc" }],
  });

  const totalSpent = bookings.reduce((sum, b) => sum + Number(b.totalPrice), 0);
  const activeBookings = bookings.filter((b) => b.status === "DIJADWALKAN");

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-black">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-950/80 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-extrabold text-white text-lg tracking-tight flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              CampusSpace
            </Link>
            <span className="text-slate-600">/</span>
            <span className="text-xs font-semibold text-slate-400">Dashboard Penyewa</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900 transition-colors"
            >
              + Sewa Ruangan Lain
            </Link>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Welcome Header */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-amber-950/30 border border-slate-800 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                Akun Pelanggan Aktif
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white">Selamat Datang, {user.name}</h1>
            <p className="text-xs text-slate-400 mt-1">{user.email}</p>
          </div>

          <div className="flex items-center gap-4 bg-slate-950/80 px-4 py-3 rounded-xl border border-slate-800">
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Total Sewa</span>
              <span className="text-sm font-extrabold text-amber-400">
                Rp {totalSpent.toLocaleString("id-ID")}
              </span>
            </div>
            <div className="w-px h-6 bg-slate-800" />
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-bold block">Sesi Aktif</span>
              <span className="text-sm font-extrabold text-emerald-400">
                {activeBookings.length} Sesi
              </span>
            </div>
          </div>
        </div>

        {/* Section: My Bookings & Invoices */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Riwayat & Tiket Reservasi Saya ({bookings.length})
            </h2>
            <span className="text-xs text-slate-400">Simulasi Pembayaran Terverifikasi Otomatis</span>
          </div>

          {bookings.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 text-slate-400 space-y-3">
              <p className="text-sm">Anda belum memiliki pemesanan aktif.</p>
              <Link
                href="/"
                className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition-colors"
              >
                Jelajahi Ruangan Sekarang →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between hover:border-slate-700 transition-colors shadow-lg"
                >
                  <div>
                    {/* Header: Workspace & Status */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          {b.organization.name}
                        </span>
                        <h3 className="text-base font-bold text-white mt-0.5">{b.title}</h3>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                          {b.status}
                        </span>
                        <span className="text-[10px] text-slate-500 block font-mono mt-0.5">
                          {b.invoiceNumber || "INV-CAMPUS"}
                        </span>
                      </div>
                    </div>

                    {/* Room & Time Details */}
                    <div className="py-3.5 space-y-2 text-xs">
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Ruangan:</span>
                        <span className="font-semibold text-white">{b.room.name}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Jadwal:</span>
                        <span className="font-semibold text-white">
                          {b.date} • {b.startTime} – {b.endTime} ({b.durationHours ?? 1} jam)
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">Metode Bayar:</span>
                        <span className="font-semibold text-white">
                          {(b.paymentMethod ?? "QRIS").replace("_", " ")} (Lunas)
                        </span>
                      </div>

                      {/* Add-ons List */}
                      {b.facilities.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80">
                          <span className="text-[11px] text-slate-500 block mb-1">Fasilitas Tambahan:</span>
                          <div className="flex flex-wrap gap-1">
                            {b.facilities.map((f) => (
                              <span
                                key={f.id}
                                className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700/60"
                              >
                                {f.facility.name} (+Rp {Number(f.price).toLocaleString("id-ID")})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer: Price & QR Receipt Badge */}
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block font-bold uppercase">Total Bayar</span>
                      <span className="font-extrabold text-amber-400 text-sm">
                        Rp {Number(b.totalPrice).toLocaleString("id-ID")}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 font-mono">
                      <span>🎟️</span>
                      <span>QR Check-in Siap</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
