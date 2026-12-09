"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";

export function SplashScreen() {
  const [phase, setPhase] = useState<"visible" | "exiting" | "done">("visible");

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const exitDelay = prefersReduced ? 300 : 1650;
    const unmountDelay = prefersReduced ? 450 : 2100;

    const exitTimer = window.setTimeout(() => setPhase("exiting"), exitDelay);
    const doneTimer = window.setTimeout(() => setPhase("done"), unmountDelay);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      role="status"
      aria-label="Memuat VeteranSpace"
      onClick={() => setPhase("done")}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6 select-none transition-all duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] ${
        phase === "exiting"
          ? "opacity-0 scale-[1.02] pointer-events-none"
          : "opacity-100 scale-100 cursor-pointer"
      }`}
    >
      <div className="flex flex-col items-center gap-5">
        {/* Pop-out Logo dengan Efek Kilap Diagonal (tanpa stroke border) */}
        <div className="relative animate-splash-logo">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-surface shadow-[0_14px_38px_rgba(0,0,0,0.16)]">
            <Image
              src="/hanni.jpg"
              alt="Logo VeteranSpace"
              fill
              sizes="(max-width: 640px) 96px, 112px"
              className="object-cover"
              priority
            />
            {/* Efek Mengkilap (Specular Sheen) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-splash-sheen"
            />
          </div>
        </div>

        {/* Animasi Tipografi VeteranSpace */}
        <div className="text-center space-y-1.5">
          <div className="overflow-hidden py-1">
            <p className="text-3xl sm:text-4xl font-bold tracking-tight animate-splash-word">
              <span className="text-[#1C1C1C] dark:text-[#F5F5F5]">Veteran</span>
              <span className="text-[#8A8A8A] dark:text-[#FFBA00]">Space</span>
            </p>
          </div>

          <p className="text-xs sm:text-sm font-medium text-muted tracking-wide animate-splash-sub">
            Booking workspace &amp; venue terpadu
          </p>
        </div>
      </div>
    </div>
  );
}
