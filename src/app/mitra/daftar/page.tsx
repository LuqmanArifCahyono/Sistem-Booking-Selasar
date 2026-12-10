import type { Metadata } from "next";
import { connection } from "next/server";
import { getSessionUser } from "@/lib/session";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { AmbientBackground } from "@/components/ui/AmbientBackground";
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
    <div className="relative isolate min-h-screen bg-background text-foreground flex flex-col">
      <AmbientBackground />
      <PublicNavbar activePath="/mitra" user={user} />
      <div className="relative z-10 flex-1 flex flex-col">
        <PartnerRegisterClient />
      </div>
      <PublicFooter />
    </div>
  );
}
