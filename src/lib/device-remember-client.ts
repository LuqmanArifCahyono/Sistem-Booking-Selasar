export const REMEMBERED_STORAGE_KEY = "vs_remembered_accounts_v1";
export const REMEMBERED_UPDATED_EVENT = "vs-remembered-updated";
const MAX_REMEMBERED_ON_DEVICE = 5;

export interface RememberedDeviceAccount {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  organizationName?: string | null;
  imageUrl?: string | null;
  rememberToken: string;
  lastUsedAt: number;
}

function notifyUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(REMEMBERED_UPDATED_EVENT));
  }
}

export function readRememberedAccounts(): RememberedDeviceAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REMEMBERED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RememberedDeviceAccount =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          typeof item.email === "string" &&
          typeof item.roleLabel === "string" &&
          typeof item.rememberToken === "string",
      )
      .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
      .slice(0, MAX_REMEMBERED_ON_DEVICE);
  } catch {
    return [];
  }
}

export function saveRememberedAccount(
  entry: RememberedDeviceAccount,
): RememberedDeviceAccount[] {
  if (typeof window === "undefined") return [];
  const current = readRememberedAccounts().filter(
    (item) => item.id !== entry.id && item.email.toLowerCase() !== entry.email.toLowerCase(),
  );
  const next = [{ ...entry, lastUsedAt: Date.now() }, ...current].slice(
    0,
    MAX_REMEMBERED_ON_DEVICE,
  );
  try {
    window.localStorage.setItem(REMEMBERED_STORAGE_KEY, JSON.stringify(next));
    notifyUpdated();
  } catch {
    // Abaikan kuota penyimpanan penuh
  }
  return next;
}

export function removeRememberedAccount(idOrEmail: string): RememberedDeviceAccount[] {
  if (typeof window === "undefined") return [];
  const lower = idOrEmail.toLowerCase();
  const next = readRememberedAccounts().filter(
    (item) => item.id !== idOrEmail && item.email.toLowerCase() !== lower,
  );
  try {
    window.localStorage.setItem(REMEMBERED_STORAGE_KEY, JSON.stringify(next));
    notifyUpdated();
  } catch {
    // Abaikan
  }
  return next;
}

export async function rememberCurrentDeviceSession(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch("/api/auth/remember-device", {
      method: "POST",
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { account?: RememberedDeviceAccount };
    if (data?.account?.rememberToken) {
      saveRememberedAccount(data.account);
    }
  } catch {
    // Gagal menyimpan ingat perangkat tidak boleh memblokir proses masuk utama
  }
}
