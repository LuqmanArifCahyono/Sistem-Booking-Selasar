/**
 * Auth.js (Node runtime) — provider kredensial dengan bcrypt + Prisma.
 */

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { cookies } from "next/headers";
import { authConfig } from "./auth.config";
import { prisma } from "./db";
import { verifyPassword } from "./password";
import { loginSchema } from "./validators";
import {
  DEVICE_SECRET_COOKIE,
  extractCookieFromHeader,
  passwordVersionHash,
  verifyDeviceRememberToken,
} from "./device-remember";
import type { Position, Role } from "@/types/domain";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Akun VeteranSpace",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Sandi", type: "password" },
        deviceRememberToken: { label: "Token Perangkat", type: "text" },
      },
      async authorize(raw, request) {
        const rawRememberToken =
          typeof raw?.deviceRememberToken === "string"
            ? raw.deviceRememberToken.trim()
            : "";

        if (rawRememberToken) {
          let deviceSecret = extractCookieFromHeader(
            request?.headers?.get("cookie"),
            DEVICE_SECRET_COOKIE,
          );
          if (!deviceSecret) {
            try {
              const store = await cookies();
              deviceSecret = store.get(DEVICE_SECRET_COOKIE)?.value ?? null;
            } catch {
              deviceSecret = null;
            }
          }

          const verified = verifyDeviceRememberToken(rawRememberToken, deviceSecret);
          if (!verified) return null;

          const rememberedUser = await prisma.user.findUnique({
            where: { id: verified.userId },
            include: { organization: true },
          });

          if (
            !rememberedUser ||
            !rememberedUser.isActive ||
            passwordVersionHash(rememberedUser.passwordHash) !== verified.pwv
          ) {
            return null;
          }

          return {
            id: rememberedUser.id,
            email: rememberedUser.email,
            name: rememberedUser.name,
            role: rememberedUser.role as Role,
            position: (rememberedUser.position as Position | null) ?? null,
            organizationId: rememberedUser.organizationId,
            organizationName: rememberedUser.organization?.name ?? null,
            mustChangePassword: rememberedUser.mustChangePassword,
          };
        }

        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          include: { organization: true },
        });

        if (!user || !user.isActive) return null;

        const rawPass = parsed.data.password;
        const trimmedPass = rawPass.trim();
        const passwordMatches =
          (await verifyPassword(rawPass, user.passwordHash)) ||
          (trimmedPass !== rawPass &&
            (await verifyPassword(trimmedPass, user.passwordHash)));
        if (!passwordMatches) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as Role,
          position: (user.position as Position | null) ?? null,
          organizationId: user.organizationId,
          organizationName: user.organization?.name ?? null,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
});
