/**
 * Seed CampusSpace — Data Awal Multi-Workspace Marketplace
 *
 * 5 Mitra Nyata (Surabaya):
 * 1. NugasSpace Study & Work Lounge
 * 2. NalarTemu Workspace
 * 3. Selasar Koridor Hub
 * 4. Kolega Space & Lounge
 * 5. Sinergi Work Lab
 *
 * Jalankan: npx tsx prisma/seed.ts
 */

import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";

const SALT_ROUNDS = 10;

interface WorkspaceSeed {
  name: string;
  slug: string;
  shortName: string;
  faculty: string; // Kategori: STUDY_CAFE, COWORKING, CREATIVE_HUB, EXECUTIVE_LOUNGE
  description: string;
  address: string;
  city: string;
  rating: number;
  imageUrl: string;
  colorHex: string;
  adminEmail: string;
  adminName: string;
  subscriptionFee: number;
  rooms: {
    name: string;
    slug: string;
    type: string;
    capacity: number;
    pricePerHour: number;
    description: string;
    imageUrl: string;
    openTime?: string;
    closeTime?: string;
  }[];
  facilities: {
    name: string;
    category: string;
    price: number;
    icon: string;
    description?: string;
    servings?: number;
    imageUrl?: string;
  }[];
}

const WORKSPACES: WorkspaceSeed[] = [
  {
    name: "NugasSpace Study & Work Lounge",
    slug: "nugasspace",
    shortName: "NugasSpace",
    faculty: "STUDY_CAFE",
    description:
      "Ruang kerja & belajar favorit mahasiswa di Surabaya Timur. Suasana hening, pencahayaan hangat, colokan di tiap sudut, dan kopi lokal terbaik untuk menemani deadline tugas.",
    address: "Jl. Nginden Semolo No. 42, Sukolilo",
    city: "Surabaya",
    rating: 4.9,
    imageUrl:
      "https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&w=1200&q=80",
    colorHex: "#F59E0B",
    adminEmail: "admin.nugasspace@campusspace.id",
    adminName: "Pengelola NugasSpace",
    subscriptionFee: 250000,
    rooms: [
      {
        name: "Quiet Focus Pod",
        slug: "nugasspace-focus-pod",
        type: "POD",
        capacity: 2,
        pricePerHour: 25000,
        description: "Bilik kedap suara semi-private untuk belajar individu atau duet tanpa distraksi.",
        imageUrl:
          "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "Private Discussion Room",
        slug: "nugasspace-discussion-room",
        type: "MEETING_ROOM",
        capacity: 8,
        pricePerHour: 75000,
        description: "Ruang rapat ber-AC dengan meja bundar, kaca tulis, dan TV presentasi.",
        imageUrl:
          "https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "Mini Workshop Studio",
        slug: "nugasspace-mini-studio",
        type: "STUDIO",
        capacity: 25,
        pricePerHour: 200000,
        description: "Studio serbaguna untuk pelatihan, mentoring, dan gathering komunitas.",
        imageUrl:
          "https://images.unsplash.com/photo-1577412647305-991150c7d163?auto=format&fit=crop&w=800&q=80",
      },
    ],
    facilities: [
      {
        name: "Proyektor Portable Full HD",
        category: "EQUIPMENT",
        price: 35000,
        icon: "projector",
        description: "Proyektor mini resolusi 1080p lengkap dengan kabel HDMI & USB-C.",
      },
      {
        name: "Whiteboard Lebar & Spidol Warna",
        category: "EQUIPMENT",
        price: 15000,
        icon: "board",
        description: "Papan tulis kaca beserta 4 spidol warna dan penghapus magnetik.",
      },
      {
        name: "Es Kopi Susu Nugas",
        category: "MENU",
        price: 22000,
        icon: "coffee",
        description: "House blend arabika-robusta dengan gula aren organik dan susu segar.",
      },
      {
        name: "Matcha Oat Latte",
        category: "MENU",
        price: 28000,
        icon: "coffee",
        description: "Pure Uji matcha dengan susu oat creamy, cocok untuk begadang tugas.",
      },
      {
        name: "Chicken Katsu Rice Bowl",
        category: "MENU",
        price: 35000,
        icon: "utensils",
        description: "Nasi hangat dengan chicken katsu renyah, saus teriyaki, dan telur orak-arik.",
      },
      {
        name: "Mix Platter Kentang & Sosis",
        category: "MENU",
        price: 32000,
        icon: "utensils",
        description: "Camilan berbagi isi french fries, sosis bratwurst, dan saus keju.",
      },
      {
        name: "Paket Duo Nugas Hemat",
        category: "MENU_PACKAGE",
        price: 75000,
        icon: "package",
        servings: 2,
        description: "2 Es Kopi Susu Nugas + 1 Mix Platter Kentang & Sosis untuk 2 orang.",
      },
      {
        name: "Paket Diskusi Kelompok (6 Orang)",
        category: "MENU_PACKAGE",
        price: 195000,
        icon: "package",
        servings: 6,
        description: "6 Es Kopi Susu Nugas / Teh + 6 Snack Pastry + 2 Porsi French Fries.",
      },
      {
        name: "Paket Workshop & Mentoring (15 Orang)",
        category: "MENU_PACKAGE",
        price: 540000,
        icon: "package",
        servings: 15,
        description: "15 Chicken Katsu Rice Bowl + 15 Minuman Coffee/Non-Coffee + Air Mineral.",
      },
    ],
  },
  {
    name: "NalarTemu Workspace",
    slug: "nalartemu",
    shortName: "NalarTemu",
    faculty: "CREATIVE_HUB",
    description:
      "Hub kolaboratif untuk pegiat startup teknologi dan agensi kreatif. Dirancang dengan tata ruang terbuka, tanaman hijau indoor, dan area brainstorming dinamis.",
    address: "Jl. Rungkut Madya No. 88, Gunung Anyar",
    city: "Surabaya",
    rating: 4.8,
    imageUrl:
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80",
    colorHex: "#10B981",
    adminEmail: "admin.nalartemu@campusspace.id",
    adminName: "Pengelola NalarTemu",
    subscriptionFee: 250000,
    rooms: [
      {
        name: "Creative Meeting Room",
        slug: "nalartemu-creative-room",
        type: "MEETING_ROOM",
        capacity: 10,
        pricePerHour: 100000,
        description: "Ruang meeting bernuansa Skandinavia dengan papan tulis kaca dan proyektor tajam.",
        imageUrl:
          "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "Communal Event Hall",
        slug: "nalartemu-event-hall",
        type: "EVENT_SPACE",
        capacity: 40,
        pricePerHour: 350000,
        description: "Hall berlantai kayu dengan panggung mini dan sound system stereo untuk seminar.",
        imageUrl:
          "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80",
      },
    ],
    facilities: [
      {
        name: "Wireless Mic & Speaker Active",
        category: "EQUIPMENT",
        price: 100000,
        icon: "mic",
        description: "Sepasang mikrofon wireless UHF jernih beserta speaker aktif 500W.",
      },
      {
        name: "Proyektor Laser 4K & Screen",
        category: "EQUIPMENT",
        price: 75000,
        icon: "projector",
        description: "Proyektor laser terang 4000 lumens dengan layar tarik otomatis 100 inch.",
      },
      {
        name: "Tambahan Kursi Ergonomis (20 pcs)",
        category: "COMFORT",
        price: 50000,
        icon: "chair",
        description: "Set 20 kursi tambahan lengkap dengan penataan baris seminar.",
      },
      {
        name: "Cold Brew Citrus Tonic",
        category: "MENU",
        price: 26000,
        icon: "coffee",
        description: "Ekstraksi kopi dingin 14 jam dipadukan tonic water dan irisan jeruk.",
      },
      {
        name: "Nasi Ayam Sambal Matah",
        category: "MENU",
        price: 38000,
        icon: "utensils",
        description: "Ayam suwir panggang dengan sambal matah Bali segar dan nasi pandan.",
      },
      {
        name: "Croissant Butter Almond",
        category: "MENU",
        price: 24000,
        icon: "utensils",
        description: "Pastry renyah berlapis mentega Prancis dengan taburan almond panggang.",
      },
      {
        name: "Paket Ideation Sprint (6 Orang)",
        category: "MENU_PACKAGE",
        price: 210000,
        icon: "package",
        servings: 6,
        description: "6 Artisan Coffee/Tea + 6 Croissant Butter Almond + Infused Water Pitcher.",
      },
      {
        name: "Paket Seminar & Townhall (20 Orang)",
        category: "MENU_PACKAGE",
        price: 780000,
        icon: "package",
        servings: 20,
        description: "20 Nasi Ayam Sambal Matah Box + 20 Es Kopi / Teh + Free Flow Air Mineral.",
      },
    ],
  },
  {
    name: "Selasar Koridor Hub",
    slug: "selasar-koridor",
    shortName: "Selasar Koridor",
    faculty: "COWORKING",
    description:
      "Ruang kerja terpadu berkonsep koridor modern dan berteknologi tinggi di jantung pusat kota Surabaya. Akses strategis, koneksi fiber optik gigabit, dan terintegrasi ekosistem publik.",
    address: "Gedung Siola Lt. 3, Jl. Tunjungan",
    city: "Surabaya",
    rating: 4.7,
    imageUrl:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
    colorHex: "#3B82F6",
    adminEmail: "admin.koridor@campusspace.id",
    adminName: "Pengelola Selasar Koridor",
    subscriptionFee: 250000,
    rooms: [
      {
        name: "Open Discussion Corner",
        slug: "koridor-open-corner",
        type: "MEETING_ROOM",
        capacity: 6,
        pricePerHour: 50000,
        description: "Sudut diskusi semi-terbuka dengan suasana kasual dan layar monitor gantung.",
        imageUrl:
          "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "Presentation Room",
        slug: "koridor-presentation-room",
        type: "MEETING_ROOM",
        capacity: 15,
        pricePerHour: 150000,
        description: "Ruang presentasi formal berformat teater mini dengan Smart TV 75 inch.",
        imageUrl:
          "https://images.unsplash.com/photo-1431540015161-0bf868a2d407?auto=format&fit=crop&w=800&q=80",
      },
    ],
    facilities: [
      {
        name: "Smart TV Presentation 65 Inch",
        category: "EQUIPMENT",
        price: 50000,
        icon: "tv",
        description: "Layar 4K UHD dengan dukungan AirPlay, Chromecast, dan HDMI.",
      },
      {
        name: "Soundbar Conference Mic Array",
        category: "EQUIPMENT",
        price: 40000,
        icon: "mic",
        description: "Speaker konferensi 360 derajat untuk rapat hybrid Zoom/Meet.",
      },
      {
        name: "Air Purifier HEPA Standby",
        category: "COMFORT",
        price: 25000,
        icon: "ac",
        description: "Penjernih udara filter HEPA13 untuk kenyamanan ruang tertutup.",
      },
      {
        name: "Americano Hot / Iced",
        category: "MENU",
        price: 20000,
        icon: "coffee",
        description: "Double shot espresso 100% arabika Jawa Timur.",
      },
      {
        name: "Beef Teriyaki Bento",
        category: "MENU",
        price: 42000,
        icon: "utensils",
        description: "Irisan daging sapi saus teriyaki manis gurih dengan salad kol wijen.",
      },
      {
        name: "Paket Diskusi Ringkas (4 Orang)",
        category: "MENU_PACKAGE",
        price: 135000,
        icon: "package",
        servings: 4,
        description: "4 Americano / Lychee Tea + 4 Mini Sandwich untuk rapat cepat.",
      },
      {
        name: "Paket Presentasi Tim (12 Orang)",
        category: "MENU_PACKAGE",
        price: 495000,
        icon: "package",
        servings: 12,
        description: "12 Beef Teriyaki Bento + 12 Minuman Signature + 2 Porsi Snack Platter.",
      },
    ],
  },
  {
    name: "Kolega Space & Lounge",
    slug: "kolega-space",
    shortName: "Kolega",
    faculty: "EXECUTIVE_LOUNGE",
    description:
      "Executive coworking lounge berstandar internasional. Menyediakan ruang rapat eksklusif dengan privasi tinggi, sofa kulit mewah, dan layanan barista pribadi untuk negosiasi bisnis.",
    address: "Jl. Manyar Kertoarjo No. 15, Mulyorejo",
    city: "Surabaya",
    rating: 4.9,
    imageUrl:
      "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80",
    colorHex: "#8B5CF6",
    adminEmail: "admin.kolega@campusspace.id",
    adminName: "Pengelola Kolega Lounge",
    subscriptionFee: 250000,
    rooms: [
      {
        name: "Executive Boardroom",
        slug: "kolega-boardroom",
        type: "MEETING_ROOM",
        capacity: 12,
        pricePerHour: 250000,
        description: "Meja marmer mewah dengan kursi kulit premium dan sistem konferensi hybrid.",
        imageUrl:
          "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "Private Office Suite",
        slug: "kolega-office-suite",
        type: "POD",
        capacity: 4,
        pricePerHour: 180000,
        description: "Ruang kantor privat berpintu akses sidik jari dan lounge relaksasi mandiri.",
        imageUrl:
          "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=80",
      },
    ],
    facilities: [
      {
        name: "Camera PTZ 4K Video Conference",
        category: "EQUIPMENT",
        price: 100000,
        icon: "video",
        description: "Kamera conference auto-tracking dengan zoom optik 12x.",
      },
      {
        name: "Artisan Pour Over V60",
        category: "MENU",
        price: 35000,
        icon: "coffee",
        description: "Single origin Gayo Wine / Toraja Sapan diseduh manual per cangkir.",
      },
      {
        name: "Salmon Teriyaki Executive Bowl",
        category: "MENU",
        price: 68000,
        icon: "utensils",
        description: "Fillet salmon panggang, edamame, tamago, dan nasi jepang hangat.",
      },
      {
        name: "Executive Coffee Break & Pastry",
        category: "MENU_PACKAGE",
        price: 165000,
        icon: "package",
        servings: 4,
        description: "4 Artisan Coffee / English Breakfast Tea + 4 Assorted French Pastries.",
      },
      {
        name: "Paket VIP Catering Bento Box (4 Pax)",
        category: "MENU_PACKAGE",
        price: 260000,
        icon: "package",
        servings: 4,
        description: "4 Paket Bento Premium (Salmon/Beef) + 4 Cold Pressed Juice + Buah Potong.",
      },
      {
        name: "Paket Boardroom Executive (12 Orang)",
        category: "MENU_PACKAGE",
        price: 720000,
        icon: "package",
        servings: 12,
        description: "12 Executive Lunch Box + 12 Artisan Coffee Break + Air Mineral Botol Kaca.",
      },
    ],
  },
  {
    name: "Sinergi Work Lab",
    slug: "sinergi-lab",
    shortName: "Sinergi Lab",
    faculty: "CREATIVE_HUB",
    description:
      "Laboratorium kerja modern yang dilengkapi fasilitas produksi digital, studio rekaman podcast kedap suara, dan ruang meeting VIP berteknologi tinggi.",
    address: "Jl. Mayjen Sungkono No. 120, Dukuh Pakis",
    city: "Surabaya",
    rating: 4.8,
    imageUrl:
      "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80",
    colorHex: "#EC4899",
    adminEmail: "admin.sinergi@campusspace.id",
    adminName: "Pengelola Sinergi Lab",
    subscriptionFee: 250000,
    rooms: [
      {
        name: "Podcast & Soundproof Studio",
        slug: "sinergi-podcast-studio",
        type: "STUDIO",
        capacity: 4,
        pricePerHour: 150000,
        description: "Studio berdinding busa akustik akustik pro dengan 4 mikrofon siaran profesional.",
        imageUrl:
          "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
      },
      {
        name: "VIP Meeting Room",
        slug: "sinergi-vip-room",
        type: "MEETING_ROOM",
        capacity: 10,
        pricePerHour: 300000,
        description: "Ruang rapat berkelas tinggi dengan tata suara surround dan pencahayaan cerdas.",
        imageUrl:
          "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80",
      },
    ],
    facilities: [
      {
        name: "Paket 4x Shure SM7B Mic + Audio Interface",
        category: "EQUIPMENT",
        price: 120000,
        icon: "mic",
        description: "4 Mikrofon siaran broadcast dengan preamp dan headphone monitoring.",
      },
      {
        name: "Lighting Softbox & Ring Light Setup",
        category: "EQUIPMENT",
        price: 60000,
        icon: "camera",
        description: "2 Studio softbox LED bi-color + stand untuk produksi video.",
      },
      {
        name: "Live Production Video Switcher",
        category: "EQUIPMENT",
        price: 150000,
        icon: "video",
        description: "ATEM Mini Pro multi-cam switcher siap rekam & livestream.",
      },
      {
        name: "Matcha Lemonade Sparkling",
        category: "MENU",
        price: 29000,
        icon: "coffee",
        description: "Minuman penyegar pita suara untuk host podcast dan pengisi suara.",
      },
      {
        name: "Club Sandwich & Truffle Fries",
        category: "MENU",
        price: 45000,
        icon: "utensils",
        description: "Roti panggang isi dada ayam asap, keju cheddar, dan kentang truffle.",
      },
      {
        name: "Paket Podcast Crew (4 Orang)",
        category: "MENU_PACKAGE",
        price: 160000,
        icon: "package",
        servings: 4,
        description: "4 Club Sandwich / Snack Box + 4 Signature Iced Drink + Air Mineral.",
      },
      {
        name: "Paket VIP Meeting & Production (10 Orang)",
        category: "MENU_PACKAGE",
        price: 420000,
        icon: "package",
        servings: 10,
        description: "10 Rice Bowl Pilihan + 10 Kopi/Non-Kopi + 2 Platter Pastry.",
      },
    ],
  },
];

