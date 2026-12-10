"use client";

import React, { useState } from "react";

export function HomeHeroSearch() {
  const [area, setArea] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [kapasitas, setKapasitas] = useState("");

  const dispatchSearch = (nextArea: string, nextDate: string, nextCap: string, scroll: boolean) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("veteranspace:search", {
          detail: { area: nextArea, date: nextDate, kapasitas: nextCap },
        }),
      );
    }
    if (scroll) {
      document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    dispatchSearch(area, tanggal, kapasitas, true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto grid w-full max-w-[1200px] gap-3 rounded-[24px] bg-surface p-3 text-left shadow-[0_14px_42px_rgba(0,0,0,0.08)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] sm:grid-cols-[1.35fr_1fr_0.8fr_auto] sm:items-end sm:gap-2 sm:p-3"
    >
      <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70">
        <span className="text-xs font-semibold text-foreground">Area</span>
        <input
          name="area"
          type="search"
          value={area}
          onChange={(e) => {
            const val = e.target.value;
            setArea(val);
            dispatchSearch(val, tanggal, kapasitas, false);
          }}
          placeholder="Cari kota atau daerah (mis. Surabaya, Sidoarjo, Mojokerto)"
          className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 placeholder:text-muted focus:outline-none focus:ring-0"
        />
      </label>
      <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70 sm:border-l sm:border-line">
        <span className="text-xs font-semibold text-foreground">Tanggal</span>
        <input
          name="tanggal"
          type="date"
          value={tanggal}
          onChange={(e) => {
            const val = e.target.value;
            setTanggal(val);
            dispatchSearch(area, val, kapasitas, false);
          }}
          className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 focus:outline-none focus:ring-0"
        />
      </label>
      <label className="flex min-h-14 flex-col justify-center rounded-2xl px-3.5 transition-colors focus-within:bg-surface-muted/70 sm:border-l sm:border-line">
        <span className="text-xs font-semibold text-foreground">Kapasitas</span>
        <select
          name="kapasitas"
          value={kapasitas}
          onChange={(e) => {
            const val = e.target.value;
            setKapasitas(val);
            dispatchSearch(area, tanggal, val, false);
          }}
          className="w-full border-0 bg-transparent p-0 pt-1 text-sm text-foreground/85 focus:outline-none focus:ring-0"
        >
          <option value="">Berapa orang</option>
          <option value="1">1–4 orang</option>
          <option value="5">5–10 orang</option>
          <option value="11">11+ orang</option>
        </select>
      </label>
      <button
        type="submit"
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#FFBA00] px-6 text-sm font-semibold text-[#1C1C1C] shadow-[0_8px_20px_rgba(255,186,0,0.22)] transition-all hover:-translate-y-0.5 hover:bg-[#FFD04D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFBA00] cursor-pointer"
      >
        Cari ruang
      </button>
    </form>
  );
}
