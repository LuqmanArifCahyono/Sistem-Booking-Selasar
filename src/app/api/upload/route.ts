import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { fail, ok, requireActor, toErrorResponse } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const MAX_AUTH_FILE_BYTES = 10 * 1024 * 1024; // 10 MB (pengguna terautentikasi)
const MAX_PUBLIC_FILE_BYTES = 3 * 1024 * 1024; // 3 MB (pendaftaran mitra publik)

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function hasValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === "jpg") return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === "png") {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === "gif") {
    const hdr = buf.subarray(0, 6).toString("ascii");
    return hdr === "GIF87a" || hdr === "GIF89a";
  }
  if (ext === "webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const uploadContext = formData.get("context");
    const isPartnerRegistration = uploadContext === "partner_registration";

    // Pengajuan mitra publik boleh mengunggah banner/logo sebelum punya akun aktif,
    // tetapi dibatasi laju per IP dan ukuran file lebih kecil agar storage tidak disalahgunakan.
    if (isPartnerRegistration) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`upload:partner:${ip}`, 10, 15 * 60 * 1000);
      if (!rl.allowed) {
        return fail("Terlalu banyak unggahan dari perangkat Anda. Coba lagi beberapa menit lagi.", 429);
      }
    } else {
      await requireActor();
    }

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return fail("Berkas foto wajib dipilih.", 400);
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return fail("Format foto harus JPG, PNG, WebP, atau GIF.", 422);
    }

    if (file.size === 0) {
      return fail("Berkas foto kosong.", 422);
    }

    const maxBytes = isPartnerRegistration ? MAX_PUBLIC_FILE_BYTES : MAX_AUTH_FILE_BYTES;
    if (file.size > maxBytes) {
      return fail(
        isPartnerRegistration
          ? "Ukuran foto pendaftaran mitra maksimal 3 MB."
          : "Ukuran foto maksimal 10 MB.",
        422,
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    if (!hasValidImageMagicBytes(buffer, ext)) {
      return fail("Isi berkas bukan file gambar yang valid.", 422);
    }

    const filename = `img-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;

    if (process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL && process.env.BLOB_STORE_ID)) {
      const blob = await put(`uploads/${filename}`, buffer, {
        access: "public",
        contentType: file.type,
      });
      return ok({ url: blob.url, filename }, 201);
    }

    if (process.env.VERCEL) {
      return fail(
        "Penyimpanan foto cloud (BLOB_READ_WRITE_TOKEN) belum dikonfigurasi pada project Vercel.",
        500,
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const targetPath = path.join(uploadDir, filename);

    await writeFile(targetPath, buffer);

    return ok({ url: `/api/uploads/${filename}`, filename }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
