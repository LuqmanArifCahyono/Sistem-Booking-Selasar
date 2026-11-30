export interface OccupiedAgenda {
  time: string;
  agendaTitle: string;
  organization: string;
}

export interface DaySchedule {
  dayLabel: string;
  dateFormatted: string;
  occupiedAgendas: OccupiedAgenda[];
}

export interface QuickAccount {
  id: string;
  name: string;
  shortName: string;
  identifier: string;
  passwordDemo: string;
}

export const DEFAULT_TODAY_ISO = "2026-11-30";
export const DEFAULT_TOMORROW_ISO = "2026-12-01";

export const INDONESIAN_DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export const LOGIN_SCHEDULE_DATA: Record<"hariIni" | "besok", DaySchedule> = {
  hariIni: {
    dayLabel: "Hari Ini",
    dateFormatted: "Senin, 30/11/2026",
    occupiedAgendas: [
      {
        time: "09:00–12:00",
        agendaTitle: "NugasSpace (Focus Pod) — Sesi Deep Work Skripsi",
        organization: "NugasSpace",
      },
      {
        time: "13:00–16:00",
        agendaTitle: "NugasSpace (Discussion Room) — Belajar Bareng UAS Algoritma",
        organization: "NugasSpace",
      },
      {
        time: "10:00–12:00",
        agendaTitle: "Sinergi Lab (VIP Room) — Pitching Deck Proyek BDL",
        organization: "Sinergi Lab",
      },
    ],
  },
  besok: {
    dayLabel: "Besok",
    dateFormatted: "Selasa, 01/12/2026",
    occupiedAgendas: [
      {
        time: "13:00–17:00",
        agendaTitle: "NalarTemu (Event Hall) — Mini Seminar: Membangun SaaS dari Nol",
        organization: "NalarTemu",
      },
      {
        time: "15:00–18:00",
        agendaTitle: "Selasar Koridor (Open Corner) — Diskusi Komunitas Pengembang Web",
        organization: "Selasar Koridor",
      },
    ],
  },
};

const DYNAMIC_OCCUPIED_VARIATIONS: OccupiedAgenda[][] = [
  [
    {
      time: "09:00–12:00",
      agendaTitle: "NugasSpace (Mini Studio) — Workshop Desain UI/UX Figma",
      organization: "NugasSpace",
    },
    {
      time: "14:00–16:00",
      agendaTitle: "Kolega Space (Boardroom) — Rapat Rencana Kerja Startup",
      organization: "Kolega",
    },
  ],
  [
    {
      time: "10:00–12:30",
      agendaTitle: "Sinergi Lab (Podcast Studio) — Rekaman Podcast TechTalk Ep. 12",
      organization: "Sinergi Lab",
    },
    {
      time: "13:30–16:00",
      agendaTitle: "Selasar Koridor (Presentation Room) — Demo Produk Mahasiswa",
      organization: "Selasar Koridor",
    },
  ],
  [],
];

export function getScheduleByDate(isoDate: string): DaySchedule {
  if (isoDate === DEFAULT_TODAY_ISO) {
    return LOGIN_SCHEDULE_DATA.hariIni;
  }
  if (isoDate === DEFAULT_TOMORROW_ISO) {
    return LOGIN_SCHEDULE_DATA.besok;
  }

  const parts = isoDate.split("-");
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);

    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      const dateObj = new Date(year, month - 1, day);
      const dayIndex = dateObj.getDay();
      const dayName = INDONESIAN_DAY_NAMES[dayIndex] || "Hari";
      const dateFormatted = `${dayName}, ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;

      const variationIndex =
        Math.abs(day * 3 + month * 5 + year) % DYNAMIC_OCCUPIED_VARIATIONS.length;
      return {
        dayLabel: dayName,
        dateFormatted,
        occupiedAgendas: DYNAMIC_OCCUPIED_VARIATIONS[variationIndex],
      };
    }
  }

  return LOGIN_SCHEDULE_DATA.hariIni;
}

export const QUICK_ACCOUNTS: QuickAccount[] = [
  {
    id: "customer-1",
    name: "Luqman Customer",
    shortName: "Mahasiswa",
    identifier: "mahasiswa@campusspace.id",
    passwordDemo: "user12345",
  },
  {
    id: "customer-2",
    name: "Raka Pratama",
    shortName: "Raka",
    identifier: "raka@campusspace.id",
    passwordDemo: "user12345",
  },
  {
    id: "customer-3",
    name: "Yudha Saputra",
    shortName: "Yudha",
    identifier: "yudha@campusspace.id",
    passwordDemo: "user12345",
  },
];

export const LOGIN_FEATURE_POINTS = [
  {
    number: "01",
    title: "Cek ketersediaan 5 workspace Surabaya secara langsung",
    description:
      "Bandingkan jadwal kosong antar ruangan mulai dari focus pod hingga executive boardroom.",
  },
  {
    number: "02",
    title: "Tambah fasilitas pendukung dan bayar instan",
    description:
      "Pilih proyektor, paket kopi, atau audio podcast dengan estimasi biaya transparan dan invoice otomatis.",
  },
  {
    number: "03",
    title: "Terkoneksi otomatis ke pengelola mitra",
    description:
      "Reservasi langsung terkunci pada kalender mitra tanpa perlu chat manual satu per satu.",
  },
];