async function main() {
  console.log("Seeding CampusSpace data...");

  const defaultPasswordHash = await bcrypt.hash("admin12345", SALT_ROUNDS);
  const userPasswordHash = await bcrypt.hash("user12345", SALT_ROUNDS);
  const superAdminPasswordHash = await bcrypt.hash("superadmin2026", SALT_ROUNDS);

  // 0. Nonaktifkan organisasi, ruangan, dan pemesanan lama (BEM FISIP, Hima, dll)
  const validSlugs = WORKSPACES.map((w) => w.slug);
  const deactivatedOrgs = await prisma.organization.updateMany({
    where: { slug: { notIn: validSlugs } },
    data: { isActive: false },
  });
  await prisma.room.updateMany({
    where: { organization: { slug: { notIn: validSlugs } } },
    data: { isActive: false },
  });
  await prisma.booking.updateMany({
    where: {
      deletedAt: null,
      organization: { slug: { notIn: validSlugs } },
    },
    data: { deletedAt: new Date() },
  });
  await prisma.user.updateMany({
    where: {
      role: "ADMIN",
      organization: { slug: { notIn: validSlugs } },
    },
    data: { isActive: false },
  });
  console.log(`✓ Cleaned ${deactivatedOrgs.count} legacy student organizations`);

  // 1. Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { email: "superadmin@campusspace.id" },
    update: {
      name: "Super Admin CampusSpace",
      role: "SUPER_ADMIN",
    },
    create: {
      email: "superadmin@campusspace.id",
      name: "Super Admin CampusSpace",
      passwordHash: superAdminPasswordHash,
      role: "SUPER_ADMIN",
      mustChangePassword: false,
    },
  });
  console.log(`✓ Super Admin: ${superAdmin.email}`);

  // 2. Regular Customers (Penyewa / Mahasiswa)
  const customer1 = await prisma.user.upsert({
    where: { email: "mahasiswa@campusspace.id" },
    update: { name: "Luqman Customer" },
    create: {
      email: "mahasiswa@campusspace.id",
      name: "Luqman Customer",
      passwordHash: userPasswordHash,
      role: "USER",
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: "raka@campusspace.id" },
    update: { name: "Raka Pratama" },
    create: {
      email: "raka@campusspace.id",
      name: "Raka Pratama",
      passwordHash: userPasswordHash,
      role: "USER",
    },
  });

  const customer3 = await prisma.user.upsert({
    where: { email: "yudha@campusspace.id" },
    update: { name: "Yudha Saputra" },
    create: {
      email: "yudha@campusspace.id",
      name: "Yudha Saputra",
      passwordHash: userPasswordHash,
      role: "USER",
    },
  });
  console.log(`✓ Seeded 3 Regular Customer Accounts`);

  // 3. Workspaces, Rooms, Facilities, and Admin Accounts
  const seededRooms: Record<string, string> = {};
  const seededFacilities: Record<string, string> = {};

  for (const ws of WORKSPACES) {
    const now = new Date();
    const isSoonExpiring = ws.slug === "selasar-koridor";
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + (isSoonExpiring ? 5 : 90));
    const planId = isSoonExpiring ? "1_MONTH" : "6_MONTHS";
    const status = isSoonExpiring ? "EXPIRING_SOON" : "ACTIVE";

    const org = await prisma.organization.upsert({
      where: { slug: ws.slug },
      update: {
        name: ws.name,
        shortName: ws.shortName,
        faculty: ws.faculty,
        description: ws.description,
        address: ws.address,
        city: ws.city,
        rating: ws.rating,
        imageUrl: ws.imageUrl,
        colorHex: ws.colorHex,
        approvalStatus: "APPROVED",
        approvedAt: now,
        subscriptionPlan: planId,
        subscriptionFee: ws.subscriptionFee,
        subscriptionStatus: status,
        subscriptionPaidAt: now,
        subscriptionExpiresAt: expiresAt,
        suspendedAt: null,
        deletionStatus: "NONE",
      },
      create: {
        name: ws.name,
        slug: ws.slug,
        shortName: ws.shortName,
        faculty: ws.faculty,
        description: ws.description,
        address: ws.address,
        city: ws.city,
        rating: ws.rating,
        imageUrl: ws.imageUrl,
        colorHex: ws.colorHex,
        approvalStatus: "APPROVED",
        approvedAt: now,
        subscriptionPlan: planId,
        subscriptionFee: ws.subscriptionFee,
        subscriptionStatus: status,
        subscriptionPaidAt: now,
        subscriptionExpiresAt: expiresAt,
        deletionStatus: "NONE",
      },
    });

    // Admin account for this workspace
    await prisma.user.upsert({
      where: { email: ws.adminEmail },
      update: {
        name: ws.adminName,
        role: "ADMIN",
        organizationId: org.id,
      },
      create: {
        email: ws.adminEmail,
        name: ws.adminName,
        passwordHash: defaultPasswordHash,
        role: "ADMIN",
        position: "MANAGER",
        organizationId: org.id,
        mustChangePassword: false,
      },
    });

    // Rooms for this workspace
    for (const room of ws.rooms) {
      const r = await prisma.room.upsert({
        where: { slug: room.slug },
        update: {
          name: room.name,
          description: room.description,
          capacity: room.capacity,
          type: room.type,
          pricePerHour: room.pricePerHour,
          imageUrl: room.imageUrl,
          organizationId: org.id,
          openTime: room.openTime ?? "08:00",
          closeTime: room.closeTime ?? "22:00",
        },
        create: {
          name: room.name,
          slug: room.slug,
          description: room.description,
          capacity: room.capacity,
          type: room.type,
          pricePerHour: room.pricePerHour,
          imageUrl: room.imageUrl,
          organizationId: org.id,
          openTime: room.openTime ?? "08:00",
          closeTime: room.closeTime ?? "22:00",
        },
      });
      seededRooms[room.slug] = r.id;
    }

    // Facilities, Menus & Menu Packages for this workspace
    for (const fac of ws.facilities) {
      const existing = await prisma.facility.findFirst({
        where: { name: fac.name, organizationId: org.id },
      });
      if (existing) {
        const updated = await prisma.facility.update({
          where: { id: existing.id },
          data: {
            category: fac.category,
            price: fac.price,
            icon: fac.icon,
            description: fac.description ?? null,
            servings: fac.servings ?? null,
            imageUrl: fac.imageUrl ?? null,
            isAvailable: true,
          },
        });
        seededFacilities[`${ws.slug}:${fac.name}`] = updated.id;
      } else {
        const f = await prisma.facility.create({
          data: {
            name: fac.name,
            category: fac.category,
            price: fac.price,
            icon: fac.icon,
            description: fac.description ?? null,
            servings: fac.servings ?? null,
            imageUrl: fac.imageUrl ?? null,
            organizationId: org.id,
          },
        });
        seededFacilities[`${ws.slug}:${fac.name}`] = f.id;
      }
    }

    console.log(`✓ Seeded Workspace: ${ws.name} (${ws.rooms.length} rooms)`);
  }

  // 4. Sample Realistic Transactions for Financial & Spotify Wrapped Analytics
  const today = new Date();
  const formatYMD = (d: Date) => d.toISOString().split("T")[0];

  const dateOffset = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return formatYMD(d);
  };

  const sampleBookings = [
    {
      title: "Belajar Bareng UAS Algoritma & Struktur Data",
      wsSlug: "nugasspace",
      roomSlug: "nugasspace-discussion-room",
      date: dateOffset(1),
      startTime: "13:00",
      endTime: "16:00",
      hours: 3,
      cust: customer1,
      pjName: "Luqman Hakim",
      pjContact: "081234567890",
      purpose: "Diskusi persiapan ujian akhir semester mata kuliah Algoritma",
      addonName: "Proyektor Portable Full HD",
      method: "QRIS_SIMULASI",
      inv: "INV-202611-0001",
    },
    {
      title: "Sesi Deep Work Nugas Skripsi Bab 4",
      wsSlug: "nugasspace",
      roomSlug: "nugasspace-focus-pod",
      date: dateOffset(2),
      startTime: "09:00",
      endTime: "12:00",
      hours: 3,
      cust: customer2,
      pjName: "Raka Pratama",
      pjContact: "082345678901",
      purpose: "Fokus analisis data dan pembuatan grafik skripsi",
      addonName: "Paket Duo Nugas Hemat",
      method: "QRIS_SIMULASI",
      inv: "INV-202611-0002",
    },
    {
      title: "Workshop Desain UI/UX Figma untuk Pemula",
      wsSlug: "nugasspace",
      roomSlug: "nugasspace-mini-studio",
      date: dateOffset(3),
      startTime: "14:00",
      endTime: "18:00",
      hours: 4,
      cust: customer3,
      pjName: "Yudha Saputra",
      pjContact: "083456789012",
      purpose: "Pelatihan interaktif mendesain aplikasi mobile dengan Figma",
      addonName: "Proyektor Portable Full HD",
      method: "VA_SIMULASI",
      inv: "INV-202611-0003",
    },
    {
      title: "Pitching Deck & Demo Aplikasi BDL",
      wsSlug: "sinergi-lab",
      roomSlug: "sinergi-vip-room",
      date: dateOffset(1),
      startTime: "10:00",
      endTime: "12:00",
      hours: 2,
      cust: customer1,
      pjName: "Luqman Hakim",
      pjContact: "081234567890",
      purpose: "Presentasi akhir simulasi proyek startup di hadapan dosen penguji",
      addonName: "Live Production Video Switcher",
      method: "VA_SIMULASI",
      inv: "INV-202611-0004",
    },
    {
      title: "Rekaman Podcast TechTalk Episode 12",
      wsSlug: "sinergi-lab",
      roomSlug: "sinergi-podcast-studio",
      date: dateOffset(4),
      startTime: "13:00",
      endTime: "16:00",
      hours: 3,
      cust: customer2,
      pjName: "Raka Pratama",
      pjContact: "082345678901",
      purpose: "Rekaman podcast mingguan tentang tren AI & Web Development",
      addonName: "Paket 4x Shure SM7B Mic + Audio Interface",
      method: "QRIS_SIMULASI",
      inv: "INV-202611-0005",
    },
    {
      title: "Rapat Tahunan Rencana Kerja Startup 2027",
      wsSlug: "kolega-space",
      roomSlug: "kolega-boardroom",
      date: dateOffset(5),
      startTime: "09:00",
      endTime: "13:00",
      hours: 4,
      cust: customer3,
      pjName: "Yudha Saputra",
      pjContact: "083456789012",
      purpose: "Penyusunan anggaran dan target ekspansi pasar tahun depan",
      addonName: "Executive Coffee Break & Pastry",
      method: "VA_SIMULASI",
      inv: "INV-202611-0006",
    },
    {
      title: "Mini Seminar: Membangun SaaS dari Nol",
      wsSlug: "nalartemu",
      roomSlug: "nalartemu-event-hall",
      date: dateOffset(2),
      startTime: "13:00",
      endTime: "17:00",
      hours: 4,
      cust: customer1,
      pjName: "Luqman Hakim",
      pjContact: "081234567890",
      purpose: "Sharing session ekosistem teknologi untuk mahasiswa tingkat akhir",
      addonName: "Wireless Mic & Speaker Active",
      method: "QRIS_SIMULASI",
      inv: "INV-202611-0007",
    },
    {
      title: "Sesi Diskusi Komunitas Pengembang Web Surabaya",
      wsSlug: "selasar-koridor",
      roomSlug: "koridor-open-corner",
      date: dateOffset(3),
      startTime: "15:00",
      endTime: "18:00",
      hours: 3,
      cust: customer2,
      pjName: "Raka Pratama",
      pjContact: "082345678901",
      purpose: "Kumpul santai bulanan membahas Next.js & Turbopack",
      addonName: "Smart TV Presentation 65 Inch",
      method: "QRIS_SIMULASI",
      inv: "INV-202611-0008",
    },
  ];

  for (const b of sampleBookings) {
    const org = await prisma.organization.findUnique({ where: { slug: b.wsSlug } });
    const roomId = seededRooms[b.roomSlug];
    if (!org || !roomId) continue;

    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) continue;

    const basePrice = Number(room.pricePerHour) * b.hours;
    const facId = seededFacilities[`${b.wsSlug}:${b.addonName}`];
    let addonPrice = 0;
    let facObj = null;

    if (facId) {
      facObj = await prisma.facility.findUnique({ where: { id: facId } });
      if (facObj) addonPrice = Number(facObj.price);
    }

    const totalPrice = basePrice + addonPrice;
    const platformFee = Math.round(totalPrice * 0.1); // 10% Komisi Super Admin
    const vendorNet = totalPrice - platformFee; // 90% Hak Mitra

    // Check if booking already exists with this invoice
    const existingBooking = await prisma.booking.findFirst({
      where: { invoiceNumber: b.inv },
    });

    if (!existingBooking) {
      const createdBooking = await prisma.booking.create({
        data: {
          title: b.title,
          organizationId: org.id,
          roomId: room.id,
          date: b.date,
          startTime: b.startTime,
          endTime: b.endTime,
          durationHours: b.hours,
          purpose: b.purpose,
          pjName: b.pjName,
          pjContact: b.pjContact,
          status: "DIJADWALKAN",
          paymentStatus: "PAID",
          paymentMethod: b.method,
          paidAt: new Date(),
          invoiceNumber: b.inv,
          basePrice,
          addonPrice,
          totalPrice,
          platformFee,
          vendorNet,
          source: "USER",
          createdById: b.cust.id,
        },
      });

      if (facObj) {
        await prisma.bookingFacility.create({
          data: {
            bookingId: createdBooking.id,
            facilityId: facObj.id,
            quantity: 1,
            price: facObj.price,
            totalPrice: facObj.price,
          },
        });
      }
    }
  }

  console.log(`✓ Seeded 8 Realistic Booking Transactions with Financial Splits (10% / 90%)`);
  console.log("Seeding completed successfully! 🚀");
}

main()
  .catch((e) => {
    console.error("Error seeding data:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
