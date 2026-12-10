import { z } from "zod";

export interface MitraProfileInfo {
  aboutStory: string;
  accessNote: string;
  operatingHours: {
    weekdays: string;
    weekend: string;
    holidayNote: string;
  };
  contact: {
    whatsapp: string;
    instagram: string;
    email: string;
    mapsUrl: string;
  };
  vibeTags: string[];
  buildingAmenities: string[];
  galleryUrls: string[];
  houseRules: string[];
}

export const DEFAULT_AMENITY_PRESETS = [
  "WiFi High-Speed 300 Mbps",
  "Stopkontak di Setiap Meja",
  "Mushola Nyaman",
  "Parkir Motor & Mobil",
  "AC Sentral & Ventilasi Baik",
  "Area Indoor & Outdoor",
  "Free Refill Air Mineral",
  "Toilet Bersih Terawat",
  "Loker Penyimpanan",
  "CCTV & Keamanan 24 Jam",
] as const;

export const DEFAULT_VIBE_PRESETS = [
  "Skripsi & Deep Work",
  "Rapat Tim Kecil",
  "Meeting Klien",
  "Podcast & Konten Kreatif",
  "Workshop & Pelatihan",
  "Kerja Remote / WFA",
] as const;

export const DEFAULT_HOUSE_RULES = [
  "Harap hadir minimal 10 menit sebelum sesi dimulai; toleransi keterlambatan 20 menit.",
  "Menjaga ketenangan di area Focus Pod & ruang kerja bersama.",
  "Dilarang merokok / vape di dalam ruangan ber-AC (tersedia area smoking khusus).",
  "Dilarang membawa makanan & minuman beraroma menyengat dari luar tanpa izin pengelola.",
  "Jaga kebersihan meja serta kembalikan peralatan/kabel pinjaman dalam kondisi baik.",
] as const;

export const mitraProfileInfoSchema = z.object({
  aboutStory: z.string().trim().max(2500).default(""),
  accessNote: z.string().trim().max(500).default(""),
  operatingHours: z
    .object({
      weekdays: z.string().trim().max(100).default("08.00 – 22.00 WIB"),
      weekend: z.string().trim().max(100).default("09.00 – 22.00 WIB"),
      holidayNote: z.string().trim().max(200).default("Tetap buka pada hari libur nasional kecuali pengumuman khusus."),
    })
    .default({
      weekdays: "08.00 – 22.00 WIB",
      weekend: "09.00 – 22.00 WIB",
      holidayNote: "Tetap buka pada hari libur nasional kecuali pengumuman khusus.",
    }),
  contact: z
    .object({
      whatsapp: z.string().trim().max(40).default(""),
      instagram: z.string().trim().max(80).default(""),
      email: z.string().trim().max(120).default(""),
      mapsUrl: z.string().trim().max(400).default(""),
    })
    .default({
      whatsapp: "",
      instagram: "",
      email: "",
      mapsUrl: "",
    }),
  vibeTags: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  buildingAmenities: z.array(z.string().trim().min(1).max(80)).max(16).default([]),
  galleryUrls: z.array(z.string().trim().min(1).max(500)).max(8).default([]),
  houseRules: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
});

export function buildFallbackProfileInfo(ctx: {
  name: string;
  city?: string | null;
  address?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  roomImages?: Array<string | null | undefined>;
}): MitraProfileInfo {
  const gallery = [
    ctx.imageUrl,
    ...(ctx.roomImages ?? []),
  ]
    .filter((u): u is string => Boolean(u && u.trim()))
    .filter((u, idx, arr) => arr.indexOf(u) === idx)
    .slice(0, 6);

  const cityLabel = ctx.city?.trim() || "Surabaya";
  const addrLabel = ctx.address?.trim() || `pusat aktivitas ${cityLabel}`;

  return {
    aboutStory:
      ctx.description?.trim() ||
      `${ctx.name} menghadirkan ruang kerja dan diskusi modern di ${cityLabel} yang dirancang untuk fokus individu, kerja tim, maupun pertemuan profesional dengan suasana nyaman dan konektivitas stabil.`,
    accessNote: `Berlokasi strategis di ${addrLabel}, ${cityLabel}. Mudah dijangkau kendaraan pribadi maupun transportasi online dengan area parkir memadai.`,
    operatingHours: {
      weekdays: "08.00 – 21.00 WIB",
      weekend: "09.00 – 21.00 WIB",
      holidayNote: "Buka seperti biasa di akhir pekan dan tanggal merah.",
    },
    contact: {
      whatsapp: "0812-3400-8899",
      instagram: `@${ctx.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 18) || "veteranspace"}.id`,
      email: "",
      mapsUrl: "",
    },
    vibeTags: ["Skripsi & Deep Work", "Rapat Tim Kecil", "Kerja Remote / WFA"],
    buildingAmenities: [
      "WiFi High-Speed 300 Mbps",
      "Stopkontak di Setiap Meja",
      "Mushola Nyaman",
      "Parkir Motor & Mobil",
      "AC Sentral & Ventilasi Baik",
      "Toilet Bersih Terawat",
    ],
    galleryUrls: gallery,
    houseRules: [...DEFAULT_HOUSE_RULES],
  };
}

export function normalizeMitraProfileInfo(
  raw: unknown,
  fallbackCtx: {
    name: string;
    city?: string | null;
    address?: string | null;
    description?: string | null;
    imageUrl?: string | null;
    roomImages?: Array<string | null | undefined>;
  },
): MitraProfileInfo {
  const fallback = buildFallbackProfileInfo(fallbackCtx);
  if (!raw || typeof raw !== "object") {
    return fallback;
  }

  const parsed = mitraProfileInfoSchema.safeParse(raw);
  if (!parsed.success) {
    return fallback;
  }

  const d = parsed.data;
  return {
    aboutStory: d.aboutStory || fallback.aboutStory,
    accessNote: d.accessNote || fallback.accessNote,
    operatingHours: {
      weekdays: d.operatingHours.weekdays || fallback.operatingHours.weekdays,
      weekend: d.operatingHours.weekend || fallback.operatingHours.weekend,
      holidayNote: d.operatingHours.holidayNote || fallback.operatingHours.holidayNote,
    },
    contact: {
      whatsapp: d.contact.whatsapp || "",
      instagram: d.contact.instagram || "",
      email: d.contact.email || "",
      mapsUrl: d.contact.mapsUrl || "",
    },
    vibeTags: d.vibeTags.length > 0 ? d.vibeTags : fallback.vibeTags,
    buildingAmenities:
      d.buildingAmenities.length > 0 ? d.buildingAmenities : fallback.buildingAmenities,
    galleryUrls: d.galleryUrls.length > 0 ? d.galleryUrls : fallback.galleryUrls,
    houseRules: d.houseRules.length > 0 ? d.houseRules : fallback.houseRules,
  };
}
