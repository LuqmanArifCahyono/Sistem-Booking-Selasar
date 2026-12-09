"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Pengalih tema terang/gelap tanpa teks label.
 * Menampilkan transisi halus ikon matahari <-> bulan, kursor pointer,
 * serta animasi berkedip saat perubahan tema dipicu.
 */

const THEME_KEY = "veteranspace_theme";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

/** Di server belum ada tema, jadi anggap terang (sesuai default produk). */
function getServerSnapshot(): boolean {
  return false;
}

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [isBlinking, setIsBlinking] = useState(false);
  const blinkTimerRef = useRef<number | null>(null);
  // Satu transisi pada satu waktu: klik saat animasi berjalan diabaikan agar
  // tema tidak pernah berakhir di kondisi yang tidak sesuai keinginan pengguna.
  const busyRef = useRef(false);

  useEffect(() => {
    return () => {
      if (blinkTimerRef.current !== null) {
        window.clearTimeout(blinkTimerRef.current);
      }
    };
  }, []);

  const toggleTheme = useCallback(() => {
    if (busyRef.current) return;

    const doc = document.documentElement;
    const targetDark = !doc.classList.contains("dark");

    const applySwitch = () => {
      // Transisi warna dimatikan satu frame supaya pergantian tema terjadi di
      // balik overlay yang menutup penuh (tanpa crossfade abu-abu).
      doc.classList.add("theme-swapping");
      doc.classList.toggle("dark", targetDark);
      try {
        localStorage.setItem(THEME_KEY, targetDark ? "dark" : "light");
      } catch {
        // localStorage bisa diblokir (mode privat). Tema tetap berlaku untuk sesi ini.
      }
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => doc.classList.remove("theme-swapping"));
      });
    };

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      applySwitch();
      return;
    }

    busyRef.current = true;
    setIsBlinking(true);

    const layer = doc.querySelector<HTMLElement>(".theme-reveal-layer");
    if (layer) {
      layer.classList.toggle("dark", targetDark);
      layer.classList.toggle("theme-force-light", !targetDark);
    }

    doc.classList.remove("theme-ripple-trigger");
    void doc.offsetWidth;
    doc.classList.add("theme-ripple-trigger");

    const container = doc.querySelector<HTMLElement>(".theme-reveal-container");
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;

      if (blinkTimerRef.current !== null) {
        window.clearTimeout(blinkTimerRef.current);
        blinkTimerRef.current = null;
      }
      container?.removeEventListener("animationend", onAnimationEnd);

      // Tukar tema tepat ketika gelombang sudah menutup layar.
      applySwitch();
      doc.classList.remove("theme-ripple-trigger");
      if (layer) layer.classList.remove("dark", "theme-force-light");
      setIsBlinking(false);
      busyRef.current = false;
    };

    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target === container) finish();
    };

    container?.addEventListener("animationend", onAnimationEnd);
    // Jaring pengaman bila animationend tidak datang (mis. tab tidak aktif).
    blinkTimerRef.current = window.setTimeout(finish, 600);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-surface-muted/90 text-foreground shadow-[0_4px_14px_rgba(12,59,46,0.08)] transition-all duration-300 hover:scale-105 hover:bg-brand-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 dark:bg-surface-muted dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)] ${
        isBlinking ? "animate-theme-blink" : ""
      }`}
      title={isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
      aria-label={isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        {/* Ikon Matahari (Mode Terang) -> Smooth morph out saat masuk Mode Gelap */}
        <svg
          aria-hidden="true"
          className={`absolute h-5 w-5 text-[#FFBA00] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:text-[#FFBA00] ${
            isDark
              ? "rotate-90 scale-0 opacity-0"
              : "rotate-0 scale-100 opacity-100"
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="4" fill="#FFBA00" stroke="#FFBA00" strokeWidth={1.6} />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"
          />
        </svg>

        {/* Ikon Bulan Sabit (Mode Gelap) -> Smooth morph in saat masuk Mode Gelap */}
        <svg
          aria-hidden="true"
          className={`absolute h-5 w-5 text-[#FFBA00] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
            isDark
              ? "rotate-0 scale-100 opacity-100"
              : "-rotate-90 scale-0 opacity-0"
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="rgba(255, 186, 0, 0.22)"
            d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
          />
          <circle
            cx="17.5"
            cy="6.5"
            r="1"
            fill="#FFBA00"
            stroke="none"
            className={`transition-opacity duration-500 ${isDark ? "opacity-100" : "opacity-0"}`}
          />
        </svg>
      </span>
    </button>
  );
}
