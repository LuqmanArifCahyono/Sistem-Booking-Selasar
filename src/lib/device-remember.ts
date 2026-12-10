import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

export const DEVICE_SECRET_COOKIE = "vs_device_secret";
export const DEVICE_REMEMBER_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 hari

interface DeviceRememberPayload {
  uid: string;
  dh: string;
  pwv: string;
  iat: number;
  exp: number;
}

function getSigningSecret(): string | null {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  return secret && secret.trim().length >= 16 ? secret : null;
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function passwordVersionHash(passwordHash: string): string {
  return sha256Hex(passwordHash).slice(0, 12);
}

export function createDeviceSecret(): string {
  return randomBytes(32).toString("hex");
}

function signSegment(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function signDeviceRememberToken(params: {
  userId: string;
  deviceSecret: string;
  passwordHash: string;
}): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const now = Date.now();
  const payload: DeviceRememberPayload = {
    uid: params.userId,
    dh: sha256Hex(params.deviceSecret),
    pwv: passwordVersionHash(params.passwordHash),
    iat: now,
    exp: now + DEVICE_REMEMBER_MAX_AGE_SEC * 1000,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signSegment(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifyDeviceRememberToken(
  token: string,
  deviceSecret: string | null | undefined,
): { userId: string; pwv: string } | null {
  if (!token || !deviceSecret) return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment(encoded, secret);
  const aSig = Buffer.from(providedSig, "utf8");
  const bSig = Buffer.from(expectedSig, "utf8");
  if (aSig.length !== bSig.length || !timingSafeEqual(aSig, bSig)) {
    return null;
  }

  let parsed: DeviceRememberPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as DeviceRememberPayload;
  } catch {
    return null;
  }

  if (
    !parsed ||
    typeof parsed.uid !== "string" ||
    typeof parsed.dh !== "string" ||
    typeof parsed.pwv !== "string" ||
    typeof parsed.exp !== "number"
  ) {
    return null;
  }

  if (parsed.exp <= Date.now()) {
    return null;
  }

  const currentDeviceHash = sha256Hex(deviceSecret);
  const aDh = Buffer.from(parsed.dh, "utf8");
  const bDh = Buffer.from(currentDeviceHash, "utf8");
  if (aDh.length !== bDh.length || !timingSafeEqual(aDh, bDh)) {
    return null;
  }

  return { userId: parsed.uid, pwv: parsed.pwv };
}

export function extractCookieFromHeader(
  cookieHeader: string | null | undefined,
  cookieName: string,
): string | null {
  if (!cookieHeader) return null;
  const segments = cookieHeader.split(";");
  for (const segment of segments) {
    const trimmed = segment.trim();
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (key === cookieName) {
      try {
        return decodeURIComponent(trimmed.slice(eqIdx + 1).trim());
      } catch {
        return trimmed.slice(eqIdx + 1).trim();
      }
    }
  }
  return null;
}
