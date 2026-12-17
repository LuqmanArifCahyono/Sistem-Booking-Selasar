"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RATE_CARD_PLANS, type SubscriptionPlanId } from "@/lib/rate-cards";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { DEFAULT_AMENITY_PRESETS, DEFAULT_VIBE_PRESETS } from "@/lib/mitra-profile";
import { buildSuperAdminWhatsAppUrl } from "@/lib/superadmin-contact";

const PARTNER_CITY_OPTIONS = [
  "Surabaya",
  "Sidoarjo",
  "Mojokerto",
  "Malang",
  "Gresik",
  "Pasuruan",
  "Lamongan",
];

const BENEFIT_PILLARS = [
  {
    code: "01",
    title: "Booking 24/7 Otomatis Tanpa Balas Chat Manual",
    desc: "Kalender ketersediaan real-time mengunci slot sewa per jam secara instan dan mencegah bentrok jadwal tanpa perlu staf admin mengetik satu per satu di WhatsApp.",
  },
  {
    code: "02",
    title: "Tambahan Omzet dari Menu Kafe & Paket Rombongan",
    desc: "Setiap penyewa ruang langsung ditawari menu makanan, minuman, serta paket bundling kelompok saat checkout sehingga nilai transaksi per sesi meningkat.",
  },
  {
    code: "03",
    title: "Bagi Hasil 90% Transparan & Laporan Grafik Lengkap",
    desc: "Pantau pendapatan kotor, hak bersih 90%, dan performa tiap ruangan lengkap dengan grafik interaktif yang dapat diunduh harian, mingguan, bulanan, maupun tahunan.",
  },
  {
    code: "04",
    title: "Eksposur ke Komunitas Mahasiswa & Startup Surabaya",
    desc: "Tempat Anda langsung tampil di katalog pencarian VeteranSpace, halaman Veteran Wrapped, serta kalender jadwal terpadu di seluruh ekosistem Surabaya.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "Langkah 1",
    title: "Isi Profil Mitra & Pilih Rate Card",
    desc: "Lengkapi identitas tempat, ruangan pertama yang disewakan, akun admin pengelola, dan durasi paket langganan 1–12 bulan.",
  },
  {
    step: "Langkah 2",
    title: "Verifikasi & Approval Super Admin",
    desc: "Tim Super Admin VeteranSpace meninjau kelayakan lokasi dan mengaktifkan akun serta halaman mitra Anda.",
  },
  {
    step: "Langkah 3",
    title: "Tayang & Terima Reservasi Langsung",
    desc: "Workspace langsung muncul di katalog utama. Anda bisa menambah ruangan, menu kafe, dan memantau grafik pendapatan di Panel Mitra.",
  },
];

