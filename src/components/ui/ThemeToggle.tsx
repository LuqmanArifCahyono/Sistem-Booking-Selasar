"use client";

import React, { useCallback, useSyncExternalStore } from "react";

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

  const toggleTheme = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    const doc = document.documentElement;
    const targetDark = !doc.classList.contains("dark");

    const applySwitch = () => {
      doc.classList.toggle("dark", targetDark);
      try {
        localStorage.setItem(THEME_KEY, targetDark ? "dark" : "light");
      } catch {
        // localStorage bisa diblokir (mode privat). Tema tetap berlaku untuk sesi ini.
      }
    };

    const viewDoc = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (typeof viewDoc.startViewTransition !== "function" || prefersReduced) {
      doc.classList.add("theme-swapping");
      applySwitch();
      window.setTimeout(() => doc.classList.remove("theme-swapping"), 200);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = viewDoc.startViewTransition(() => {
      applySwitch();
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 480,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Fallback jika animasi view transition dibatalkan
      });
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-surface-muted/90 text-foreground shadow-[0_4px_14px_rgba(12,59,46,0.08)] transition-all duration-300 hover:scale-105 hover:bg-brand-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 dark:bg-surface-muted dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)]"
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
