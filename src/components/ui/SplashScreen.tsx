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
        {/* Pop-out Logo dengan Efek Kilap Diagonal */}
        <div className="relative animate-splash-logo">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-amber-500/50 bg-surface shadow-lg">
            <Image
              src="/hanni.jpg"
              alt="Logo VeteranSpace"
              fill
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
              <span className="text-foreground">Veteran</span>
              <span className="text-amber-600 dark:text-amber-400">Space</span>
            </p>
          </div>

          <p className="text-xs sm:text-sm font-medium text-muted tracking-wide animate-splash-sub">
            Marketplace Workspace &amp; Venue Surabaya
          </p>
        </div>
      </div>
    </div>
  );
}
