import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { firstIssueMessage, fail, ok, readJson, toErrorResponse  } from "@/lib/http";
import { normalizeMitraProfileInfo } from "@/lib/mitra-profile";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getRateCardPlan } from "@/lib/subscription";
import { safeImageUrlSchema } from "@/lib/validators";

const partnerRegisterSchema = z.object({
  workspaceName: z.string().trim().min(3, "Nama tempat / workspace minimal 3 karakter.").max(120),
  shortName: z.string().trim().min(2, "Nama singkat minimal 2 karakter.").max(40),
  category: z.enum(["STUDY_CAFE", "COWORKING", "CREATIVE_HUB", "EXECUTIVE_LOUNGE"]).default("COWORKING"),
  address: z.string().trim().min(5, "Alamat lengkap tempat wajib diisi.").max(200),
  city: z.string().trim().min(2).max(60).default("Surabaya"),
  description: z.string().trim().min(15, "Deskripsi keunggulan tempat minimal 15 karakter.").max(1200),
  imageUrl: safeImageUrlSchema.optional().or(z.literal("")),
  vibeTags: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  buildingAmenities: z.array(z.string().trim().min(1).max(80)).max(16).optional(),
  roomName: z.string().trim().min(2, "Nama ruangan pertama minimal 2 karakter.").max(100),
  roomType: z.enum(["POD", "MEETING_ROOM", "STUDIO", "EVENT_SPACE"]).default("MEETING_ROOM"),
  roomCapacity: z.coerce.number().int().min(1, "Kapasitas minimal 1 orang.").max(500),
  roomPricePerHour: z.coerce.number().min(0, "Tarif per jam tidak boleh negatif.").max(10000000),
  subscriptionPlan: z.enum(["1_MONTH", "3_MONTHS", "6_MONTHS", "12_MONTHS"]).default("6_MONTHS"),
  adminName: z.string().trim().min(3, "Nama lengkap pengelola minimal 3 karakter.").max(100),
  adminEmail: z.string().trim().email("Format email pengelola tidak valid.").toLowerCase(),
  adminPhone: z
    .string()
    .trim()
    .min(8, "Nomor WhatsApp minimal 8 digit.")
    .max(20)
    .regex(/^[0-9+\-\s]+$/, "Nomor WhatsApp hanya boleh angka, +, -, dan spasi."),
  adminPassword: z.string().min(8, "Kata sandi pengelola minimal 8 karakter.").max(100),
});

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`partner:register:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return fail("Terlalu banyak pengajuan kemitraan dari perangkat Anda. Coba lagi nanti.", 429);
    }

    const body = await readJson(request);
    const parsed = partnerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return fail(firstIssueMessage(parsed.error, "Data pendaftaran mitra tidak valid."), 422);
    }

    const d = parsed.data;
    const plan = getRateCardPlan(d.subscriptionPlan);

    const [existingOrgName, existingUser] = await Promise.all([
      prisma.organization.findFirst({ where: { name: d.workspaceName } }),
      prisma.user.findUnique({ where: { email: d.adminEmail } }),
    ]);

    if (existingOrgName) {
      return fail("Nama tempat/workspace sudah terdaftar di VeteranSpace. Gunakan nama unik lain.", 409);
    }
    if (existingUser) {
      return fail("Email pengelola sudah digunakan akun lain. Silakan pakai email berbeda.", 409);
    }

    const baseSlug = toSlug(d.shortName || d.workspaceName) || `mitra-${Date.now()}`;
    const existingSlug = await prisma.organization.findUnique({ where: { slug: baseSlug } });
    const orgSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const roomSlug = `${orgSlug}-${toSlug(d.roomName) || "room"}-${Date.now().toString().slice(-3)}`;

    const passwordHash = await hashPassword(d.adminPassword);

    const created = await prisma.$transaction(async (tx) => {
      const orgImage = d.imageUrl?.trim() || "/images/workspaces/coworking-hub.webp";
      const roomImage = "/images/workspaces/meeting-boardroom.webp";
      const initialProfileInfo = normalizeMitraProfileInfo(
        {
          ...(d.vibeTags && d.vibeTags.length > 0 ? { vibeTags: d.vibeTags } : {}),
          ...(d.buildingAmenities && d.buildingAmenities.length > 0
            ? { buildingAmenities: d.buildingAmenities }
            : {}),
        },
        {
          name: d.workspaceName,
          city: d.city,
          address: d.address,
          description: d.description,
          imageUrl: orgImage,
          roomImages: [roomImage],
        },
      );

      const org = await tx.organization.create({
        data: {
          name: d.workspaceName,
          slug: orgSlug,
          shortName: d.shortName,
          faculty: d.category,
          description: d.description,
          address: d.address,
          city: d.city,
          imageUrl: orgImage,
          profileInfo: initialProfileInfo as unknown as object,
          rating: 4.9,
          isActive: false,
          approvalStatus: "PENDING",
          subscriptionPlan: plan.id,
          subscriptionFee: plan.monthlyRate,
          subscriptionStatus: "PENDING_APPROVAL",
          deletionStatus: "NONE",
        },
      });

      const room = await tx.room.create({
        data: {
          name: d.roomName,
          slug: roomSlug,
          type: d.roomType,
          capacity: d.roomCapacity,
          pricePerHour: d.roomPricePerHour,
          description: `Ruangan unggulan di ${d.workspaceName}.`,
          imageUrl: roomImage,
          organizationId: org.id,
          isActive: true,
        },
      });

      const manager = await tx.user.create({
        data: {
          name: d.adminName,
          email: d.adminEmail,
          phone: d.adminPhone,
          passwordHash,
          role: "ADMIN",
          position: "MANAGER",
          organizationId: org.id,
          isActive: false,
          mustChangePassword: false,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: manager.id,
          action: "PARTNER_REGISTER",
          entity: "Organization",
          entityId: org.id,
          after: JSON.stringify({
            workspaceName: org.name,
            plan: plan.id,
            adminEmail: manager.email,
          }),
        },
      });

      return { org, room, manager };
    });

    return ok(
      {
        id: created.org.id,
        name: created.org.name,
        slug: created.org.slug,
        approvalStatus: created.org.approvalStatus,
        subscriptionPlan: created.org.subscriptionPlan,
        adminEmail: created.manager.email,
      },
      201,
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
