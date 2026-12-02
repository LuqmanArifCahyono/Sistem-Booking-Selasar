import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { AccountTable, type AccountRowData } from "@/components/superadmin/AccountTable";
import { CreateAdminForm } from "@/components/superadmin/CreateAdminForm";
import { SuperAdminWrappedFinancials } from "@/components/superadmin/SuperAdminWrappedFinancials";
import {
  SuperAdminPartnersPanel,
  type SuperAdminPartnerRow,
} from "@/components/superadmin/SuperAdminPartnersPanel";
import { RevenueReportSection } from "@/components/analytics/RevenueReportSection";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { DefaultPasswordBanner } from "@/components/auth/DefaultPasswordBanner";
import {
  computeDaysExpired,
  computeDaysRemaining,
  syncWorkspaceSubscriptions,
} from "@/lib/subscription";

export const metadata: Metadata = {
  title: "Panel Super Admin — VeteranSpace",
};

export const instant = false;

const ACTION_TEXT: Record<string, string> = {
  BOOKING_CREATE: "Membuat jadwal",
  BOOKING_UPDATE: "Mengubah jadwal",
  BOOKING_DELETE: "Menghapus jadwal",
  BOOKING_COMPLETE: "Menandai selesai",
  BOOKING_CANCEL: "Membatalkan jadwal",
  SLOT_LOCK: "Menutup slot",
  SLOT_UNLOCK: "Membuka slot",
  USER_CREATE_ADMIN: "Membuat akun admin",
  USER_RESET_PASSWORD: "Mereset sandi",
  USER_ACTIVATE: "Mengaktifkan akun",
  USER_DEACTIVATE: "Menonaktifkan akun",
  USER_REGISTER: "Pendaftaran mahasiswa",
  USER_CHANGE_PASSWORD: "Mengganti sandi",
  PARTNER_REGISTER: "Pengajuan mitra baru",
  PARTNER_APPROVED: "Menyetujui mitra baru",
  PARTNER_REJECTED: "Menolak pengajuan mitra",
  PARTNER_SUBSCRIPTION_RENEW: "Perpanjangan paket mitra",
  PARTNER_SUBSCRIPTION_EXTEND: "SuperAdmin perpanjang paket",
  PARTNER_SUSPENDED: "Menangguhkan mitra",
  PARTNER_CONTRACT_TERMINATED: "Mitra memutus kontrak",
  PARTNER_DELETION_CANCELLED: "Memulihkan kontrak mitra",
  PARTNER_DELETED_PERMANENT: "Menghapus mitra permanen",
};

function formatDateTime(value: Date): string {
  const date = value.toISOString().slice(0, 10).split("-");
  const time = value.toISOString().slice(11, 16);
  return `${date[2]}/${date[1]}/${date[0]} ${time}`;
}

