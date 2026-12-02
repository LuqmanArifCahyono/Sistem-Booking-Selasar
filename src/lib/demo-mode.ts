/**
 * Akun demo/uji cepat hanya ditampilkan di lingkungan pengembangan.
 *
 * Di build produksi (`next build`) blok ini tidak dirender sama sekali,
 * kecuali kamu sengaja menyalakan NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true.
 */
export const SHOW_DEMO_ACCOUNTS =
  process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true" ||
  process.env.NODE_ENV !== "production";
