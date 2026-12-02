import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fail, ok, requireActor, toErrorResponse } from "@/lib/http";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
      return fail("Hanya pengelola mitra atau super admin yang dapat mengunggah foto.", 403);
    }

    const formData = await request.formData();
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

    if (file.size > MAX_FILE_BYTES) {
      return fail("Ukuran foto maksimal 5 MB.", 422);
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const filename = `img-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
    const targetPath = path.join(uploadDir, filename);

    const bytes = await file.arrayBuffer();
    await writeFile(targetPath, Buffer.from(bytes));

    return ok({ url: `/api/uploads/${filename}`, filename }, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
