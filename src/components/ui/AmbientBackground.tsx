"use client";

import React from "react";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";

/**
 * Latar dekoratif bernuansa palet VeteranSpace (#8A8A8A, #1C1C1C, #FFBA00, #FFBA00)
 * dengan gradient lembut dan elemen parallax yang selaras dengan header katalog.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden sm:block"
    >
      {/* Gradient atas lembut menyatu ke latar putih / charcoal gelap */}
      <div className="absolute inset-x-0 top-0 h-[560px] bg-gradient-to-b from-[#8A8A8A]/[0.09] via-[#FFBA00]/[0.035] to-transparent dark:from-[#8A8A8A]/[0.12] dark:via-[#1C1C1C]/25 dark:to-transparent" />

      {/* Gradient aksen kanan bawah halus */}
      <div className="absolute inset-x-0 bottom-0 h-[360px] bg-gradient-to-t from-[#FFBA00]/[0.05] to-transparent dark:from-[#1C1C1C]/35 dark:to-transparent" />

      {/* Orb Parallax Tengah — posisi lebih ke tengah */}
      <ParallaxLayer
        speed={-0.12}
        maxOffset={100}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <div className="h-64 w-64 rounded-full bg-[#FFBA00]/14 blur-3xl dark:bg-[#FFBA00]/12 sm:h-80 sm:w-80" />
      </ParallaxLayer>
    </div>
  );
}
