"use client";

import React from "react";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";

/**
 * Latar dekoratif bernuansa palet VeteranSpace (#6D9773, #0C3B2E, #FFBA00, #FFBA00)
 * dengan gradient lembut dan elemen parallax yang selaras dengan header katalog.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Gradient atas lembut menyatu ke latar putih / dark forest */}
      <div className="absolute inset-x-0 top-0 h-[560px] bg-gradient-to-b from-[#6D9773]/[0.09] via-[#FFBA00]/[0.035] to-transparent dark:from-[#6D9773]/[0.12] dark:via-[#0C3B2E]/25 dark:to-transparent" />

      {/* Gradient aksen kanan bawah halus */}
      <div className="absolute inset-x-0 bottom-0 h-[360px] bg-gradient-to-t from-[#FFBA00]/[0.05] to-transparent dark:from-[#0C3B2E]/35 dark:to-transparent" />

      {/* Orb Parallax Kiri Atas */}
      <ParallaxLayer speed={-0.18} maxOffset={120} className="absolute -left-28 top-10">
        <div className="h-80 w-80 rounded-full bg-[#6D9773]/18 blur-3xl dark:bg-[#6D9773]/18 sm:h-[420px] sm:w-[420px]" />
      </ParallaxLayer>

      {/* Orb Parallax Kanan Atas */}
      <ParallaxLayer speed={0.14} maxOffset={110} className="absolute -right-24 top-24">
        <div className="h-72 w-72 rounded-full bg-[#FFBA00]/15 blur-3xl dark:bg-[#FFBA00]/12 sm:h-96 sm:w-96" />
      </ParallaxLayer>

      {/* Orb Parallax Tengah Bawah */}
      <ParallaxLayer speed={-0.12} maxOffset={100} className="absolute bottom-8 left-1/3">
        <div className="h-64 w-64 rounded-full bg-[#FFBA00]/14 blur-3xl dark:bg-[#FFBA00]/12 sm:h-80 sm:w-80" />
      </ParallaxLayer>

      {/* Aksen Geometris Mengambang */}
      <ParallaxLayer speed={0.22} maxOffset={110} className="hidden lg:block absolute right-14 top-72">
        <div className="h-14 w-14 rounded-2xl rotate-12 bg-[#FFBA00]/20 blur-[2px]" />
      </ParallaxLayer>
      <ParallaxLayer speed={-0.24} maxOffset={110} className="hidden lg:block absolute left-14 top-56">
        <div className="h-10 w-10 rounded-full bg-[#6D9773]/24 blur-[1px]" />
      </ParallaxLayer>
    </div>
  );
}