export default async function SuperAdminPage() {
  await connection();
  await syncWorkspaceSubscriptions();
  const user = await getSessionUser();

  const [accounts, organizations, activeBookings, totalBookings, mustChange, auditLogs, allWorkspaces, allBookings] =
    await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          position: true,
          mustChangePassword: true,
          isActive: true,
          organization: { select: { name: true } },
        },
        orderBy: [{ role: "asc" }, { email: "asc" }],
      }),
      prisma.organization.findMany({
        where: { isActive: true, approvalStatus: "APPROVED", rooms: { some: { isActive: true } } },
        select: { id: true, shortName: true, faculty: true },
        orderBy: [{ faculty: "asc" }, { name: "asc" }],
      }),
      prisma.booking.count({ where: { deletedAt: null, status: "DIJADWALKAN" } }),
      prisma.booking.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { mustChangePassword: true, isActive: true } }),
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          entity: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
      }),
      prisma.organization.findMany({
        where: {
          // Sembunyikan organisasi legacy (nonaktif) dari kontrol rate card,
          // tetapi pengajuan mitra baru (PENDING) tetap tampil untuk disetujui.
          approvalStatus: { in: ["PENDING", "APPROVED"] },
          OR: [{ approvalStatus: "PENDING" }, { isActive: true }],
        },
        include: {
          rooms: { where: { isActive: true }, select: { id: true } },
          users: {
            where: { role: "ADMIN" },
            select: { name: true, email: true },
            take: 1,
          },
          bookings: { where: { deletedAt: null } },
        },
        orderBy: [{ approvalStatus: "desc" }, { rating: "desc" }, { name: "asc" }],
      }),
      prisma.booking.findMany({
        where: { deletedAt: null },
        include: {
          organization: { select: { name: true } },
          room: { select: { name: true } },
        },
      }),
    ]);

  let totalGrossTurnover = 0;
  let totalPlatformCommission = 0;
  let totalProductiveHours = 0;
  const wsCounter = new Map<string, number>();
  const roomCounter = new Map<string, number>();

  allBookings.forEach((b) => {
    totalGrossTurnover += Number(b.totalPrice);
    totalPlatformCommission += Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1);
    totalProductiveHours += b.durationHours ?? 1;
    wsCounter.set(b.organization.name, (wsCounter.get(b.organization.name) ?? 0) + 1);
    const roomKey = `${b.room.name} (${b.organization.name})`;
    roomCounter.set(roomKey, (roomCounter.get(roomKey) ?? 0) + 1);
  });

  const topEntry = (counter: Map<string, number>): string =>
    [...counter.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Belum ada data";
  totalProductiveHours = Math.round(totalProductiveHours * 100) / 100;

  // Hanya mitra yang benar-benar beroperasi (aktif + punya ruangan aktif).
  // Organisasi legacy hasil migrasi (isActive=false, tanpa ruangan) tidak boleh
  // ikut dihitung sebagai mitra berbayar.
  const approvedWorkspaces = allWorkspaces.filter(
    (w) =>
      w.approvalStatus === "APPROVED" &&
      w.isActive &&
      w.rooms.length > 0 &&
      // Samakan dengan katalog publik: mitra ditangguhkan tidak dihitung aktif.
      (w.subscriptionStatus === "ACTIVE" || w.subscriptionStatus === "EXPIRING_SOON"),
  );
  const totalMonthlySubscription = approvedWorkspaces.reduce(
    (sum, ws) => sum + (Number(ws.subscriptionFee) || 250000),
    0,
  );

  const workspacesBreakdown = approvedWorkspaces.map((ws) => {
    const wsGross = ws.bookings.reduce((sum, b) => sum + Number(b.totalPrice), 0);
    const wsCommission = Math.round(wsGross * 0.1);
    const wsNet = wsGross - wsCommission;

    return {
      id: ws.id,
      name: ws.name,
      shortName: ws.shortName,
      city: ws.city || "Surabaya",
      bookingCount: ws.bookings.length,
      totalGrossRevenue: wsGross,
      platformCommission: wsCommission,
      vendorNetRevenue: wsNet,
      subscriptionFee: Number(ws.subscriptionFee) || 250000,
      subscriptionStatus: ws.subscriptionStatus || "ACTIVE",
    };
  });

  const partnerRows: SuperAdminPartnerRow[] = allWorkspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    shortName: ws.shortName,
    slug: ws.slug,
    city: ws.city || "Surabaya",
    address: ws.address,
    faculty: ws.faculty,
    approvalStatus: ws.approvalStatus,
    subscriptionPlan: ws.subscriptionPlan || "1_MONTH",
    subscriptionFee: Number(ws.subscriptionFee) || 250000,
    subscriptionStatus: ws.subscriptionStatus || "ACTIVE",
    subscriptionExpiresAt: ws.subscriptionExpiresAt?.toISOString() ?? null,
    daysRemaining: computeDaysRemaining(ws.subscriptionExpiresAt),
    daysExpired: computeDaysExpired(ws.subscriptionExpiresAt),
    deletionStatus: ws.deletionStatus || "NONE",
    roomsCount: ws.rooms.length,
    adminName: ws.users[0]?.name ?? null,
    adminEmail: ws.users[0]?.email ?? null,
  }));

  const rows: AccountRowData[] = accounts.map((account) => ({
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    position: account.position,
    organizationName: account.organization?.name ?? null,
    mustChangePassword: account.mustChangePassword,
    isActive: account.isActive,
  }));

  const stats = [
    { label: "Jadwal Aktif", value: activeBookings, hint: "Sesi booking terkonfirmasi" },
    { label: "Total Transaksi", value: totalBookings, hint: "Seluruh riwayat jadwal tercatat" },
    { label: "Workspace Mitra", value: approvedWorkspaces.length, hint: "Mitra aktif & beroperasi" },
    { label: "Password Default", value: mustChange, hint: `Dari total ${rows.length} akun terdaftar` },
  ];

  return (
    <div className="min-h-screen bg-background">
      <DefaultPasswordBanner mustChange={user?.mustChangePassword} />
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-line shadow-xs shrink-0 ring-1 ring-black/5 dark:ring-white/10">
              <Image
                src="/hanni.jpg"
                alt="Logo VeteranSpace"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  Panel Super Admin
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-accent/10 text-accent border border-accent/25">
                  Platform Owner
                </span>
              </div>
              <p className="text-xs text-muted">
                Masuk sebagai {user?.name} ({user?.email})
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted active:scale-[0.98] transition-all"
            >
              Beranda Publik
            </Link>
            <Link
              href="/admin"
              className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted active:scale-[0.98] transition-all"
            >
              Portal Mitra
            </Link>
            <Link
              href="/kalender"
              className="inline-flex min-h-10 items-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:bg-accent-hover active:scale-[0.98] shadow-xs transition-all"
            >
              Buka Kalender
            </Link>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Ringkasan Statistik */}
        <section aria-label="Ringkasan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="rounded-2xl border border-line bg-surface p-5 shadow-xs transition-all">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {item.label}
              </p>
              <p className="mt-2 text-3xl font-extrabold font-mono tabular-nums text-foreground">{item.value}</p>
              <p className="mt-1 text-xs text-muted">{item.hint}</p>
            </div>
          ))}
        </section>

        {/* GRAFIK & UNDUH LAPORAN PENGHASILAN FLEKSIBEL (HARI/MINGGU/BULAN/TAHUN) */}
        <RevenueReportSection
          mode="superadmin"
          entityName="Platform VeteranSpace"
          bookings={allBookings.map((b) => ({
            id: b.id,
            title: b.title,
            date: b.date,
            roomName: b.room.name,
            workspaceName: b.organization.name,
            totalPrice: Number(b.totalPrice),
            platformFee: Number(b.platformFee) || Math.round(Number(b.totalPrice) * 0.1),
            vendorNet: Number(b.vendorNet) || Math.round(Number(b.totalPrice) * 0.9),
            status: b.status,
          }))}
        />

        {/* PERSETUJUAN MITRA BARU, PERINGATAN LANGGANAN & ANTREAN HAPUS */}
        <SuperAdminPartnersPanel partners={partnerRows} />

        {/* FINANCIAL REPORT 10% COMMISSION + WRAPPED ANALYTICS */}
        <SuperAdminWrappedFinancials
          totalPlatformCommission={totalPlatformCommission}
          totalMonthlySubscription={totalMonthlySubscription}
          totalGrossTurnover={totalGrossTurnover}
          totalProductiveHours={totalProductiveHours}
          mostPopularWorkspace={topEntry(wsCounter)}
          mostPopularRoom={topEntry(roomCounter)}
          workspacesBreakdown={workspacesBreakdown}
        />

        {/* Form Tambah Admin Himpunan */}
        <CreateAdminForm organizations={organizations} />

        {/* Tabel Akun Terdaftar */}
        <AccountTable accounts={rows} />

        {/* Jejak Audit Terakhir */}
        <section aria-label="Jejak Audit" className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
              Jejak Audit Terakhir
            </h2>
            <span className="text-xs text-muted font-mono">15 aksi terakhir</span>
          </div>
          <div className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {auditLogs.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">Belum ada jejak audit tercatat.</p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 p-3 text-xs sm:flex-row sm:items-center sm:justify-between hover:bg-surface-muted transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-accent">
                      {ACTION_TEXT[log.action] ?? log.action}
                    </span>
                    <span className="text-muted">•</span>
                    <span className="font-medium text-foreground">{log.entity}</span>
                    <span className="text-muted">oleh</span>
                    <span className="font-medium text-foreground">{log.actor.name}</span>
                  </div>
                  <time className="font-mono text-muted text-[11px] shrink-0">
                    {formatDateTime(log.createdAt)}
                  </time>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
