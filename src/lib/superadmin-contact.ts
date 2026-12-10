/**
 * Konfigurasi nomor WhatsApp Super Admin VeteranSpace.
 * Disimpan lewat env `NEXT_PUBLIC_SUPERADMIN_WHATSAPP` (format internasional tanpa `+`, mis. 6281234567890)
 * agar pengelola mitra dapat langsung mengonfirmasi pengajuan persetujuan lewat WhatsApp.
 */
export const SUPERADMIN_WHATSAPP_NUMBER = (
  process.env.NEXT_PUBLIC_SUPERADMIN_WHATSAPP ?? ""
).replace(/[^0-9]/g, "");

export function isSuperAdminWhatsAppConfigured(): boolean {
  return SUPERADMIN_WHATSAPP_NUMBER.length >= 8;
}

export function buildSuperAdminWhatsAppUrl(message: string): string | null {
  if (!isSuperAdminWhatsAppConfigured()) return null;
  return `https://wa.me/${SUPERADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
