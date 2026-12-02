"use client";

import React, { useState } from "react";
import Link from "next/link";
import { RATE_CARD_PLANS, type SubscriptionPlanId } from "@/lib/rate-cards";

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
      {/* Hero Pengajuan Mitra */}
      <section className="border-b border-line bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-block px-3 py-1 rounded-control bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold uppercase tracking-wider">
                Kemitraan Resmi VeteranSpace Surabaya
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold text-foreground tracking-tight leading-[1.1] text-balance">
                Jadikan cafe, studio, atau ruang kerja Anda mesin booking otomatis
              </h1>
              <p className="text-base text-muted max-w-[60ch] leading-relaxed">
                Bergabung bersama mitra workspace terkurasi di Surabaya. Dapatkan sistem reservasi real-time, kasir pemesanan menu F&amp;B rombongan, dan laporan keuangan bergrafik yang siap diunduh kapan saja.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#form-mitra"
                  className="inline-flex min-h-12 items-center justify-center px-6 py-3 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
                >
                  Daftarkan Tempat Anda Sekarang
                </a>
                <a
                  href="#rate-card"
                  className="inline-flex min-h-12 items-center justify-center px-6 py-3 rounded-control border border-line bg-background hover:bg-surface-muted text-foreground font-semibold text-sm transition-colors"
                >
                  Lihat Rate Card Langganan
                </a>
              </div>
            </div>

            {/* Ringkasan Ekosistem Mitra */}
            <div className="lg:col-span-5 rounded-panel border border-line bg-background p-6 space-y-4">
              <div className="border-b border-line pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Skema Kerja Sama Mitra
                </span>
                <h2 className="text-xl font-bold text-foreground mt-1">
                  Transparan &amp; Menguntungkan Pengelola
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-3.5 rounded-control bg-surface border border-line">
                  <div className="text-2xl font-bold font-mono text-status-done">90%</div>
                  <div className="text-xs text-muted mt-0.5">Hak Bersih Pemilik Mitra</div>
                </div>
                <div className="p-3.5 rounded-control bg-surface border border-line">
                  <div className="text-2xl font-bold font-mono text-foreground">10%</div>
                  <div className="text-xs text-muted mt-0.5">Komisi Sistem per Transaksi</div>
                </div>
                <div className="p-3.5 rounded-control bg-surface border border-line">
                  <div className="text-xl font-bold font-mono text-amber-700 dark:text-amber-400">
                    Rp 175rb
                  </div>
                  <div className="text-xs text-muted mt-0.5">Mulai per bulan (Paket 1 Thn)</div>
                </div>
                <div className="p-3.5 rounded-control bg-surface border border-line">
                  <div className="text-xl font-bold font-mono text-foreground">H-7</div>
                  <div className="text-xs text-muted mt-0.5">Notifikasi Batas Langganan</div>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed pt-1">
                Semua mitra baru melalui proses tinjauan singkat oleh Super Admin VeteranSpace untuk menjaga kualitas katalog bagi pengguna di Surabaya.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Alasan & Benefit Bermitra */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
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
              className="p-6 rounded-panel border border-line bg-surface flex items-start gap-4"
            >
              <span className="w-10 h-10 rounded-control bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-mono font-bold text-sm flex items-center justify-center shrink-0">
                {item.code}
              </span>
              <div>
                <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                <p className="text-sm text-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Alur Aktivasi */}
        <div className="rounded-panel border border-line bg-surface p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted mb-4">
            Alur Bergabung Menjadi Mitra VeteranSpace
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.step} className="p-4 rounded-control bg-background border border-line space-y-1.5">
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 block">
                  {w.step}
                </span>
                <p className="text-sm font-bold text-foreground">{w.title}</p>
                <p className="text-xs text-muted leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rate Card Pilihan Langganan */}
      <section id="rate-card" className="border-y border-line bg-surface py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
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
                  className={`text-left p-5 rounded-panel border flex flex-col justify-between gap-5 transition-colors cursor-pointer ${
                    isSelected
                      ? "border-amber-500 bg-amber-500/10"
                      : "border-line bg-background hover:border-amber-500/45"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">{plan.label}</span>
                      {plan.discountLabel && (
                        <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-amber-500 text-slate-950">
                          {plan.discountLabel}
                        </span>
                      )}
                    </div>

                    <div className="tabular-nums">
                      <div className="text-2xl font-bold font-mono text-foreground">
                        Rp {plan.monthlyRate.toLocaleString("id-ID")}
                        <span className="text-xs font-sans font-normal text-muted"> /bulan</span>
                      </div>
                      <p className="text-xs text-muted mt-0.5 font-mono">
                        Total tagihan: Rp {plan.totalPrice.toLocaleString("id-ID")} ({plan.durationMonths} bln)
                      </p>
                    </div>

                    <p className="text-xs text-muted leading-relaxed">{plan.summary}</p>

                    <ul className="space-y-1.5 pt-2 border-t border-line text-xs text-foreground/90">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <span className="text-status-done font-bold shrink-0">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`w-full py-2 rounded-control text-center text-xs font-semibold border transition-colors ${
                      isSelected
                        ? "bg-amber-500 border-amber-500 text-slate-950"
                        : "bg-surface border-line text-foreground"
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

      {/* Formulir Pendaftaran Mitra Baru */}
      <section id="form-mitra" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {submittedInfo ? (
          <div className="p-8 rounded-panel border border-status-done/40 bg-surface text-center space-y-5">
            <span className="inline-block px-3 py-1 rounded-control bg-status-done/15 text-status-done border border-status-done/30 text-xs font-semibold uppercase tracking-wider">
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
              <Link
                href="/"
                className="px-5 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors"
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
                className="px-5 py-2.5 rounded-control border border-line bg-background hover:bg-surface-muted text-foreground text-xs font-semibold cursor-pointer"
              >
                Daftarkan Lokasi Lain
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-panel border border-line bg-surface p-6 sm:p-8 space-y-7"
          >
            <div className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  Formulir Pendaftaran Mitra Baru
                </h2>
                <p className="text-xs sm:text-sm text-muted mt-1">
                  Pengajuan akan ditinjau dan disetujui oleh Super Admin sebelum tayang di VeteranSpace.
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-control bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0 tabular-nums">
                {activePlan.label} · Rp {activePlan.totalPrice.toLocaleString("id-ID")}
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-control bg-status-cancelled/10 border border-status-cancelled/30 text-status-cancelled text-xs font-medium"
              >
                {error}
              </div>
            )}

            {/* Bagian 1: Identitas Workspace */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-foreground">1. Profil Tempat / Workspace</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mitra-name" className="block text-xs font-semibold text-foreground mb-1">
                    Nama Lengkap Workspace *
                  </label>
                  <input
                    id="mitra-name"
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Misal: Ruang Seduh Coworking Space"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="mitra-short" className="block text-xs font-semibold text-foreground mb-1">
                    Nama Singkat (Badge / URL) *
                  </label>
                  <input
                    id="mitra-short"
                    type="text"
                    required
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Misal: Ruang Seduh"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="mitra-cat" className="block text-xs font-semibold text-foreground mb-1">
                    Kategori Tempat
                  </label>
                  <select
                    id="mitra-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  >
                    <option value="STUDY_CAFE">Study Cafe</option>
                    <option value="COWORKING">Coworking Space</option>
                    <option value="CREATIVE_HUB">Creative Hub &amp; Studio</option>
                    <option value="EXECUTIVE_LOUNGE">Executive Lounge</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="mitra-city" className="block text-xs font-semibold text-foreground mb-1">
                    Kota
                  </label>
                  <input
                    id="mitra-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="mitra-address" className="block text-xs font-semibold text-foreground mb-1">
                    Alamat Jalan *
                  </label>
                  <input
                    id="mitra-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jl. Raya Rungkut Madya No. 12"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mitra-desc" className="block text-xs font-semibold text-foreground mb-1">
                  Deskripsi Keunggulan Tempat *
                </label>
                <textarea
                  id="mitra-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan fasilitas unggulan, suasana ruangan, kecepatan Wi-Fi, dan daya tarik tempat Anda untuk penyewa."
                  className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label htmlFor="mitra-img" className="block text-xs font-semibold text-foreground mb-1">
                  URL Foto Banner Tempat (Opsional)
                </label>
                <input
                  id="mitra-img"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Bagian 2: Ruangan Pertama */}
            <div className="space-y-4 pt-5 border-t border-line">
              <h3 className="text-sm font-bold text-foreground">
                2. Ruangan Pertama yang Disewakan
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="room-name" className="block text-xs font-semibold text-foreground mb-1">
                    Nama Ruangan *
                  </label>
                  <input
                    id="room-name"
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Meeting Room A"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="room-type" className="block text-xs font-semibold text-foreground mb-1">
                    Tipe Ruangan
                  </label>
                  <select
                    id="room-type"
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  >
                    <option value="MEETING_ROOM">Meeting Room</option>
                    <option value="POD">Focus Pod</option>
                    <option value="STUDIO">Studio</option>
                    <option value="EVENT_SPACE">Event Hall</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="room-cap" className="block text-xs font-semibold text-foreground mb-1">
                    Kapasitas (Org) *
                  </label>
                  <input
                    id="room-cap"
                    type="number"
                    min={1}
                    required
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(e.target.value)}
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="room-price" className="block text-xs font-semibold text-foreground mb-1">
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
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            {/* Bagian 3: Akun Admin Mitra */}
            <div className="space-y-4 pt-5 border-t border-line">
              <h3 className="text-sm font-bold text-foreground">
                3. Akun Pengelola Panel Mitra
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-name" className="block text-xs font-semibold text-foreground mb-1">
                    Nama Lengkap Pengelola *
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Nama pemilik atau manajer"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="admin-phone" className="block text-xs font-semibold text-foreground mb-1">
                    No. WhatsApp Resmi *
                  </label>
                  <input
                    id="admin-phone"
                    type="tel"
                    required
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm font-mono text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-foreground mb-1">
                    Email Login Admin Mitra *
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="pengelola@workspaceanda.id"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-semibold text-foreground mb-1">
                    Kata Sandi Login (min. 8 karakter) *
                  </label>
                  <input
                    id="admin-pass"
                    type="password"
                    minLength={8}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-muted max-w-md leading-relaxed">
                Paket dipilih: <strong className="text-foreground">{activePlan.label}</strong> (Rp{" "}
                {activePlan.totalPrice.toLocaleString("id-ID")}). Akun aktif setelah mendapat persetujuan Super Admin.
              </p>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer shrink-0"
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
