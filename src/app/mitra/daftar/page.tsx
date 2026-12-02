import type { Metadata } from "next";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PartnerRegisterClient } from "@/components/mitra/PartnerRegisterClient";

export const metadata: Metadata = {
  title: "Gabung Jadi Mitra — VeteranSpace Surabaya",
  description:
    "Daftarkan coworking space, study cafe, atau studio kreatif Anda di VeteranSpace Surabaya dan kelola reservasi serta laporan penghasilan otomatis.",
};

export const instant = false;

export default async function MitraDaftarPage() {
  await connection();
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicNavbar activePath="/mitra" user={user} />
      <PartnerRegisterClient />
    </div>
  );
}
