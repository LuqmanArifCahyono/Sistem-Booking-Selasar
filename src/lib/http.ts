/**
 * Pembantu route handler: sesi, terjemahan error, dan bentuk respons seragam.
 */

import { NextResponse } from "next/server";
import { getActor } from "./session";
import { BookingError } from "./bookings";
import { UserError } from "./users";
import { ForbiddenError, type Actor } from "./rbac";

export class UnauthorizedError extends Error {
  constructor(message = "Anda harus masuk terlebih dahulu.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(message: string, status: number): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status });
}

/** Ambil aktor dari sesi, atau lempar 401. */
export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new UnauthorizedError();
  return actor;
}

export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof UnauthorizedError) return fail(error.message, 401);
  if (error instanceof ForbiddenError) return fail(error.message, 403);
  if (error instanceof BookingError) return fail(error.message, error.status);
  if (error instanceof UserError) return fail(error.message, error.status);

  console.error("[api] kesalahan tak terduga", error);
  return fail("Terjadi kesalahan pada server. Coba lagi.", 500);
}

/** Baca body JSON dengan aman. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BookingError("Body permintaan bukan JSON yang valid.", 400);
  }
}

// ---------------------------------------------------------------------------
// Pesan validasi
// ---------------------------------------------------------------------------

/** Pesan bawaan Zod selalu berbahasa Inggris dan tidak layak tampil ke pengguna. */
const ZOD_DEFAULT_MESSAGE =
  /^(invalid input|invalid option|invalid value|invalid enum|too small|too big|required|expected |unrecognized|string must|number must|invalid date|invalid format)/i;

/** Nama isian dalam bahasa manusia, dipakai saat Zod memakai pesan bawaannya. */
const FIELD_LABELS: Record<string, string> = {
  name: "nama",
  title: "nama kegiatan",
  email: "email",
  password: "sandi",
  newPassword: "sandi baru",
  confirmPassword: "konfirmasi sandi",
  currentPassword: "sandi saat ini",
  price: "harga",
  pricePerHour: "tarif per jam",
  capacity: "kapasitas",
  description: "deskripsi",
  servings: "rekomendasi jumlah orang",
  category: "kategori",
  date: "tanggal",
  startTime: "jam mulai",
  endTime: "jam selesai",
  openTime: "jam buka",
  closeTime: "jam tutup",
  roomId: "ruangan",
  organizationId: "workspace",
  pjName: "nama penanggung jawab",
  pjContact: "nomor kontak",
  quantity: "jumlah",
};

/**
 * Ambil pesan validasi pertama yang layak dibaca manusia.
 *
 * Pesan kustom dari skema (sudah berbahasa Indonesia) dipakai apa adanya.
 * Pesan bawaan Zod diterjemahkan menjadi kalimat Indonesia yang menyebut
 * nama isian, supaya pengguna tidak pernah melihat "Invalid input".
 */
export function firstIssueMessage(
  error: { issues: Array<{ message?: string; code?: string; path?: PropertyKey[] }> },
  fallback = "Data yang dikirim tidak valid.",
): string {
  const issue = error.issues?.[0];
  if (!issue) return fallback;

  const raw = (issue.message ?? "").trim();
  if (raw && !ZOD_DEFAULT_MESSAGE.test(raw)) return raw;

  const path = (issue.path ?? []).map(String).filter(Boolean).join(".");
  const label = FIELD_LABELS[path] ?? path;

  switch (issue.code) {
    case "invalid_type":
      return label
        ? `Isian ${label} belum diisi atau formatnya tidak sesuai.`
        : fallback;
    case "too_small":
      return label ? `Nilai ${label} terlalu kecil.` : fallback;
    case "too_big":
      return label ? `Nilai ${label} terlalu besar.` : fallback;
    case "invalid_value":
    case "invalid_enum_value":
      return label ? `Pilihan ${label} tidak dikenali.` : fallback;
    case "invalid_format":
    case "invalid_string":
      return label ? `Format ${label} tidak valid.` : fallback;
    default:
      return fallback;
  }
}
