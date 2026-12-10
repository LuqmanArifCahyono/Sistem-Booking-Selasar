import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  DEVICE_REMEMBER_MAX_AGE_SEC,
  DEVICE_SECRET_COOKIE,
  createDeviceSecret,
  signDeviceRememberToken,
} from "@/lib/device-remember";
import { fail, toErrorResponse } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return fail("Sesi tidak aktif.", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        imageUrl: true,
        role: true,
        isActive: true,
        passwordHash: true,
        organization: { select: { name: true } },
      },
    });

    if (!user || !user.isActive) {
      return fail("Akun tidak ditemukan atau tidak aktif.", 404);
    }

    const cookieStore = await cookies();
    let deviceSecret = cookieStore.get(DEVICE_SECRET_COOKIE)?.value;
    if (!deviceSecret || deviceSecret.length < 32) {
      deviceSecret = createDeviceSecret();
    }

    const rememberToken = signDeviceRememberToken({
      userId: user.id,
      deviceSecret,
      passwordHash: user.passwordHash,
    });

    if (!rememberToken) {
      return fail("Konfigurasi keamanan perangkat belum siap.", 503);
    }

    const roleLabel =
      user.role === "SUPER_ADMIN"
        ? "Super Admin"
        : user.role === "ADMIN"
          ? user.organization?.name
            ? `Admin ${user.organization.name}`
            : "Admin Mitra"
          : "Penyewa";

    const response = NextResponse.json({
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        roleLabel,
        organizationName: user.organization?.name ?? null,
        imageUrl: user.imageUrl ?? null,
        rememberToken,
        lastUsedAt: Date.now(),
      },
    });

    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const isHttps = forwardedProto === "https" || request.url.startsWith("https://");

    response.cookies.set(DEVICE_SECRET_COOKIE, deviceSecret, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: DEVICE_REMEMBER_MAX_AGE_SEC,
      secure: isHttps,
    });

    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
