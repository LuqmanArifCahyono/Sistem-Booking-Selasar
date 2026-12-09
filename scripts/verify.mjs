#!/usr/bin/env node
/**
 * Gate regresi VeteranSpace.
 *
 * Menguji aturan bisnis dan keamanan yang benar-benar dipakai produk ini:
 * kebocoran data pribadi, otorisasi berlapis, validasi jadwal, validasi
 * katalog mitra, dan inisialisasi tema.
 *
 * Cara pakai:
 *   node scripts/verify.mjs                        # default http://localhost:3000
 *   BASE_URL=https://domain-anda.com node scripts/verify.mjs
 *
 * Skrip ini membuat datanya sendiri lalu menghapusnya kembali, jadi aman
 * dijalankan berulang. Keluar dengan kode 1 bila ada pemeriksaan gagal.
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

const AKUN = {
  penyewa: { email: "mahasiswa@campusspace.id", password: "user12345" },
  admin: { email: "admin.nugasspace@campusspace.id", password: "admin12345" },
  superAdmin: { email: "superadmin@campusspace.id", password: "superadmin2026" },
};

// ---------------------------------------------------------------------------
// Klien HTTP dengan penyimpanan cookie sederhana
// ---------------------------------------------------------------------------

class Klien {
  constructor() {
    this.cookies = new Map();
  }

  simpanCookie(res) {
    const daftar =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : (res.headers.raw?.()["set-cookie"] ?? []);

    for (const baris of daftar) {
      const pasangan = baris.split(";")[0];
      const posisi = pasangan.indexOf("=");
      if (posisi < 1) continue;
      const nama = pasangan.slice(0, posisi).trim();
      const nilai = pasangan.slice(posisi + 1).trim();
      if (nilai === "" || /max-age=0/i.test(baris)) this.cookies.delete(nama);
      else this.cookies.set(nama, nilai);
    }
  }

  async minta(path, opsi = {}) {
    const headers = { ...(opsi.headers ?? {}) };
    if (this.cookies.size > 0) {
      headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    }
    const res = await fetch(`${BASE}${path}`, {
      ...opsi,
      headers,
      redirect: opsi.redirect ?? "manual",
    });
    this.simpanCookie(res);
    return res;
  }

  async json(path, opsi = {}) {
    const res = await this.minta(path, opsi);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data };
  }

  async kirim(path, method, body) {
    return this.json(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  async masuk(email, password) {
    const csrf = await this.json("/api/auth/csrf");
    if (!csrf.data?.csrfToken) return null;

    await this.minta("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        csrfToken: csrf.data.csrfToken,
        email,
        password,
        json: "true",
        callbackUrl: BASE,
      }).toString(),
    });

    const sesi = await this.json("/api/auth/session");
    return sesi.data?.user ?? null;
  }
}

// ---------------------------------------------------------------------------
// Kerangka pemeriksaan
// ---------------------------------------------------------------------------

const hasil = [];
let nomor = 0;

function tegas(kondisi, pesan) {
  if (!kondisi) throw new Error(pesan);
}

async function periksa(nama, fn) {
  nomor += 1;
  const label = `${String(nomor).padStart(2, "0")}. ${nama}`;
  try {
    const detail = await fn();
    hasil.push({ nama, ok: true, detail });
    console.log(`  OK    ${label}${detail ? `  (${detail})` : ""}`);
  } catch (error) {
    hasil.push({ nama, ok: false, detail: error.message });
    console.log(`  GAGAL ${label}\n          ${error.message}`);
  }
}

function hariIso(offsetHari) {
  const d = new Date();
  d.setDate(d.getDate() + offsetHari);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const t = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${t}`;
}

const BIDANG_RAHASIA = [
  "pjContact",
  "pjName",
  "createdById",
  "createdByName",
  "invoiceNumber",
  "basePrice",
  "addonPrice",
  "totalPrice",
  "platformFee",
  "vendorNet",
  "paymentStatus",
  "paymentMethod",
];

function bidangBocor(daftar) {
  const bocor = new Set();
  for (const baris of daftar) {
    for (const kunci of BIDANG_RAHASIA) {
      if (kunci in baris) bocor.add(kunci);
    }
  }
  return [...bocor];
}

// ---------------------------------------------------------------------------
// Jalannya pemeriksaan
// ---------------------------------------------------------------------------

const bersihkan = { booking: [], fasilitas: [] };

async function utama() {
  // --- pra-syarat -----------------------------------------------------------
  let hidup = false;
  try {
    const res = await fetch(`${BASE}/api/organizations`);
    hidup = res.ok;
  } catch {
    hidup = false;
  }
  if (!hidup) {
    console.error(`\nServer tidak merespons di ${BASE}. Jalankan "npm run dev" lebih dulu.\n`);
    process.exit(1);
  }

  const tamu = new Klien();
  const penyewa = new Klien();
  const admin = new Klien();
  const superAdmin = new Klien();

  const sesiPenyewa = await penyewa.masuk(AKUN.penyewa.email, AKUN.penyewa.password);
  const sesiAdmin = await admin.masuk(AKUN.admin.email, AKUN.admin.password);
  const sesiSuperAdmin = await superAdmin.masuk(AKUN.superAdmin.email, AKUN.superAdmin.password);

  if (!sesiPenyewa || !sesiAdmin || !sesiSuperAdmin) {
    console.error('\nAkun seed tidak bisa masuk. Jalankan "npm run db:seed" lebih dulu.\n');
    process.exit(1);
  }

  const daftarOrg = await tamu.json("/api/organizations");
  const orgNugas = daftarOrg.data?.data?.find((o) => o.slug === "nugasspace");
  if (!orgNugas) {
    console.error('\nWorkspace "nugasspace" tidak ditemukan di database.\n');
    process.exit(1);
  }

  const detailNugas = await tamu.json("/api/workspaces/nugasspace");
  const ruanganNugas = detailNugas.data?.data?.rooms ?? [];
  const ruangan = ruanganNugas.find((r) => r.pricePerHour > 0) ?? ruanganNugas[0];
  if (!ruangan) {
    console.error("\nWorkspace NugasSpace tidak punya ruangan aktif.\n");
    process.exit(1);
  }

  console.log(`\nVeteranSpace — gate regresi\nTarget: ${BASE}\n`);

  // === A. Kebocoran data pribadi ===========================================
  console.log("A. Kebocoran data pribadi");

  await periksa("Kalender publik tidak membocorkan data pribadi pemesan", async () => {
    const { status, data } = await tamu.json("/api/bookings");
    tegas(status === 200, `status ${status}`);
    const baris = data?.data ?? [];
    tegas(baris.length > 0, "tidak ada booking untuk diperiksa");
    const bocor = bidangBocor(baris);
    tegas(bocor.length === 0, `bidang bocor: ${bocor.join(", ")}`);
    return `${baris.length} booking, 0 bidang sensitif`;
  });

  await periksa("Detail booking publik tidak membocorkan data pribadi", async () => {
    const daftar = await tamu.json("/api/bookings");
    const id = daftar.data?.data?.[0]?.id;
    tegas(Boolean(id), "tidak ada booking untuk diperiksa");
    const { status, data } = await tamu.json(`/api/bookings/${id}`);
    tegas(status === 200, `status ${status}`);
    const bocor = bidangBocor([data?.data ?? {}]);
    tegas(bocor.length === 0, `bidang bocor: ${bocor.join(", ")}`);
    return "0 bidang sensitif";
  });

  await periksa("Jejak audit menolak pengunjung anonim", async () => {
    const { status } = await tamu.json("/api/audit-logs");
    tegas(status === 401, `status ${status}, harus 401`);
    return "401";
  });

  await periksa("HTML kalender publik tidak memuat identitas pemesan", async () => {
    // Judul kegiatan memang publik (keterbacaan jadwal), jadi penanda identitas
    // dan keperluan dibuat berbeda dari judul agar pemeriksaan ini sah.
    const cap = Date.now();
    const namaPemesan = `PJ-${cap}`;
    const keperluan = `RAHASIA-${cap}`;
    const buat = await penyewa.kirim("/api/bookings", "POST", {
      title: `Kegiatan uji regresi ${cap}`,
      organizationId: orgNugas.id,
      roomId: ruangan.id,
      date: hariIso(97),
      startTime: "10:00",
      endTime: "10:30",
      pjName: namaPemesan,
      pjContact: "081200000097",
      purpose: keperluan,
    });
    tegas(
      buat.status === 201,
      `gagal membuat booking uji: ${buat.status} ${JSON.stringify(buat.data)}`,
    );
    bersihkan.booking.push(buat.data.data.id);

    const res = await tamu.minta("/kalender");
    const html = await res.text();
    tegas(!html.includes(namaPemesan), "nama pemesan ikut terserialisasi ke HTML");
    tegas(!html.includes(keperluan), "keperluan internal ikut terserialisasi ke HTML");
    return "nama & keperluan tidak muncul di HTML";
  });

  await periksa("Mode gelap diinisialisasi sebelum paint (tanpa FOUC)", async () => {
    const res = await tamu.minta("/");
    const html = await res.text();
    tegas(html.includes("veteranspace_theme"), "script inisialisasi tema tidak ada di HTML");
    tegas(!html.includes('id="theme-init"'), "masih memakai next/script theme-init");
    const head = html.split("</head>")[0];
    tegas(head.includes("veteranspace_theme"), "script tema tidak berada di <head>");
    return "inline script di <head>";
  });

  await periksa("Layer reveal tema tidak menggandakan aplikasi", async () => {
    const res = await tamu.minta("/");
    const html = await res.text();
    const ganda = (html.match(/id="katalog"/g) ?? []).length;
    tegas(ganda <= 1, `id="katalog" muncul ${ganda}x`);
    return `id="katalog" muncul ${ganda}x`;
  });

  // === B. Otorisasi ========================================================
  console.log("\nB. Otorisasi berlapis");

  await periksa("Sandi salah tidak menghasilkan sesi", async () => {
    const klien = new Klien();
    const user = await klien.masuk(AKUN.penyewa.email, "sandi-yang-salah");
    tegas(user === null, "sandi salah tetap menghasilkan sesi");
    return "ditolak";
  });

  await periksa("Penyewa ditolak saat membuka daftar akun", async () => {
    const { status } = await penyewa.json("/api/users");
    tegas(status === 403, `status ${status}, harus 403`);
    return "403";
  });

  await periksa("Penyewa ditolak saat menambah ruangan", async () => {
    const { status } = await penyewa.kirim("/api/admin/rooms", "POST", {
      name: "Ruangan Ilegal",
      capacity: 4,
      pricePerHour: 1000,
    });
    tegas(status === 403, `status ${status}, harus 403`);
    return "403";
  });

  await periksa("Penyewa ditolak saat mengunci slot", async () => {
    const { status } = await penyewa.kirim("/api/slots/lock", "POST", {
      roomId: ruangan.id,
      date: hariIso(98),
      startTime: "09:00",
      endTime: "10:00",
    });
    tegas(status === 403, `status ${status}, harus 403`);
    return "403";
  });

  await periksa("Penyewa ditolak saat membaca jejak audit", async () => {
    const { status } = await penyewa.json("/api/audit-logs");
    tegas(status === 403, `status ${status}, harus 403`);
    return "403";
  });

  await periksa("Penyewa tidak bisa mengubah booking milik akun lain", async () => {
    const semua = await penyewa.json("/api/bookings");
    const milikOrangLain = (semua.data?.data ?? []).find(
      (b) => b.createdById !== sesiPenyewa.id,
    );
    tegas(Boolean(milikOrangLain), "tidak ada booking akun lain untuk diuji");
    const { status } = await penyewa.kirim(`/api/bookings/${milikOrangLain.id}`, "PATCH", {
      title: "Percobaan pengambilalihan",
    });
    tegas(status === 403, `status ${status}, harus 403`);
    return "403";
  });

  await periksa(
    "Penyewa melihat booking sendiri utuh, milik orang lain tersamar",
    async () => {
      const { data } = await penyewa.json("/api/bookings");
      const baris = data?.data ?? [];
      const milikSendiri = baris.filter((b) => b.createdById === sesiPenyewa.id);
      const milikOrangLain = baris.filter((b) => b.createdById !== sesiPenyewa.id);
      tegas(milikSendiri.length > 0, "tidak ada booking milik sendiri");
      tegas("pjContact" in milikSendiri[0], "booking sendiri kehilangan data pemesan");
      if (milikOrangLain.length > 0) {
        const bocor = bidangBocor(milikOrangLain);
        tegas(bocor.length === 0, `booking orang lain membocorkan: ${bocor.join(", ")}`);
      }
      return `${milikSendiri.length} milik sendiri, ${milikOrangLain.length} tersamar`;
    },
  );

  // === C. Aturan pemesanan =================================================
  console.log("\nC. Aturan pemesanan");

  const dasarBooking = {
    organizationId: orgNugas.id,
    roomId: ruangan.id,
    pjName: "Petugas Verifikasi",
    pjContact: "081200000001",
    purpose: "Uji regresi otomatis",
  };

  await periksa("Tanggal lampau ditolak", async () => {
    const { status, data } = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji tanggal lampau",
      date: "2020-02-02",
      startTime: "09:00",
      endTime: "10:00",
    });
    tegas(status === 422, `status ${status}, harus 422`);
    tegas(/masa lalu/i.test(data?.error ?? ""), `pesan tidak jelas: ${data?.error}`);
    return "422 + pesan jelas";
  });

  await periksa("Ruangan dari workspace lain ditolak", async () => {
    const orgLain = daftarOrg.data.data.find((o) => o.slug !== "nugasspace");
    const { status } = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji lintas tenant",
      organizationId: orgLain?.id ?? orgNugas.id,
      date: hariIso(99),
      startTime: "09:00",
      endTime: "10:00",
    });
    tegas(status === 422, `status ${status}, harus 422`);
    return "422";
  });

  await periksa("Jam di luar jam operasional ditolak", async () => {
    const { status } = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji di luar jam",
      date: hariIso(100),
      startTime: "23:00",
      endTime: "23:30",
    });
    tegas(status === 422, `status ${status}, harus 422`);
    return "422";
  });

  await periksa("Jam selesai sebelum jam mulai ditolak", async () => {
    const { status } = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji jam terbalik",
      date: hariIso(101),
      startTime: "15:00",
      endTime: "14:00",
    });
    tegas(status === 422, `status ${status}, harus 422`);
    return "422";
  });

  await periksa("Pemesanan yang tumpang tindih ditolak", async () => {
    const tanggal = hariIso(102);
    const pertama = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji bentrok pertama",
      date: tanggal,
      startTime: "10:00",
      endTime: "11:00",
    });
    tegas(pertama.status === 201, `booking pertama gagal: ${pertama.status}`);
    bersihkan.booking.push(pertama.data.data.id);

    const kedua = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji bentrok kedua",
      date: tanggal,
      startTime: "10:30",
      endTime: "11:30",
    });
    tegas(kedua.status === 409, `status ${kedua.status}, harus 409`);
    return "409";
  });

  await periksa("Pemesanan sah diterima dan bisa dibatalkan pemiliknya", async () => {
    const buat = await penyewa.kirim("/api/bookings", "POST", {
      ...dasarBooking,
      title: "Uji pemesanan sah",
      date: hariIso(103),
      startTime: "13:00",
      endTime: "14:00",
    });
    tegas(buat.status === 201, `status ${buat.status}`);
    const id = buat.data.data.id;
    bersihkan.booking.push(id);

    const batal = await penyewa.kirim(`/api/bookings/${id}/status`, "PATCH", {
      status: "DIBATALKAN",
      reason: "Uji regresi otomatis",
    });
    tegas(batal.status === 200, `pembatalan gagal: ${batal.status}`);
    return "201 lalu 200";
  });

  // === D. Panel admin mitra ================================================
  console.log("\nD. Panel admin mitra");

  await periksa("Jejak audit admin mitra hanya berisi workspace-nya", async () => {
    const { status, data } = await admin.json("/api/audit-logs?limit=30");
    tegas(status === 200, `status ${status}`);
    const baris = data?.data ?? [];
    tegas(baris.length > 0, "tidak ada log");
    const orgLain = baris.filter(
      (l) => l.actor?.organizationId && l.actor.organizationId !== sesiAdmin.organizationId,
    );
    tegas(orgLain.length === 0, `${orgLain.length} log dari workspace lain ikut terbaca`);
    return `${baris.length} log, 1 workspace`;
  });

  await periksa("Ruangan dengan jam tutup sebelum jam buka ditolak", async () => {
    const { status, data } = await admin.kirim("/api/admin/rooms", "POST", {
      name: "Ruangan Jam Terbalik",
      capacity: 4,
      pricePerHour: 1000,
      openTime: "18:00",
      closeTime: "09:00",
    });
    tegas(status === 422, `status ${status}, harus 422`);
    tegas(/jam tutup/i.test(data?.error ?? ""), `pesan tidak jelas: ${data?.error}`);
    return "422";
  });

  await periksa("Item katalog tanpa deskripsi tetap bisa disimpan", async () => {
    const { status, data } = await admin.kirim("/api/admin/facilities", "POST", {
      organizationId: sesiAdmin.organizationId,
      name: `Verifikasi Fasilitas ${Date.now()}`,
      category: "EQUIPMENT",
      price: 25000,
    });
    tegas(status === 201, `status ${status}: ${JSON.stringify(data)}`);
    bersihkan.fasilitas.push(data.data.id);
    return "201";
  });

  await periksa("Pesan validasi berbahasa Indonesia", async () => {
    const { status, data } = await admin.kirim("/api/admin/facilities", "POST", {
      name: "Verifikasi Kategori Salah",
      category: "KATEGORI_NGAWUR",
      price: 1000,
    });
    tegas(status === 422, `status ${status}, harus 422`);
    const pesan = data?.error ?? "";
    tegas(!/invalid|expected|received/i.test(pesan), `masih pesan teknis: ${pesan}`);
    tegas(/tidak dikenali/i.test(pesan), `pesan tidak sesuai: ${pesan}`);
    return pesan;
  });

  // === E. Super admin ======================================================
  console.log("\nE. Super admin");

  await periksa("Super admin membaca jejak audit lintas mitra", async () => {
    const { status, data } = await superAdmin.json("/api/audit-logs?limit=50");
    tegas(status === 200, `status ${status}`);
    const baris = data?.data ?? [];
    tegas(baris.length > 0, "tidak ada log");
    return `${baris.length} log`;
  });

  await periksa("Super admin ditolak bila mengirim aksi mitra tak dikenal", async () => {
    const { status } = await superAdmin.kirim(
      `/api/super-admin/partners/${orgNugas.id}`,
      "PATCH",
      { action: "AKSI_NGAWUR" },
    );
    tegas(status === 422, `status ${status}, harus 422`);
    return "422";
  });

  // === F. Mitra ditangguhkan (hanya bila ada mitra uji) ====================
  const orgUji = (daftarOrg.data?.data ?? []).find((o) => /^QA\b/i.test(o.name));
  if (orgUji) {
    console.log("\nF. Mitra ditangguhkan");
    await periksa(
      "Mitra ditangguhkan menolak pesanan baru, booking lama tetap ada",
      async () => {
        const detailUji = await tamu.json(`/api/workspaces/${orgUji.slug}`);
        const ruanganUji = detailUji.data?.data?.rooms?.[0];
        tegas(Boolean(ruanganUji), "mitra uji tidak punya ruangan aktif");

        const tangguhkan = await superAdmin.kirim(
          `/api/super-admin/partners/${orgUji.id}`,
          "PATCH",
          { action: "SUSPEND" },
        );
        tegas(tangguhkan.status === 200, `gagal menangguhkan: ${tangguhkan.status}`);

        try {
          const { status } = await penyewa.kirim("/api/bookings", "POST", {
            title: "Uji mitra ditangguhkan",
            organizationId: orgUji.id,
            roomId: ruanganUji.id,
            date: hariIso(104),
            startTime: "09:00",
            endTime: "10:00",
            pjName: "Petugas Verifikasi",
            pjContact: "081200000002",
          });
          tegas(status === 409, `status ${status}, harus 409`);

          const publik = await tamu.json(`/api/workspaces/${orgUji.slug}`);
          tegas(publik.status === 404, `mitra ditangguhkan masih tampil (status ${publik.status})`);

          const bookingLama = await penyewa.json("/api/bookings");
          const masihAda = (bookingLama.data?.data ?? []).some(
            (b) => b.organizationId === orgUji.id,
          );
          tegas(masihAda, "booking lama ikut hilang padahal seharusnya tetap berlaku");
          return "409 + hilang dari katalog + booking lama utuh";
        } finally {
          await superAdmin.kirim(`/api/super-admin/partners/${orgUji.id}`, "PATCH", {
            action: "UNSUSPEND",
          });
        }
      },
    );
  } else {
    console.log('\nF. Mitra ditangguhkan  (dilewati: tidak ada mitra uji berawalan "QA")');
  }
}

// ---------------------------------------------------------------------------
// Pembersihan & ringkasan
// ---------------------------------------------------------------------------

async function bersihkanSisa() {
  if (bersihkan.booking.length > 0) {
    const penyewa = new Klien();
    await penyewa.masuk(AKUN.penyewa.email, AKUN.penyewa.password);
    for (const id of bersihkan.booking) {
      await penyewa.minta(`/api/bookings/${id}`, { method: "DELETE" }).catch(() => {});
    }
  }

  if (bersihkan.fasilitas.length > 0) {
    const admin = new Klien();
    await admin.masuk(AKUN.admin.email, AKUN.admin.password);
    for (const id of bersihkan.fasilitas) {
      await admin.minta(`/api/admin/facilities/${id}`, { method: "DELETE" }).catch(() => {});
    }
  }
}

try {
  await utama();
} catch (error) {
  console.error("\nPemeriksaan berhenti karena kesalahan tak terduga:\n", error);
  hasil.push({ nama: "Kesalahan tak terduga", ok: false, detail: String(error) });
} finally {
  await bersihkanSisa().catch(() => {});
}

const lulus = hasil.filter((h) => h.ok).length;
const gagal = hasil.length - lulus;

console.log(`\n${"=".repeat(60)}`);
console.log(`HASIL: ${lulus}/${hasil.length} lulus, ${gagal} gagal`);
if (gagal > 0) {
  console.log("\nYang gagal:");
  for (const h of hasil.filter((x) => !x.ok)) {
    console.log(`  - ${h.nama}: ${h.detail}`);
  }
}
console.log("=".repeat(60));

process.exit(gagal === 0 ? 0 : 1);
