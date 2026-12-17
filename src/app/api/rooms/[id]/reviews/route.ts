import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  fail,
  firstIssueMessage,
  ok,
  readJson,
  requireActor,
  toErrorResponse,
} from "@/lib/http";
import { recordAudit } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";

const createReviewSchema = z.object({
  rating: z.coerce
    .number()
    .int("Rating harus berupa bilangan bulat.")
    .min(1, "Rating minimal 1 bintang.")
    .max(5, "Rating maksimal 5 bintang."),
  reasonTag: z
    .string()
    .trim()
    .min(2, "Pilih atau isi tag alasan penilaian.")
    .max(80, "Tag alasan maksimal 80 karakter."),
  comment: z
    .string()
    .trim()
    .min(5, "Ulasan minimal 5 karakter.")
    .max(600, "Ulasan maksimal 600 karakter."),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id: roomId } = await context.params;
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, name: true, isActive: true },
    });

    if (!room || !room.isActive) {
      return fail("Ruangan tidak ditemukan.", 404);
    }

    const reviews = await prisma.roomReview.findMany({
      where: { roomId },
      include: {
        user: { select: { id: true, name: true, imageUrl: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const total = reviews.length;
    const avgRating =
      total > 0
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / total) * 10) / 10
        : 0;

    return ok({
      roomId: room.id,
      roomName: room.name,
      reviewCount: total,
      avgRating,
      reviews: reviews.map((r) => ({
        id: r.id,
        roomId: r.roomId,
        rating: r.rating,
        reasonTag: r.reasonTag,
        sentiment: r.sentiment,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        userName: r.user.name,
        userImageUrl: r.user.imageUrl,
      })),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const actor = await requireActor();
    const rl = checkRateLimit(`room-review:${actor.id}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      return fail("Terlalu banyak ulasan dikirim dalam waktu singkat. Coba lagi nanti.", 429);
    }

    const { id: roomId } = await context.params;
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, name: true, organizationId: true, isActive: true },
    });

    if (!room || !room.isActive || !room.organizationId) {
      return fail("Ruangan tidak ditemukan atau tidak aktif.", 404);
    }

    const body = await readJson(request);
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Isian ulasan tidak valid."), 422);
    }

    const sentiment = parsed.data.rating >= 4 ? "POSITIVE" : "NEGATIVE";

    const created = await prisma.roomReview.create({
      data: {
        roomId: room.id,
        organizationId: room.organizationId,
        userId: actor.id,
        rating: parsed.data.rating,
        reasonTag: parsed.data.reasonTag,
        sentiment,
        comment: parsed.data.comment,
      },
      include: {
        user: { select: { name: true, imageUrl: true } },
      },
    });

    await recordAudit({
      actorId: actor.id,
      action: "ROOM_REVIEW_CREATE",
      entity: "Room",
      entityId: room.id,
      after: {
        roomName: room.name,
        rating: created.rating,
        reasonTag: created.reasonTag,
      },
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(
      {
        id: created.id,
        roomId: created.roomId,
        rating: created.rating,
        reasonTag: created.reasonTag,
        sentiment: created.sentiment,
        comment: created.comment,
        createdAt: created.createdAt.toISOString(),
        userName: created.user.name,
        userImageUrl: created.user.imageUrl,
      },
      201,
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