export function PartnerRegisterClient() {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>("6_MONTHS");
  const [workspaceName, setWorkspaceName] = useState("");
  const [shortName, setShortName] = useState("");
  const [category, setCategory] = useState("STUDY_CAFE");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Surabaya");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [vibeTags, setVibeTags] = useState<string[]>([
    "Skripsi & Deep Work",
    "Rapat Tim Kecil",
    "Kerja Remote / WFA",
  ]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [buildingAmenities, setBuildingAmenities] = useState<string[]>([
    "WiFi High-Speed 300 Mbps",
    "Stopkontak di Setiap Meja",
    "AC Sentral & Ventilasi Baik",
  ]);

  const [roomName, setRoomName] = useState("");
  const [roomType, setRoomType] = useState("MEETING_ROOM");
  const [roomCapacity, setRoomCapacity] = useState("8");
  const [roomPricePerHour, setRoomPricePerHour] = useState("75000");

  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    name: string;
    adminEmail: string;
    planLabel: string;
  } | null>(null);
  // Panel konfirmasi berada jauh di bawah formulir. Tanpa dipindahkan ke
  // viewport, pengguna melihat halaman yang tampak tidak berubah setelah
  // menekan "Kirim" dan cenderung mengirim ulang pengajuan.
  const successRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!submittedInfo) return;
    const node = successRef.current;
    if (!node) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
    // Pindahkan fokus agar pembaca layar langsung mengumumkan hasilnya.
    node.focus({ preventScroll: true });
  }, [submittedInfo]);

  const activePlan =
    RATE_CARD_PLANS.find((p) => p.id === selectedPlan) ?? RATE_CARD_PLANS[2];

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/partners/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceName,
          shortName,
          category,
          address,
          city,
          description,
          imageUrl,
          vibeTags,
          buildingAmenities,
          roomName,
          roomType,
          roomCapacity: Number(roomCapacity),
          roomPricePerHour: Number(roomPricePerHour),
          subscriptionPlan: selectedPlan,
          adminName,
          adminEmail,
          adminPhone,
          adminPassword,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json?.error ?? "Gagal mengirim pendaftaran mitra. Periksa kembali isian Anda.");
        setIsSubmitting(false);
        return;
      }

      setSubmittedInfo({
        name: json.data.name,
        adminEmail: json.data.adminEmail,
        planLabel: activePlan.label,
      });
    } catch {
      setError("Gagal menghubungi server. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex-1">
      {/* Hero Pengajuan Mitra (Tanpa Garis & Margin Sama dengan Navbar) */}
      <section className="py-10 sm:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1340px] px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center rounded-[28px] bg-surface p-6 sm:p-10 lg:p-12 shadow-[0_12px_36px_rgba(0,0,0,0.06)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.4)]">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFBA00]/20 text-[#1C1C1C] dark:text-[#FFBA00] text-xs font-semibold uppercase tracking-wider">
                Kemitraan Resmi VeteranSpace
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold text-foreground tracking-tight leading-[1.1] text-balance">
                Jadikan cafe, studio, atau ruang kerja Anda mesin booking otomatis
              </h1>
              <p className="text-base text-muted max-w-[60ch] leading-relaxed">
                Bergabung bersama mitra workspace terkurasi. Dapatkan sistem reservasi real-time, kasir pemesanan menu F&amp;B rombongan, dan laporan keuangan bergrafik yang siap diunduh kapan saja.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#form-mitra"
                  className="inline-flex min-h-12 items-center justify-center px-6 py-3 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground font-semibold text-sm shadow-[0_8px_20px_rgba(0,0,0,0.16)] transition-all hover:-translate-y-0.5 dark:shadow-[0_8px_20px_rgba(255,186,0,0.2)]"
                >
                  Daftarkan Tempat Anda Sekarang
                </a>
                <a
                  href="#rate-card"
                  className="inline-flex min-h-12 items-center justify-center px-6 py-3 rounded-full bg-surface-muted hover:bg-[#8A8A8A]/18 text-foreground font-semibold text-sm transition-colors"
                >
                  Lihat Rate Card Langganan
                </a>
              </div>
            </div>

            {/* Ringkasan Ekosistem Mitra (Tanpa Garis) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="pb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#FFBA00] dark:text-[#FFBA00]">
                  Skema Kerja Sama Mitra
                </span>
                <h2 className="text-xl font-bold text-foreground mt-1">
                  Transparan &amp; Menguntungkan Pengelola
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-3.5 rounded-2xl bg-[#F0F0F0] dark:bg-[#2A2A2A]">
                  <div className="text-2xl font-bold font-mono text-[#8A8A8A] dark:text-[#FFBA00]">90%</div>
                  <div className="text-xs text-muted mt-0.5">Hak Bersih Pemilik Mitra</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F0F0F0] dark:bg-[#2A2A2A]">
                  <div className="text-2xl font-bold font-mono text-foreground">10%</div>
                  <div className="text-xs text-muted mt-0.5">Komisi Sistem per Transaksi</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F0F0F0] dark:bg-[#2A2A2A]">
                  <div className="text-xl font-bold font-mono text-[#FFBA00] dark:text-[#FFBA00]">
                    Rp 175rb
                  </div>
                  <div className="text-xs text-muted mt-0.5">Mulai per bulan (Paket 1 Thn)</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F0F0F0] dark:bg-[#2A2A2A]">
                  <div className="text-xl font-bold font-mono text-foreground">H-7</div>
                  <div className="text-xs text-muted mt-0.5">Notifikasi Batas Langganan</div>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed pt-1">
                Semua mitra baru melalui proses tinjauan singkat oleh Super Admin VeteranSpace untuk menjaga kualitas katalog bagi pengguna.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Alasan & Benefit Bermitra (Tanpa Garis & Margin Sama dengan Navbar) */}
      <section className="mx-auto w-full max-w-[1340px] px-4 sm:px-8 py-10 space-y-10">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#FFBA00] dark:text-[#FFBA00]">
            Mengapa VeteranSpace?
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mt-1">
            Keunggulan Operasional untuk Mitra Ruang Kerja
          </h2>
          <p className="text-sm text-muted mt-2 leading-relaxed">
            Dibanding mencatat jadwal di spreadsheet atau membalas pesan satu per satu, VeteranSpace menyatukan reservasi, katalog menu, dan akuntansi dalam satu dasbor.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {BENEFIT_PILLARS.map((item) => (
            <div
              key={item.code}
              className="p-6 rounded-[22px] bg-surface shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)] flex items-start gap-4"
            >
              <span className="w-10 h-10 rounded-2xl bg-[#FFBA00]/20 text-[#1C1C1C] dark:text-[#FFBA00] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                {item.code}
              </span>
              <div>
                <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                <p className="text-sm text-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Alur Aktivasi (Timeline) */}
        <div className="rounded-[24px] bg-surface p-6 sm:p-8 shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
                  <h3 className="text-center text-sm font-bold uppercase tracking-wider text-muted mb-6">
                                      Alur Bergabung Menjadi Mitra VeteranSpace
                                    </h3>
                  <div className="relative grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 md:gap-4">
                    <div aria-hidden="true" className="absolute left-[16.66%] right-[16.66%] top-5 hidden border-t-2 border-dashed border-[#CCCCCC] dark:border-[#3A3A3A] md:block" />
                    {WORKFLOW_STEPS.map((w) => (
                      <div key={w.step} className="relative flex h-full flex-col items-center gap-4">
                        <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFBA00] text-sm font-bold text-[#1C1C1C] shadow-[0_0_0_5px_rgba(255,186,0,0.16),0_0_22px_rgba(255,186,0,0.55)] dark:bg-[#FFBA00] dark:text-[#242424] dark:shadow-[0_0_0_5px_rgba(255,186,0,0.18),0_0_26px_rgba(255,186,0,0.7)]">
                          {w.step.replace("Langkah ", "")}
                        </div>
                        <div className="flex w-full flex-1 flex-col justify-center rounded-2xl bg-[#F0F0F0] p-5 space-y-1.5 text-center dark:bg-[#2A2A2A]">
                                                  <p className="text-sm font-bold text-foreground">{w.title}</p>
                                                  <p className="text-xs text-muted leading-relaxed">{w.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
      </section>

      {/* Rate Card Pilihan Langganan (Tanpa Garis & Margin Sama dengan Navbar) */}
      <section id="rate-card" className="py-10">
        <div className="mx-auto w-full max-w-[1340px] px-4 sm:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FFBA00] dark:text-[#FFBA00]">
                Rate Card Kemitraan
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight mt-1">
                Pilih Paket Langganan Mitra
              </h2>
              <p className="text-sm text-muted mt-1.5 max-w-[65ch]">
                Pilih durasi kerja sama fleksibel mulai dari 1 bulan hingga 1 tahun. Masa aktif dihitung sejak akun mitra disetujui oleh Super Admin.
              </p>
            </div>
            <span className="text-xs text-muted">
              Paket dipilih: <strong className="text-foreground">{activePlan.label}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {RATE_CARD_PLANS.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlan(plan.id)}
                  className={`group relative text-left p-5 rounded-[22px] flex flex-col justify-between gap-5 transition-all cursor-pointer ${plan.highlight ? "hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(255,186,0,0.24)]" : "hover:-translate-y-0.5"} ${
                    isSelected
                                                                                  ? "bg-[#1C1C1C] text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
                                                                                  : "bg-surface shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-3 left-4 rounded-r-full rounded-tl-full bg-[#FFBA00] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1C1C1C] shadow-md">
                      Pilihan Favorit
                    </span>
                  )}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-bold ${isSelected ? "text-white" : "text-foreground"}`}>{plan.label}</span>
                      {plan.discountLabel && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFBA00] text-[#1C1C1C]">
                          {plan.discountLabel}
                        </span>
                      )}
                    </div>

                    <div className="tabular-nums">
                      <div className={`text-2xl font-bold font-mono ${isSelected ? "text-white" : "text-foreground"}`}>
                                              Rp {plan.monthlyRate.toLocaleString("id-ID")}
                                              <span className={`text-xs font-sans font-normal ${isSelected ? "text-white/70" : "text-muted"}`}> /bulan</span>
                                            </div>
                                            <p className={`text-xs mt-0.5 font-mono ${isSelected ? "text-white/70" : "text-muted"}`}>
                        Total tagihan: Rp {plan.totalPrice.toLocaleString("id-ID")} ({plan.durationMonths} bln)
                      </p>
                    </div>

                    <p className={`text-xs leading-relaxed ${isSelected ? "text-white/75" : "text-muted"}`}>{plan.summary}</p>

                    <ul className={`space-y-1.5 pt-2 text-xs ${isSelected ? "text-white" : "text-foreground/90"}`}>
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <span className="text-[#FFBA00] font-bold shrink-0">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`w-full py-2.5 rounded-full text-center text-xs font-semibold transition-colors ${
                      isSelected
                        ? "bg-[#FFBA00] text-[#1C1C1C]"
                        : "bg-surface-muted text-foreground"
                    }`}
                  >
                    {isSelected ? "Dipilih untuk Pendaftaran" : "Pilih Paket Ini"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Formulir Pendaftaran Mitra Baru (Tanpa Garis & Margin Sama dengan Navbar) */}
      <section id="form-mitra" className="mx-auto w-full max-w-[1340px] px-4 sm:px-8 py-12">
        {submittedInfo ? (
          <div
            ref={successRef}
            role="status"
            aria-live="polite"
            tabIndex={-1}
            className="p-8 rounded-[24px] bg-surface shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] text-center space-y-5 focus:outline-none"
          >
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#8A8A8A]/18 text-[#1C1C1C] dark:text-[#FFBA00] text-xs font-semibold uppercase tracking-wider">
              Pengajuan Mitra Diterima
            </span>
            <h2 className="text-2xl font-bold text-foreground">
              {submittedInfo.name} Sedang Menunggu Persetujuan Super Admin
            </h2>
            <p className="text-sm text-muted max-w-xl mx-auto leading-relaxed">
              Pendaftaran paket <strong className="text-foreground">{submittedInfo.planLabel}</strong> dengan akun pengelola{" "}
              <strong className="font-mono text-foreground">{submittedInfo.adminEmail}</strong> telah masuk ke antrean peninjauan Super Admin VeteranSpace. Setelah disetujui, halaman mitra akan langsung aktif di web utama.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {(() => {
                const waHref = buildSuperAdminWhatsAppUrl(
                  `Halo Super Admin VeteranSpace, kami baru mendaftarkan mitra "${submittedInfo.name}" (${submittedInfo.planLabel}, email admin: ${submittedInfo.adminEmail}). Mohon bantuannya untuk peninjauan & persetujuan.`,
                );
                return waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-full bg-status-done hover:opacity-90 text-white text-xs font-bold transition-opacity"
                  >
                    Chat WhatsApp Super Admin
                  </a>
                ) : (
                  <span className="px-4 py-2.5 rounded-full border border-line bg-surface-muted text-xs text-muted">
                    WhatsApp Super Admin segera tersedia untuk konfirmasi cepat
                  </span>
                );
              })()}
              <Link
                href="/"
                className="px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors"
              >
                Kembali ke Halaman Utama
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedInfo(null);
                  setWorkspaceName("");
                  setShortName("");
                  setAdminEmail("");
                }}
                className="px-5 py-2.5 rounded-full bg-surface-muted hover:bg-[#8A8A8A]/18 text-foreground text-xs font-semibold cursor-pointer"
              >
                Daftarkan Lokasi Lain
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-[26px] bg-surface p-6 sm:p-8 lg:p-10 shadow-[0_12px_36px_rgba(0,0,0,0.07)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.4)] space-y-8"
          >
            <div className="pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  Formulir Pendaftaran Mitra Baru
                </h2>
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Pengajuan akan ditinjau dan disetujui oleh Super Admin sebelum tayang di VeteranSpace.
                </p>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-[#FFBA00]/20 text-xs font-semibold text-[#1C1C1C] dark:text-[#FFBA00] shrink-0 tabular-nums">
                {activePlan.label} · Rp {activePlan.totalPrice.toLocaleString("id-ID")}
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-status-cancelled/15 text-status-cancelled text-xs font-medium"
              >
                {error}
              </div>
            )}

            {/* Bagian 1: Identitas Workspace */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-foreground">1. Profil Tempat / Workspace</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mitra-name" className="block text-xs font-semibold text-foreground mb-1.5">
                    Nama Lengkap Workspace *
                  </label>
                  <input
                    id="mitra-name"
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Misal: Ruang Seduh Coworking Space"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="mitra-short" className="block text-xs font-semibold text-foreground mb-1.5">
                    Nama Singkat (Badge / URL) *
                  </label>
                  <input
                    id="mitra-short"
                    type="text"
                    required
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Misal: Ruang Seduh"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="mitra-cat" className="block text-xs font-semibold text-foreground mb-1.5">
                    Kategori Tempat
                  </label>
                  <div className="relative">
                    <select
                      id="mitra-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full appearance-none rounded-2xl bg-surface-muted pl-4 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                    >
                      <option value="STUDY_CAFE">Study Cafe</option>
                      <option value="COWORKING">Coworking Space</option>
                      <option value="CREATIVE_HUB">Creative Hub &amp; Studio</option>
                      <option value="EXECUTIVE_LOUNGE">Executive Lounge</option>
                    </select>
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                <div>
                  <label htmlFor="mitra-city" className="block text-xs font-semibold text-foreground mb-1.5">
                    Pilih Area (Kota) *
                  </label>
                  <div className="relative">
                    <select
                      id="mitra-city"
                      value={PARTNER_CITY_OPTIONS.includes(city) ? city : "__OTHER__"}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "__OTHER__") {
                          setCity("");
                        } else {
                          setCity(val);
                        }
                      }}
                      className="w-full appearance-none rounded-2xl bg-surface-muted pl-4 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                    >
                      {PARTNER_CITY_OPTIONS.map((optCity) => (
                        <option key={optCity} value={optCity}>
                          {optCity}
                        </option>
                      ))}
                      <option value="__OTHER__">Kota Lainnya...</option>
                    </select>
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                  {!PARTNER_CITY_OPTIONS.includes(city) && (
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Ketik nama kota, mis. Gresik"
                      aria-label="Nama kota lainnya"
                      className="mt-2 w-full rounded-2xl bg-surface-muted px-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  )}
                </div>
                <div>
                  <label htmlFor="mitra-address" className="block text-xs font-semibold text-foreground mb-1.5">
                    Alamat Jalan *
                  </label>
                  <input
                    id="mitra-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jl. Raya Rungkut Madya No. 12"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mitra-desc" className="block text-xs font-semibold text-foreground mb-1.5">
                  Deskripsi Keunggulan Tempat *
                </label>
                <textarea
                  id="mitra-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan fasilitas unggulan, suasana ruangan, kecepatan Wi-Fi, dan daya tarik tempat Anda untuk penyewa."
                  className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                />
              </div>

              <ImageUploadField
                label="Foto Banner Tempat (Opsional)"
                value={imageUrl}
                onChange={setImageUrl}
                previewShape="cover"
                uploadContext="partner_registration"
                placeholder="Unggah dari perangkat atau tempel URL foto tempat"
              />

              {/* Tag Spesial & Fasilitas Umum (Panel Tentang) */}
              <div className="rounded-2xl border border-line bg-background p-4 sm:p-5 space-y-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Tag Spesial &amp; Suasana Tempat (Panel Tentang)
                  </h4>
                  <p className="text-[11px] text-muted mt-0.5">
                    Pilih karakter &amp; fasilitas tempat agar langsung tampil di tab Tentang setelah disetujui Super Admin.
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-foreground">
                    Cocok Untuk / Tag Spesial ({vibeTags.length}/12)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[...new Set([...DEFAULT_VIBE_PRESETS, ...vibeTags])].map((tag) => {
                      const active = vibeTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setVibeTags((prev) =>
                              prev.includes(tag)
                                ? prev.filter((item) => item !== tag)
                                : prev.length < 12
                                  ? [...prev, tag]
                                  : prev,
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#FFBA00] border-[#FFBA00] text-[#1C1C1C]"
                              : "bg-surface border-line text-muted hover:text-foreground"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex w-full flex-nowrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const val = customTagInput.trim();
                          if (val && !vibeTags.includes(val) && vibeTags.length < 12) {
                            setVibeTags((prev) => [...prev, val]);
                            setCustomTagInput("");
                          }
                        }
                      }}
                      placeholder="Tambah tag spesial lain, mis. Outdoor Rooftop..."
                      className="flex-1 min-w-0 rounded-xl bg-surface-muted px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = customTagInput.trim();
                        if (val && !vibeTags.includes(val) && vibeTags.length < 12) {
                          setVibeTags((prev) => [...prev, val]);
                          setCustomTagInput("");
                        }
                      }}
                      className="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-2 rounded-xl border border-line bg-surface hover:bg-accent hover:text-accent-foreground text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Tambah Tag
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <span className="block text-xs font-semibold text-foreground">
                    Fasilitas Gedung &amp; Area Publik
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {DEFAULT_AMENITY_PRESETS.map((item) => {
                      const active = buildingAmenities.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            setBuildingAmenities((prev) =>
                              prev.includes(item)
                                ? prev.filter((a) => a !== item)
                                : prev.length < 16
                                  ? [...prev, item]
                                  : prev,
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-foreground border-foreground text-background"
                              : "bg-surface border-line text-muted hover:text-foreground"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Bagian 2: Ruangan Pertama */}
            <div className="space-y-4 pt-3">
              <h3 className="text-sm font-bold text-foreground">
                2. Ruangan Pertama yang Disewakan
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="room-name" className="block text-xs font-semibold text-foreground mb-1.5">
                    Nama Ruangan *
                  </label>
                  <input
                    id="room-name"
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Meeting Room A"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="room-type" className="block text-xs font-semibold text-foreground mb-1.5">
                    Tipe Ruangan
                  </label>
                  <div className="relative">
                    <select
                      id="room-type"
                      value={roomType}
                      onChange={(e) => setRoomType(e.target.value)}
                      className="w-full appearance-none rounded-2xl bg-surface-muted pl-4 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                    >
                      <option value="MEETING_ROOM">Meeting Room</option>
                      <option value="POD">Focus Pod</option>
                      <option value="STUDIO">Studio</option>
                      <option value="EVENT_SPACE">Event Hall</option>
                    </select>
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                <div>
                  <label htmlFor="room-cap" className="block text-xs font-semibold text-foreground mb-1.5">
                    Kapasitas (Org) *
                  </label>
                  <input
                    id="room-cap"
                    type="number"
                    min={1}
                    required
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(e.target.value)}
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="room-price" className="block text-xs font-semibold text-foreground mb-1.5">
                    Tarif / Jam (Rp) *
                  </label>
                  <input
                    id="room-price"
                    type="number"
                    min={0}
                    step={5000}
                    required
                    value={roomPricePerHour}
                    onChange={(e) => setRoomPricePerHour(e.target.value)}
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>
            </div>

            {/* Bagian 3: Akun Admin Mitra */}
            <div className="space-y-4 pt-3">
              <h3 className="text-sm font-bold text-foreground">
                3. Akun Pengelola Panel Mitra
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-foreground mb-1.5">
                    Nama Lengkap Pengelola *
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Nama pemilik atau manajer"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="admin-phone" className="block text-xs font-semibold text-foreground mb-1.5">
                    No. WhatsApp Resmi *
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    required
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-foreground mb-1.5">
                    Email Login Admin Mitra *
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="pengelola@workspaceanda.id"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-semibold text-foreground mb-1.5">
                    Kata Sandi Login (min. 8 karakter) *
                  </label>
                  <PasswordInput
                    id="admin-pass"
                    minLength={8}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-2xl bg-surface-muted px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-muted max-w-md leading-relaxed">
                Paket dipilih: <strong className="text-foreground">{activePlan.label}</strong> (Rp{" "}
                {activePlan.totalPrice.toLocaleString("id-ID")}). Akun aktif setelah mendapat persetujuan Super Admin.
              </p>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-sm shadow-[0_8px_20px_rgba(255,186,0,0.22)] transition-all disabled:opacity-60 cursor-pointer shrink-0"
              >
                {isSubmitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Mitra"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
