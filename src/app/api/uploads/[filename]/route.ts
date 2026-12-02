import { readFile } from "node:fs/promises";
import path from "node:path";

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  props: { params: Promise<{ filename: string }> },
) {
  try {
    const { filename } = await props.params;
    if (!filename || !/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) {
      return new Response("Not found", { status: 404 });
    }

    const safeBase = path.basename(filename);
    const ext = path.extname(safeBase).toLowerCase();
    const mime = EXT_TO_MIME[ext];
    if (!mime) {
      return new Response("Unsupported media type", { status: 415 });
    }

    const filePath = path.join(process.cwd(), "public", "uploads", safeBase);
    const buffer = await readFile(filePath);

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
