"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  REMEMBERED_UPDATED_EVENT,
  readRememberedAccounts,
  rememberCurrentDeviceSession,
  removeRememberedAccount,
  type RememberedDeviceAccount,
} from "@/lib/device-remember-client";
import { homePathForRole } from "@/lib/roles";
import { PasswordInput } from "@/components/ui/PasswordInput";
import type { Role } from "@/types/domain";

export type AuthModalTab = "login" | "register";

interface AuthModalContextValue {
  isOpen: boolean;
  activeTab: AuthModalTab;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  activeTab: "login",
  openAuthModal: () => {},
  closeAuthModal: () => {},
});

export function useAuthModal() {
  return useContext(AuthModalContext);
}

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AuthModalTab>("login");

  // State masuk
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedDeviceAccount[]>([]);

  // State daftar penyewa baru
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");

  const openAuthModal = useCallback((tab: AuthModalTab = "login") => {
    setActiveTab(tab);
    setError(null);
    setNotice(null);
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    setError(null);
  }, []);

  // Sinkronkan akun yang pernah login pada perangkat ini saja (localStorage)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncRemembered = () => {
      setRememberedAccounts(readRememberedAccounts());
    };
    const timer = window.setTimeout(syncRemembered, 0);
    window.addEventListener(REMEMBERED_UPDATED_EVENT, syncRemembered);
    window.addEventListener("storage", syncRemembered);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REMEMBERED_UPDATED_EVENT, syncRemembered);
      window.removeEventListener("storage", syncRemembered);
    };
  }, []);

  // Buka popup otomatis jika diarahkan dari rute terproteksi (mis. /?auth=login)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get("auth");
    if (authParam === "login" || authParam === "register") {
      params.delete("auth");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
      const timer = window.setTimeout(() => {
        setActiveTab(authParam);
        setIsOpen(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeAuthModal]);

  function switchTab(nextTab: AuthModalTab) {
    setActiveTab(nextTab);
    setError(null);
    setNotice(null);
  }

  async function finalizeLoginSuccess() {
    await rememberCurrentDeviceSession();
    const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
    const session = await sessionRes.json();
    const role = session?.user?.role as Role | undefined;

    setIsSubmitting(false);
    setIsOpen(false);

    if (role === "ADMIN" || role === "SUPER_ADMIN") {
      router.push(homePathForRole(role));
    }
    router.refresh();
  }

  async function handleRememberedLogin(account: RememberedDeviceAccount) {
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const result = await signIn("credentials", {
        deviceRememberToken: account.rememberToken,
        redirect: false,
      });

      if (!result || result.error) {
        removeRememberedAccount(account.id);
        setEmail(account.email);
        setError("Sesi cepat perangkat ini telah kedaluwarsa atau sandi berubah. Masukkan kata sandi untuk masuk kembali.");
        setIsSubmitting(false);
        return;
      }

      await finalizeLoginSuccess();
    } catch {
      setError("Gagal menghubungi server. Periksa koneksi lalu coba lagi.");
      setIsSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Isi alamat email dan kata sandi terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Email atau kata sandi tidak cocok, atau akun mitra masih menunggu persetujuan.");
        setIsSubmitting(false);
        return;
      }

      await finalizeLoginSuccess();
    } catch {
      setError("Gagal menghubungi server. Periksa koneksi lalu coba lagi.");
      setIsSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setError("Lengkapi nama lengkap, email, dan kata sandi.");
      return;
    }
    if (regPassword.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (regPassword !== regConfirm) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          password: regPassword,
          confirmPassword: regConfirm,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error ?? "Pendaftaran gagal. Coba gunakan email lain.");
        setIsSubmitting(false);
        return;
      }

      // Langsung login otomatis agar penyewa langsung aktif di halaman yang sama
      const autoLogin = await signIn("credentials", {
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        redirect: false,
      });

      if (autoLogin && !autoLogin.error) {
        setIsSubmitting(false);
        setIsOpen(false);
        router.refresh();
        return;
      }

      setEmail(regEmail.trim().toLowerCase());
      setPassword(regPassword);
      setActiveTab("login");
      setNotice("Akun berhasil dibuat. Silakan masuk memakai akun baru Anda.");
    } catch {
      setError("Gagal menghubungi server. Coba lagi sesaat.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const isRegisterTab = activeTab === "register";

  return (
    <AuthModalContext.Provider value={{ isOpen, activeTab, openAuthModal, closeAuthModal }}>
      {children}

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center pt-20 sm:pt-24 pb-6 px-4 bg-black/65"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuthModal();
          }}
        >
          <div className="relative w-full max-w-md rounded-panel bg-surface text-foreground shadow-2xl max-h-[calc(100dvh-7.5rem)] sm:max-h-[calc(100dvh-8.5rem)] flex flex-col overflow-hidden">
            {/* Header Modal */}
            <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0">
                  <Image src="/images/veteranspace-logo.svg" alt="Logo VeteranSpace" fill sizes="36px" className="object-cover" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#FFBA00] dark:text-[#FFBA00] block">
                    VeteranSpace
                  </span>
                  <h2 id="auth-popup-title" className="text-base font-bold text-foreground truncate">
                    {isRegisterTab ? "Buat Akun Baru" : "Masuk ke VeteranSpace"}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Tutup jendela masuk"
                className="p-2 rounded-full bg-surface-muted hover:bg-[#8A8A8A]/20 text-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
              >
                <svg
                  aria-hidden="true"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Tab Switcher */}
            <div className="px-6 pt-3 pb-2 border-b border-line bg-background/60 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => switchTab("login")}
                className={`flex-1 py-2 px-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "login"
                    ? "bg-[#FFBA00] text-[#1C1C1C]"
                    : "text-muted hover:text-foreground hover:bg-surface-muted"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => switchTab("register")}
                className={`flex-1 py-2 px-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "register"
                    ? "bg-[#FFBA00] text-[#1C1C1C]"
                    : "text-muted hover:text-foreground hover:bg-surface-muted"
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 overflow-y-auto no-scrollbar flex-1 space-y-4">
              {notice && (
                <div
                  role="status"
                  className="p-3 rounded-control bg-status-done/15 text-status-done text-xs font-medium"
                >
                  {notice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-control bg-red-500/12 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium"
                >
                  {error}
                </div>
              )}

              {isRegisterTab ? (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="popup-reg-name" className="block text-xs font-semibold text-foreground mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="popup-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Misal: Nadia Putri"
                      className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="popup-reg-email" className="block text-xs font-semibold text-foreground mb-1">
                      Alamat Email
                    </label>
                    <input
                      id="popup-reg-email"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="popup-reg-pass" className="block text-xs font-semibold text-foreground mb-1">
                        Kata Sandi (min. 8)
                      </label>
                      <PasswordInput
                        id="popup-reg-pass"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="popup-reg-confirm" className="block text-xs font-semibold text-foreground mb-1">
                        Ulangi Sandi
                      </label>
                      <PasswordInput
                        id="popup-reg-confirm"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Ketik ulang sandi"
                        className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-11 py-2.5 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? "Membuat Akun..." : "Daftar & Langsung Masuk"}
                  </button>

                  <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-muted">Punya tempat workspace / kafe?</span>
                    <Link
                      href="/mitra/daftar"
                      onClick={closeAuthModal}
                      className="font-semibold text-[#FFBA00] dark:text-[#FFBA00] hover:underline"
                    >
                      Daftarkan Mitra →
                    </Link>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-muted leading-relaxed">
                    Masuk menggunakan akun penyewa, pengelola mitra, atau super admin. Sistem akan menyesuaikan tampilan secara otomatis sesuai peran akun Anda.
                  </p>

                  {/* We remember you — hanya menampilkan akun yang pernah masuk di perangkat ini */}
                  {rememberedAccounts.length > 0 && (
                    <div className="p-3.5 rounded-control bg-surface-muted text-xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-foreground tracking-tight">
                          We remember you
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                          Perangkat ini
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {rememberedAccounts.map((acc) => {
                          const initial = acc.name.trim().charAt(0).toUpperCase() || "U";
                          return (
                            <div
                              key={acc.id}
                              className="group relative inline-flex items-center rounded-full border border-line bg-surface pl-1.5 pr-7 py-1 shadow-xs hover:border-[#FFBA00] transition-colors"
                            >
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleRememberedLogin(acc)}
                                className="flex items-center gap-2 text-left cursor-pointer disabled:opacity-50"
                              >
                                {acc.imageUrl ? (
                                  <img
                                    src={acc.imageUrl}
                                    alt={acc.name}
                                    className="h-7 w-7 rounded-full object-cover shrink-0 border border-line"
                                  />
                                ) : (
                                  <span className="h-7 w-7 rounded-full bg-[#FFBA00] text-[#1C1C1C] font-bold text-[11px] flex items-center justify-center shrink-0">
                                    {initial}
                                  </span>
                                )}
                                <span className="min-w-0">
                                  <span className="block text-xs font-bold text-foreground leading-tight max-w-[130px] truncate">
                                    {acc.name}
                                  </span>
                                  <span className="block text-[10px] text-muted leading-tight max-w-[130px] truncate">
                                    {acc.roleLabel}
                                  </span>
                                </span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Lupakan ${acc.name} dari perangkat ini`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeRememberedAccount(acc.id);
                                }}
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full text-muted hover:text-foreground hover:bg-surface-muted flex items-center justify-center text-xs leading-none cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                    <div>
                      <label htmlFor="popup-login-email" className="block text-xs font-semibold text-foreground mb-1">
                        Alamat Email
                      </label>
                      <input
                        id="popup-login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        autoComplete="email"
                        className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="popup-login-password" className="block text-xs font-semibold text-foreground mb-1">
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          id="popup-login-password"
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          autoComplete="current-password"
                          className="w-full rounded-control bg-surface-muted px-3.5 py-2.5 pr-16 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/40"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted hover:text-foreground px-1.5 py-1 cursor-pointer"
                        >
                          {showPassword ? "Tutup" : "Lihat"}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full min-h-11 py-2.5 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting ? "Memverifikasi..." : "Masuk"}
                    </button>
                  </form>

                  <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-muted">Ingin bermitra membuka workspace?</span>
                    <Link
                      href="/mitra/daftar"
                      onClick={closeAuthModal}
                      className="font-semibold text-[#FFBA00] dark:text-[#FFBA00] hover:underline"
                    >
                      Daftarkan Mitra →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AuthModalContext.Provider>
  );
}
