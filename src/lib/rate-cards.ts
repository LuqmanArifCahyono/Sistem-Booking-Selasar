export type SubscriptionPlanId = "1_MONTH" | "3_MONTHS" | "6_MONTHS" | "12_MONTHS";

export interface RateCardPlan {
  id: SubscriptionPlanId;
  label: string;
  durationMonths: number;
  monthlyRate: number;
  totalPrice: number;
  discountLabel: string | null;
  highlight: boolean;
  summary: string;
  features: string[];
}

export const RATE_CARD_PLANS: RateCardPlan[] = [
  {
    id: "1_MONTH",
    label: "Paket 1 Bulan",
    durationMonths: 1,
    monthlyRate: 250000,
    totalPrice: 250000,
    discountLabel: null,
    highlight: false,
    summary: "Fleksibel untuk mencoba ekosistem booking & F&B VeteranSpace.",
    features: [
      "Listing aktif di katalog utama VeteranSpace",
      "Kalender slot real-time & anti-bentrok",
      "Order menu kafe & paket rombongan terintegrasi",
      "Laporan keuangan & grafik siap unduh",
    ],
  },
  {
    id: "3_MONTHS",
    label: "Paket 3 Bulan",
    durationMonths: 3,
    monthlyRate: 225000,
    totalPrice: 675000,
    discountLabel: "Hemat 10%",
    highlight: false,
    summary: "Ideal untuk satu kuartal operasional study cafe & ruang meeting.",
    features: [
      "Semua fitur Paket 1 Bulan",
      "Prioritas tampil di pencarian & kalender",
      "Hemat Rp 75.000 selama masa aktif",
      "Notifikasi pengingat perpanjangan H-7",
    ],
  },
  {
    id: "6_MONTHS",
    label: "Paket 6 Bulan",
    durationMonths: 6,
    monthlyRate: 200000,
    totalPrice: 1200000,
    discountLabel: "Paling Populer · Hemat 20%",
    highlight: true,
    summary: "Pilihan favorit mitra semesteran kampus dengan efisiensi terbaik.",
    features: [
      "Semua fitur Paket 3 Bulan",
      "Potongan biaya lisensi Rp 300.000 per periode",
      "Analitik VeteranSpace Wrapped untuk tiap ruangan",
      "Dukungan onboarding menu & paket grup",
    ],
  },
  {
    id: "12_MONTHS",
    label: "Paket 1 Tahun",
    durationMonths: 12,
    monthlyRate: 175000,
    totalPrice: 2100000,
    discountLabel: "Hemat 30%",
    highlight: false,
    summary: "Komitmen penuh tahunan dengan tarif bulanan terendah untuk mitra.",
    features: [
      "Semua fitur Paket 6 Bulan",
      "Hemat hingga Rp 900.000 dibanding bulanan",
      "Perlindungan jadwal penuh sepanjang tahun akademik",
      "Rekap laporan tahunan lengkap dengan grafik",
    ],
  },
];

export const RATE_CARD_BY_ID: Record<string, RateCardPlan> = Object.fromEntries(
  RATE_CARD_PLANS.map((plan) => [plan.id, plan]),
);

export function getRateCardPlan(planId?: string | null): RateCardPlan {
  if (planId && RATE_CARD_BY_ID[planId]) return RATE_CARD_BY_ID[planId];
  return RATE_CARD_PLANS[0];
}
