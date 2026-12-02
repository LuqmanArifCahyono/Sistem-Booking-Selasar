"use client";

import { SHOW_DEMO_ACCOUNTS } from "@/lib/demo-mode";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { homePathForRole } from "@/lib/roles";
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

  // Buka popup otomatis jika diarahkan dari rute terproteksi (mis. /?auth=login)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get("auth");
    if (authParam === "login" || authParam === "register") {
      setActiveTab(authParam);
      setIsOpen(true);
      params.delete("auth");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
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

  function applyPreset(presetEmail: string, presetPassword: string) {
    setEmail(presetEmail);
    setPassword(presetPassword);
    setError(null);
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

      const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await sessionRes.json();
      const role = session?.user?.role as Role | undefined;

      setIsSubmitting(false);
      setIsOpen(false);

      if (role === "ADMIN" || role === "SUPER_ADMIN") {
        router.push(homePathForRole(role));
      }
      router.refresh();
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuthModal();
          }}
        >
          <div className="relative w-full max-w-md rounded-panel bg-surface border border-line text-foreground shadow-xl max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Header Modal */}
            <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-line shrink-0">
                  <Image src="/hanni.jpg" alt="Logo VeteranSpace" fill className="object-cover" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                    VeteranSpace Surabaya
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
                className="p-2 rounded-control border border-line bg-background hover:bg-surface-muted text-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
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
                className={`flex-1 py-2 px-2.5 rounded-control text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "login"
                    ? "bg-amber-500 text-slate-950"
                    : "text-muted hover:text-foreground hover:bg-surface-muted"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => switchTab("register")}
                className={`flex-1 py-2 px-2.5 rounded-control text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === "register"
                    ? "bg-amber-500 text-slate-950"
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
                  className="p-3 rounded-control bg-status-done/10 border border-status-done/30 text-status-done text-xs font-medium"
                >
                  {notice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-control bg-status-cancelled/10 border border-status-cancelled/30 text-status-cancelled text-xs font-medium"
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
                      className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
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
                      className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="popup-reg-pass" className="block text-xs font-semibold text-foreground mb-1">
                        Kata Sandi (min. 8)
                      </label>
                      <input
                        id="popup-reg-pass"
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="popup-reg-confirm" className="block text-xs font-semibold text-foreground mb-1">
                        Ulangi Sandi
                      </label>
                      <input
                        id="popup-reg-confirm"
                        type="password"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        placeholder="Ketik ulang sandi"
                        className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-11 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? "Membuat Akun..." : "Daftar & Langsung Masuk"}
                  </button>

                  <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-muted">Punya tempat workspace / kafe?</span>
                    <Link
                      href="/mitra/daftar"
                      onClick={closeAuthModal}
                      className="font-semibold text-amber-700 dark:text-amber-400 hover:underline"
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

                  {/* Preset Uji Cepat — hilang di build produksi */}
                  {SHOW_DEMO_ACCOUNTS && (
                  <div className="p-3 rounded-control bg-background border border-line text-xs">
                    <span className="font-semibold block text-muted mb-2">
                      Akun Pengujian Cepat:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyPreset("mahasiswa@campusspace.id", "user12345")}
                        className="px-2.5 py-1 rounded-control bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-semibold hover:bg-amber-500/25 cursor-pointer"
                      >
                        Penyewa (Luqman)
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset("admin.nugasspace@campusspace.id", "admin12345")}
                        className="px-2.5 py-1 rounded-control bg-surface border border-line text-foreground font-medium hover:bg-surface-muted cursor-pointer"
                      >
                        Admin NugasSpace
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset("admin.koridor@campusspace.id", "admin12345")}
                        className="px-2.5 py-1 rounded-control bg-surface border border-line text-foreground font-medium hover:bg-surface-muted cursor-pointer"
                      >
                        Admin Koridor
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset("superadmin@campusspace.id", "superadmin2026")}
                        className="px-2.5 py-1 rounded-control bg-surface border border-line text-foreground font-medium hover:bg-surface-muted cursor-pointer"
                      >
                        Super Admin
                      </button>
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
                        className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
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
                          className="w-full rounded-control border border-line bg-background px-3.5 py-2.5 pr-16 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-amber-500"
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
                      className="w-full min-h-11 py-2.5 rounded-control bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting ? "Memverifikasi..." : "Masuk"}
                    </button>
                  </form>

                  <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-muted">Ingin bermitra membuka workspace?</span>
                    <Link
                      href="/mitra/daftar"
                      onClick={closeAuthModal}
                      className="font-semibold text-amber-700 dark:text-amber-400 hover:underline"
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
