"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RATE_CARD_PLANS, getRateCardPlan } from "@/lib/rate-cards";

export interface SuperAdminPartnerRow {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  address: string | null;
  faculty: string;
  approvalStatus: string;
  subscriptionPlan: string;
  subscriptionFee: number;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
  renewalRequestedPlan?: string | null;
  renewalRequestedAt?: string | null;
  daysRemaining: number | null;
  daysExpired: number;
  deletionStatus: string;
  roomsCount: number;
  adminName: string | null;
  adminEmail: string | null;
}

export function SuperAdminPartnersPanel({
  partners,
}: {
  partners: SuperAdminPartnerRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [extendPlanByOrg, setExtendPlanByOrg] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const pendingApprovals = partners.filter((p) => p.approvalStatus === "PENDING");
  const pendingRenewals = partners.filter(
    (p) => p.approvalStatus === "APPROVED" && Boolean(p.renewalRequestedPlan),
  );
  const isDeletableCandidate = (p: SuperAdminPartnerRow) =>
    p.deletionStatus === "CONTRACT_TERMINATED" ||
    p.deletionStatus === "AUTO_EXPIRED_30D" ||
    p.subscriptionStatus === "TERMINATION_REQUESTED" ||
    p.subscriptionStatus === "PENDING_DELETION" ||
    (p.subscriptionStatus === "SUSPENDED" && p.daysExpired >= 30);

  const deletionQueue = partners.filter(
    (p) => p.approvalStatus === "APPROVED" && isDeletableCandidate(p),
  );
  const expiringSoonList = partners.filter(
    (p) =>
      p.approvalStatus === "APPROVED" &&
      !isDeletableCandidate(p) &&
      p.subscriptionStatus === "EXPIRING_SOON",
  );
  const suspendedList = partners.filter(
    (p) =>
      p.approvalStatus === "APPROVED" &&
      !isDeletableCandidate(p) &&
      p.subscriptionStatus === "SUSPENDED",
  );
  const approvedPartners = partners.filter((p) => p.approvalStatus === "APPROVED");

  async function runAction(
    partnerId: string,
    action:
      | "APPROVE_NEW"
      | "REJECT_NEW"
      | "APPROVE_RENEWAL"
      | "REJECT_RENEWAL"
      | "EXTEND"
      | "SUSPEND"
      | "UNSUSPEND"
      | "APPROVE_DELETE"
      | "CANCEL_DELETION",
    partnerName: string,
    planId?: string,
  ) {
    if (action === "APPROVE_DELETE") {
      const okConfirm = window.confirm(
        `Hapus permanen mitra "${partnerName}" dari web utama dan database? Data ruangan, menu, serta akun pengelola akan terhapus.`,
      );
      if (!okConfirm) return;
    }
    setBusyId(partnerId);
    setNotice(null);
    try {
      const res = await fetch(`/api/super-admin/partners/${partnerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, planId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json?.error ?? "Gagal memproses aksi mitra.");
        return;
      }

      if (action === "APPROVE_NEW") {
        setNotice(`Mitra "${partnerName}" berhasil disetujui dan langsung tayang di VeteranSpace.`);
      } else if (action === "REJECT_NEW") {
        setNotice(`Pengajuan mitra "${partnerName}" ditolak.`);
      } else if (action === "APPROVE_RENEWAL") {
        setNotice(`Perpanjangan paket "${partnerName}" disetujui dan masa aktif telah diperpanjang.`);
      } else if (action === "REJECT_RENEWAL") {
        setNotice(`Pengajuan perpanjangan paket "${partnerName}" ditolak.`);
      } else if (action === "EXTEND" || action === "CANCEL_DELETION" || action === "UNSUSPEND") {
        setNotice(`Mitra "${partnerName}" berhasil diaktifkan kembali di halaman utama.`);
      } else if (action === "SUSPEND") {
        setNotice(`Tampilan mitra "${partnerName}" ditangguhkan dari web utama.`);
      } else if (action === "APPROVE_DELETE") {
        setNotice(`Mitra "${partnerName}" telah dihapus permanen dari web utama dan database.`);
      }
      router.refresh();
    } catch {
      setNotice("Terjadi kesalahan jaringan saat menghubungi server.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-label="Persetujuan & Langganan Mitra" className="space-y-6">
      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-panel border border-accent/20 bg-accent/10 text-xs font-semibold text-foreground"
        >
          {notice}
        </div>
      )}

      {/* Peringatan Kritis untuk Super Admin */}
      {(expiringSoonList.length > 0 || suspendedList.length > 0 || deletionQueue.length > 0) && (
        <div className="p-5 rounded-panel border border-status-expired/40 bg-status-expired/10 space-y-3">
          <div className="flex flex-col items-center justify-center text-center gap-1.5">
            <h2 className="text-sm font-bold text-foreground">
              Peringatan Masa Langganan Mitra VeteranSpace
            </h2>
            <span className="text-xs font-mono font-semibold text-status-expired tabular-nums">
              {expiringSoonList.length} Hampir Habis · {suspendedList.length} Ditangguhkan · {deletionQueue.length} Antrean Hapus
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {expiringSoonList.map((p) => (
              <div
                key={`warn-soon-${p.id}`}
                className="p-3 rounded-control bg-surface border border-status-expired/35 flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold text-foreground block">{p.name}</span>
                  <span className="text-status-expired font-medium tabular-nums">
                    Akan habis dalam {p.daysRemaining} hari ({p.subscriptionExpiresAt?.slice(0, 10)})
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-status-expired/15 text-status-expired font-semibold shrink-0">
                  H-7 Warning
                </span>
              </div>
            ))}
            {suspendedList.map((p) => (
              <div
                key={`warn-susp-${p.id}`}
                className="p-3 rounded-control bg-surface border border-status-cancelled/35 flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold text-foreground block">{p.name}</span>
                  <span className="text-status-cancelled font-medium tabular-nums">
                    Sudah habis {p.daysExpired} hari (ditangguhkan dari web utama)
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-status-cancelled/10 text-status-cancelled font-semibold shrink-0">
                  Ditangguhkan
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. Antrean Persetujuan Mitra Baru */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Persetujuan Pendaftaran Mitra Baru ({pendingApprovals.length})
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Mitra yang mendaftar mandiri melalui halaman /mitra/daftar baru tampil setelah Anda setujui.
            </p>
          </div>
        </div>

        {pendingApprovals.length === 0 ? (
          <p className="text-xs text-muted py-2">
            Tidak ada pengajuan mitra baru yang menunggu persetujuan saat ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingApprovals.map((p) => {
              const plan = getRateCardPlan(p.subscriptionPlan);
              const isBusy = busyId === p.id;
              return (
                <div
                  key={p.id}
                  className="p-4 rounded-panel border border-accent/25 bg-background flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-accent-lime-soft text-accent-lime-ink border border-accent-lime/40 uppercase">
                          {p.faculty.replace(/_/g, " ")} · Menunggu Approval
                        </span>
                        <h3 className="text-base font-bold text-foreground mt-1.5">{p.name}</h3>
                        <p className="text-xs text-muted">
                          {p.address}, {p.city} · {p.roomsCount} ruangan
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-accent shrink-0 tabular-nums">
                        {plan.label}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-control bg-surface border border-line text-xs space-y-0.5">
                      <span className="text-muted block">Pengelola Terdaftar:</span>
                      <span className="font-semibold text-foreground">
                        {p.adminName || "-"} ({p.adminEmail || "-"})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-line">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "APPROVE_NEW", p.name, plan.id)}
                      className="flex-1 py-2 px-3 rounded-control bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? "Memproses..." : "Setujui & Aktifkan"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "REJECT_NEW", p.name)}
                      className="py-2 px-3 rounded-control border border-status-cancelled/35 text-status-cancelled hover:bg-status-cancelled/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 1B. Antrean Persetujuan Perpanjangan Langganan Mitra */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Persetujuan Perpanjangan Langganan Mitra ({pendingRenewals.length})
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pengelola mitra yang mengajukan perpanjangan paket berbayar menunggu persetujuan Anda di sini.
            </p>
          </div>
        </div>

        {pendingRenewals.length === 0 ? (
          <p className="text-xs text-muted py-2">
            Tidak ada pengajuan perpanjangan paket yang menunggu persetujuan saat ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingRenewals.map((p) => {
              const reqPlan = getRateCardPlan(p.renewalRequestedPlan ?? p.subscriptionPlan);
              const isBusy = busyId === p.id;
              return (
                <div
                  key={`renew-req-${p.id}`}
                  className="p-4 rounded-panel border border-[#FFBA00]/40 bg-background flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-[#FFBA00]/15 text-[#B45309] dark:text-[#FFBA00]">
                        Pengajuan Perpanjangan
                      </span>
                      <span className="text-xs font-mono font-bold text-foreground">
                        {reqPlan.label} · Rp {reqPlan.totalPrice.toLocaleString("id-ID")}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-foreground">{p.name}</h3>
                    <p className="text-xs text-muted">
                      {p.city} · Pengelola: {p.adminEmail ?? "-"} · Diajukan{" "}
                      {p.renewalRequestedAt ? p.renewalRequestedAt.slice(0, 10) : "-"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-line">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "APPROVE_RENEWAL", p.name, reqPlan.id)}
                      className="flex-1 py-2 px-3 rounded-control bg-status-done hover:opacity-90 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? "Memproses..." : `Setujui ${reqPlan.label}`}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "REJECT_RENEWAL", p.name)}
                      className="py-2 px-3 rounded-control border border-status-cancelled/35 text-status-cancelled hover:bg-status-cancelled/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Antrean Penghapusan Permanen (Putus Kontrak / Habis > 1 Bulan) */}
      {deletionQueue.length > 0 && (
        <div className="rounded-panel border border-status-cancelled/40 bg-surface p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-line">
            <h2 className="text-base font-bold text-status-cancelled">
              Persetujuan Penghapusan Mitra ({deletionQueue.length})
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Daftar mitra yang memutus kontrak secara sadar atau tidak memperpanjang melewati 1 bulan setelah masa langganan habis. Penghapusan web &amp; database menunggu konfirmasi Anda.
            </p>
          </div>

          <div className="space-y-3">
            {deletionQueue.map((p) => {
              const isBusy = busyId === p.id;
              return (
                <div
                  key={`del-${p.id}`}
                  className="p-4 rounded-panel border border-line bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-status-cancelled/10 text-status-cancelled border border-status-cancelled/30">
                      {p.deletionStatus === "CONTRACT_TERMINATED" ||
                      p.subscriptionStatus === "TERMINATION_REQUESTED"
                        ? "Mitra Memutus Kontrak"
                        : "Kedaluwarsa >= 30 Hari (1 Bulan)"}
                    </span>
                    <h3 className="text-sm font-bold text-foreground mt-1.5">
                      {p.name} ·{" "}
                      <span className="text-xs font-medium text-muted">
                        ({getRateCardPlan(p.subscriptionPlan).label})
                      </span>
                    </h3>
                    <p className="text-xs text-muted">
                      Kota: {p.city} · Admin: {p.adminEmail ?? "-"} · Berakhir {p.subscriptionExpiresAt?.slice(0, 10) ?? "-"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "CANCEL_DELETION", p.name, "1_MONTH")}
                      className="px-3.5 py-2 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground cursor-pointer disabled:opacity-50"
                    >
                      Pulihkan 1 Bulan
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(p.id, "APPROVE_DELETE", p.name)}
                      className="px-3.5 py-2 rounded-control bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? "Menghapus..." : "Setujui Hapus Permanen"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Tabel Kelola Masa Langganan Mitra */}
      <div className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-line">
          <h2 className="text-base font-bold text-foreground">
            Kontrol Rate Card &amp; Masa Langganan Mitra ({approvedPartners.length})
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Pantau paket aktif, sisa hari, penangguhan otomatis, dan perpanjangan manual oleh Super Admin.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-line text-muted font-semibold">
                <th className="py-2.5 px-3">Mitra Workspace</th>
                <th className="py-2.5 px-3">Paket Rate Card</th>
                <th className="py-2.5 px-3">Batas Aktif</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Kelola Paket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {approvedPartners.map((p) => {
                const plan = getRateCardPlan(p.subscriptionPlan);
                const selectedExtendPlan = extendPlanByOrg[p.id] ?? p.subscriptionPlan;
                const isBusy = busyId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-surface-muted/40 transition-colors">
                    <td className="py-3 px-3">
                      <span className="font-bold text-foreground block">{p.name}</span>
                      <span className="text-[11px] text-muted">{p.adminEmail}</span>
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <span className="font-semibold text-foreground block">{plan.label}</span>
                      <span className="text-[11px] text-muted font-mono">
                        Rp {plan.monthlyRate.toLocaleString("id-ID")}/bln
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums">
                      <span className="text-foreground block">
                        {p.subscriptionExpiresAt ? p.subscriptionExpiresAt.slice(0, 10) : "-"}
                      </span>
                      <span className="text-[11px] text-muted">
                        {p.daysRemaining !== null
                          ? p.daysRemaining > 0
                            ? `${p.daysRemaining} hari tersisa`
                            : `Lewat ${p.daysExpired} hari`
                          : "-"}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {p.subscriptionStatus === "EXPIRING_SOON" ? (
                        <span className="px-2 py-0.5 rounded-control bg-status-expired/15 text-status-expired border border-status-expired/30 font-semibold">
                          H-7 Akan Habis
                        </span>
                      ) : p.subscriptionStatus === "SUSPENDED" ? (
                        <span className="px-2 py-0.5 rounded-control bg-status-cancelled/10 text-status-cancelled border border-status-cancelled/30 font-semibold">
                          Ditangguhkan
                        </span>
                      ) : p.subscriptionStatus === "TERMINATION_REQUESTED" ||
                        p.subscriptionStatus === "PENDING_DELETION" ? (
                        <span className="px-2 py-0.5 rounded-control bg-status-cancelled/15 text-status-cancelled border border-status-cancelled/35 font-semibold">
                          Antrean Hapus
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-control bg-status-done/10 text-status-done border border-status-done/30 font-semibold">
                          Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <select
                          aria-label={`Pilih paket perpanjangan untuk ${p.name}`}
                          value={selectedExtendPlan}
                          onChange={(e) =>
                            setExtendPlanByOrg((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="px-2 py-1 rounded-control border border-line bg-background text-xs text-foreground"
                        >
                          {RATE_CARD_PLANS.map((rp) => (
                            <option key={rp.id} value={rp.id}>
                              {rp.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(p.id, "EXTEND", p.name, selectedExtendPlan)}
                          className="px-2.5 py-1 rounded-control bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Perpanjang
                        </button>
                        {p.subscriptionStatus === "SUSPENDED" ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(p.id, "UNSUSPEND", p.name)}
                            className="px-2.5 py-1 rounded-control border border-status-done/40 text-status-done hover:bg-status-done/10 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Aktifkan Lagi
                          </button>
                        ) : (
                          p.deletionStatus === "NONE" &&
                          p.subscriptionStatus !== "TERMINATION_REQUESTED" &&
                          p.subscriptionStatus !== "PENDING_DELETION" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => runAction(p.id, "SUSPEND", p.name)}
                              className="px-2.5 py-1 rounded-control border border-status-cancelled/35 text-status-cancelled hover:bg-status-cancelled/10 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Tangguhkan
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(p.id, "APPROVE_DELETE", p.name)}
                          className="px-2.5 py-1 rounded-control bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 text-white font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? "Menghapus..." : "Hapus Mitra"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
