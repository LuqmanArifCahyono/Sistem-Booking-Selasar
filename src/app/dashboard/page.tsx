import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { SignOutButton } from "@/components/layout/SignOutButton";

export const instant = false;

export default async function CustomerDashboardPage() {
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  const bookings = await prisma.booking.findMany({
    where: {
      createdById: user.id,
      deletedAt: null,
      organization: { isActive: true },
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
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/dashboard" user={user} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1 space-y-8">
        {/* Welcome Header */}
        <div className="p-6 rounded-panel bg-surface border border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-control text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 mb-2">
              Akun Penyewa Aktif
            </span>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              Selamat Datang, {user.name}
            </h1>
            <p className="text-xs text-muted mt-1">{user.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 bg-background px-4 py-3 rounded-control border border-line tabular-nums">
              <div>
                <span className="text-xs text-muted block">Total Sewa</span>
                <span className="text-sm font-bold text-amber-700 dark:text-amber-400">
                  Rp {totalSpent.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="w-px h-7 bg-line" />
              <div>
                <span className="text-xs text-muted block">Sesi Aktif</span>
                <span className="text-sm font-bold text-status-done">
                  {activeBookings.length} Sesi
                </span>
              </div>
            </div>

            <Link
              href="/#katalog"
              className="inline-flex min-h-11 items-center px-4 py-2 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
            >
              Sewa Ruangan Baru
            </Link>
            <SignOutButton />
          </div>
        </div>

        {/* Section: My Bookings & Invoices */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground tracking-tight">
              Riwayat & Tiket Reservasi ({bookings.length})
            </h2>
            <span className="text-xs text-muted">
              Simulasi pembayaran terverifikasi otomatis
            </span>
          </div>

          {bookings.length === 0 ? (
            <div className="p-12 text-center rounded-panel bg-surface border border-line space-y-3">
              <p className="text-sm text-muted">Anda belum memiliki pemesanan aktif.</p>
              <Link
                href="/#katalog"
                className="inline-flex min-h-10 items-center px-5 py-2.5 rounded-control bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors"
              >
                Jelajahi 5 Workspace
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map((b) => (
                <article
                  key={b.id}
                  className="p-5 rounded-panel bg-surface border border-line flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                          {b.organization.name}
                        </span>
                        <h3 className="text-base font-bold text-foreground mt-0.5 truncate">
                          {b.title}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-status-done/10 text-status-done border border-status-done/25">
                          {b.status}
                        </span>
                        <span className="text-xs text-muted block font-mono mt-1 tabular-nums">
                          {b.invoiceNumber || "INV-CAMPUS"}
                        </span>
                      </div>
                    </div>

                    <dl className="py-3.5 space-y-2 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Ruangan</dt>
                        <dd className="font-semibold text-foreground">{b.room.name}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Jadwal</dt>
                        <dd className="font-mono font-semibold text-foreground tabular-nums">
                          {b.date} · {b.startTime} – {b.endTime} ({b.durationHours ?? 1} jam)
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Pembayaran</dt>
                        <dd className="font-semibold text-foreground">
                          {(b.paymentMethod ?? "QRIS").replace("_", " ")} (Lunas)
                        </dd>
                      </div>

                      {b.facilities.length > 0 && (
                        <div className="pt-2 border-t border-line">
                          <dt className="text-xs text-muted mb-1.5">Fasilitas Tambahan</dt>
                          <dd className="flex flex-wrap gap-1.5">
                            {b.facilities.map((f) => (
                              <span
                                key={f.id}
                                className="px-2 py-0.5 rounded-control text-xs bg-surface-muted text-foreground border border-line tabular-nums"
                              >
                                {f.facility.name} (+Rp {Number(f.price).toLocaleString("id-ID")})
                              </span>
                            ))}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                    <div>
                      <span className="text-xs text-muted block">Total Bayar</span>
                      <span className="font-bold text-amber-700 dark:text-amber-400 text-sm tabular-nums">
                        Rp {Number(b.totalPrice).toLocaleString("id-ID")}
                      </span>
                    </div>

                    <span className="px-3 py-1.5 rounded-control bg-background border border-line text-xs text-foreground font-mono">
                      Check-in Terkonfirmasi
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
