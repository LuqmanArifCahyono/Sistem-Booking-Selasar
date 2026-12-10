"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  REMEMBERED_UPDATED_EVENT,
  readRememberedAccounts,
  rememberCurrentDeviceSession,
  removeRememberedAccount,
  type RememberedDeviceAccount,
} from "@/lib/device-remember-client";
import { homePathForRole } from "@/lib/roles";
import type { Role } from "@/types/domain";

interface LoginFormProps {
  portal?: "user" | "admin";
}

export function LoginForm({ portal = "user" }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedDeviceAccount[]>([]);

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

  const notice = searchParams.get("ganti")
    ? "Sandi berhasil diganti. Masuk kembali memakai sandi baru."
    : searchParams.get("terdaftar")
      ? "Akun berhasil dibuat. Masuk memakai email dan sandi yang kamu daftarkan."
      : searchParams.get("sesi")
        ? "Sesi sebelumnya sudah tidak berlaku. Silakan masuk kembali."
        : null;

  async function finalizeLoginRedirect() {
    await rememberCurrentDeviceSession();
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    const session = await response.json();

    if (!session?.user) {
      setError("Sesi gagal dibuat. Coba lagi.");
      setIsSubmitting(false);
      return;
    }

    if (callbackUrl && callbackUrl.startsWith("/")) {
      router.replace(callbackUrl);
    } else {
      router.replace(homePathForRole(session.user.role as Role));
    }
    router.refresh();
  }

  async function handleRememberedLogin(account: RememberedDeviceAccount) {
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await signIn("credentials", {
        deviceRememberToken: account.rememberToken,
        redirect: false,
      });

      if (!result || result.error) {
        removeRememberedAccount(account.id);
        setEmail(account.email);
        setError("Sesi cepat perangkat ini telah kedaluwarsa. Silakan masukkan kata sandi.");
        setIsSubmitting(false);
        return;
      }

      await finalizeLoginRedirect();
    } catch {
      setError("Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.");
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Isi email dan sandi terlebih dahulu.");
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
        setError("Email atau sandi tidak cocok. Periksa kembali.");
        setIsSubmitting(false);
        return;
      }

      await finalizeLoginRedirect();
    } catch {
      setError("Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.");
      setIsSubmitting(false);
    }
  }

  const isAdmin = portal === "admin";

  return (
    <div
      className={`w-full rounded-panel border bg-surface text-foreground p-6 sm:p-8 shadow-sm transition-colors ${
        isAdmin ? "border-amber-500/40" : "border-line"
      }`}
    >
      {/* Header Badge */}
      <div className="flex items-center justify-between gap-2.5 mb-2">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-control font-bold text-xs ${
              isAdmin
                ? "bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300"
                : "bg-accent/10 border border-accent/20 text-accent"
            }`}
          >
            {isAdmin ? "ADM" : "ID"}
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            {isAdmin ? "Portal Pengelola & Super Admin" : "Portal Penyewa / Pelanggan"}
          </span>
        </div>

        <span
          className={`text-xs font-semibold px-2.5 py-0.5 rounded-control ${
            isAdmin
              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {isAdmin ? "Area Khusus Mitra" : "Publik"}
        </span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        {isAdmin ? "Masuk ke Panel Pengelola" : "Masuk ke VeteranSpace"}
      </h1>
      <p className="mt-2 text-sm text-muted leading-relaxed">
        {isAdmin
          ? "Kelola ruangan workspace, rekap peminjaman, dan pantau bagi hasil komisi 10% platform."
          : "Sewa ruang meeting, focus pod nugas, dan studio kreatif terbaik di Surabaya secara instan."}
      </p>

      {/* We remember you — khusus akun yang pernah login di perangkat ini */}
      {rememberedAccounts.length > 0 && (
        <div className="mt-4 p-3.5 rounded-control bg-surface-muted/70 border border-line text-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-foreground">We remember you</span>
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

      {notice && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-status-done/30 bg-status-done/10 p-3.5 text-sm font-medium text-status-done flex items-start gap-2.5"
        >
          <svg className="h-5 w-5 shrink-0 text-status-done mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold">
            Alamat Email
          </label>
          <div className="relative">
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError(null);
              }}
              placeholder={isAdmin ? "admin@workspace.id" : "nama@student.kampus.ac.id"}
              aria-invalid={error ? "true" : "false"}
              className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted/70 transition-all focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 hover:border-line-hover"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold">
            Kata Sandi
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Masukkan kata sandi"
              aria-invalid={error ? "true" : "false"}
              className="w-full rounded-xl border border-line bg-surface py-3 pl-4 pr-12 text-sm text-foreground placeholder:text-muted/70 transition-all focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 hover:border-line-hover"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
            >
              {showPassword ? (
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M3 3l18 18" />
                </svg>
              ) : (
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-status-cancelled/30 bg-status-cancelled/10 p-3.5 text-sm font-medium text-status-cancelled flex items-start gap-2.5 animate-in fade-in duration-200"
          >
            <svg className="h-5 w-5 shrink-0 text-status-cancelled mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={`flex min-h-12 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold shadow-xs transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${
            isAdmin
              ? "bg-amber-500 hover:bg-amber-600 text-black font-bold"
              : "bg-accent hover:bg-accent-hover text-accent-foreground"
          }`}
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Memverifikasi kredensial...
            </span>
          ) : (
            isAdmin ? "Masuk ke Panel Pengelola" : "Masuk ke VeteranSpace"
          )}
        </button>
      </form>

      {/* Switch Portal Link */}
      <div className="mt-6 border-t border-line/60 pt-4 flex flex-col gap-2.5 text-xs">
        {isAdmin ? (
          <div className="flex items-center justify-between">
            <span className="text-muted">Bukan pengelola workspace?</span>
            <Link
              href="/login"
              className="font-semibold text-amber-400 hover:underline inline-flex items-center gap-1 group"
            >
              Masuk Portal Penyewa
              <span className="transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-muted">Belum punya akun?</span>
              <Link
                href="/register"
                className="font-semibold text-accent hover:underline inline-flex items-center gap-1 group"
              >
                Daftar Akun Penyewa
                <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
            <div className="flex items-center justify-between border-t border-line/40 pt-2 text-muted">
              <span>Pengelola Mitra / Super Admin?</span>
              <Link
                href="/admin/login"
                className="font-semibold text-amber-500 dark:text-amber-400 hover:underline inline-flex items-center gap-1 group"
              >
                Masuk Portal Admin
                <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
