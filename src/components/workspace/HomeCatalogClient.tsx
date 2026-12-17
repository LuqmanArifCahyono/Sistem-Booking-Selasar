"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ParallaxLayer } from "@/components/ui/ParallaxLayer";

export interface HomeWorkspaceCardData {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  faculty: string;
  description: string | null;
  address: string | null;
  city: string;
  rating: number;
  imageUrl: string | null;
  logoUrl?: string | null;
  sessions: number;
  rooms: Array<{
    id: string;
    name: string;
    pricePerHour: number;
    type: string;
    capacity: number;
  }>;
  facilities: Array<{
    id: string;
    name: string;
    price: number;
  }>;
}

const CATEGORY_FILTERS = [
  { id: "ALL", label: "Semua", icon: "layout-grid" },
  { id: "STUDY_CAFE", label: "Study Cafe", icon: "coffee" },
  { id: "COWORKING", label: "Coworking", icon: "monitor" },
  { id: "CREATIVE_HUB", label: "Creative Hub", icon: "sparkles" },
  { id: "EXECUTIVE_LOUNGE", label: "Executive Lounge", icon: "armchair" },
] as const;

function formatCurrency(amount: number) {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

/**
 * Split array menjadi baris-baris sesuai aturan auto-layout:
 * - Baris pertama: `firstRowSize` item (default 2)
 * - Baris kedua dan seterusnya: dimaksimalkan `maxPerRowAfterFirst` item per baris
 * - Sisa 1 item di baris terakhir: item ditengah dengan lebar lebih besar dari item biasa
 * - Sisa 2 item di baris terakhir: grid 2 kolom
 * Return array dari baris, masing-masing berisi { items, rowClass, itemClass }
 */
function chunkAutoLayout<T>(
  items: T[],
  opts: { firstRowSize?: number; maxPerRowAfterFirst?: number } = {},
): Array<{ items: T[]; rowClass: string; itemClass: string }> {
  const { firstRowSize = 2, maxPerRowAfterFirst = 3 } = opts;
  const result: Array<{ items: T[]; rowClass: string; itemClass: string }> = [];
  if (items.length === 0) return result;

  const actualFirstRowSize = items.length < firstRowSize ? items.length : firstRowSize;
  const firstRow = items.slice(0, actualFirstRowSize);

  // Jika seluruh list muat di baris pertama saja
  if (actualFirstRowSize === items.length) {
    if (firstRow.length === 1) {
      result.push({
        items: firstRow,
        rowClass: "flex justify-center",
        itemClass: "w-full md:w-2/3 lg:w-3/5",
      });
    } else if (firstRow.length === 2) {
      result.push({
        items: firstRow,
        rowClass: "grid grid-cols-1 md:grid-cols-2",
        itemClass: "",
      });
    } else {
      result.push({
        items: firstRow,
        rowClass: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        itemClass: "",
      });
    }
    return result;
  }

  // Grid untuk baris pertama sesuai jumlah item di baris tersebut
  const firstRowClass =
    firstRow.length === 1
      ? "flex justify-center"
      : firstRow.length === 2
        ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2"
        : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
  const firstItemClass = firstRow.length === 1 ? "w-full md:w-2/3 lg:w-3/5" : "";
  result.push({ items: firstRow, rowClass: firstRowClass, itemClass: firstItemClass });

  const remaining = items.slice(actualFirstRowSize);
  const totalRemaining = remaining.length;
  let offset = 0;

  while (offset < totalRemaining) {
    const isLastRow = offset + maxPerRowAfterFirst >= totalRemaining;
    const chunkSize = isLastRow ? totalRemaining - offset : maxPerRowAfterFirst;
    const row = remaining.slice(offset, offset + chunkSize);

    if (isLastRow && row.length === 1) {
      // 1 item: ditengah, lebar lebih besar dari item biasa
      result.push({
        items: row,
        rowClass: "flex justify-center",
        itemClass: "w-full md:w-2/3 lg:w-3/5",
      });
    } else if (isLastRow && row.length === 2) {
      // 2 item: grid 2 kolom
      result.push({
        items: row,
        rowClass: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2",
        itemClass: "",
      });
    } else {
      // Baris penuh 3 item
      result.push({
        items: row,
        rowClass: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        itemClass: "",
      });
    }

    offset += chunkSize;
  }

  return result;
}

function CategoryIcon({ name, active }: { name: string; active: boolean }) {
  const iconClass = `w-4 h-4 stroke-[1.75] shrink-0 ${
    active ? "text-foreground" : "text-foreground/55 group-hover:text-foreground"
  }`;

  switch (name) {
    case "layout-grid":
      return (
        <svg aria-hidden="true" className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <rect width="7" height="7" x="3" y="3" rx="1" />
          <rect width="7" height="7" x="14" y="3" rx="1" />
          <rect width="7" height="7" x="14" y="14" rx="1" />
          <rect width="7" height="7" x="3" y="14" rx="1" />
        </svg>
      );
    case "coffee":
      return (
        <svg aria-hidden="true" className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path d="M10 2v2" />
          <path d="M14 2v2" />
          <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
          <path d="M6 2v2" />
        </svg>
      );
    case "monitor":
      return (
        <svg aria-hidden="true" className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <rect width="20" height="14" x="2" y="3" rx="2" />
          <line x1="8" x2="16" y1="21" y2="21" />
          <line x1="12" x2="12" y1="17" y2="21" />
        </svg>
      );
    case "sparkles":
      return (
        <svg aria-hidden="true" className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" />
          <path d="M20 2v4" />
          <path d="M22 4h-4" />
          <circle cx="4" cy="20" r="2" />
        </svg>
      );
    case "armchair":
      return (
        <svg aria-hidden="true" className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" />
          <path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z" />
          <path d="M5 18v2" />
          <path d="M19 18v2" />
        </svg>
      );
    default:
      return null;
  }
}

export function HomeCatalogClient({
  workspaces,
}: {
  workspaces: HomeWorkspaceCardData[];
}) {
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [capacityFilter, setCapacityFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  useEffect(() => {
    const onSearch = (event: Event) => {
      const detail = (event as CustomEvent<{ area?: string; kapasitas?: string }>).detail;
      if (!detail) return;
      if (detail.area !== undefined) setAreaFilter(detail.area);
      if (detail.kapasitas !== undefined) setCapacityFilter(detail.kapasitas);
    };
    window.addEventListener("veteranspace:search", onSearch);
    return () => window.removeEventListener("veteranspace:search", onSearch);
  }, []);

  const availableCities = useMemo(() => {
    const set = new Set<string>();
    for (const ws of workspaces) {
      if (ws.city?.trim()) set.add(ws.city.trim());
    }
    return ["Surabaya", "Sidoarjo", "Mojokerto"].filter((c) => set.has(c)).concat(
      [...set].filter((c) => !["Surabaya", "Sidoarjo", "Mojokerto"].includes(c)),
    );
  }, [workspaces]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const areaQ = areaFilter.trim().toLowerCase();
    return workspaces.filter((ws) => {
      if (selectedCategory !== "ALL" && ws.faculty !== selectedCategory) {
        return false;
      }

      if (areaQ) {
        const areaHaystack = `${ws.city} ${ws.address ?? ""}`.toLowerCase();
        if (!areaHaystack.includes(areaQ)) return false;
      }

      if (capacityFilter) {
        const capMin = capacityFilter === "11" ? 11 : capacityFilter === "5" ? 5 : 1;
        const capMax = capacityFilter === "1" ? 4 : capacityFilter === "5" ? 10 : Infinity;
        const matchesRoom = ws.rooms.some((r) => r.capacity >= capMin && r.capacity <= capMax);
        if (!matchesRoom) return false;
      }

      if (!q) return true;

      const haystack = [
        ws.name,
        ws.shortName,
        ws.address ?? "",
        ws.city,
        ws.description ?? "",
        ws.faculty.replace(/_/g, " "),
        ...ws.rooms.map((r) => `${r.name} ${r.type} ${r.capacity} org`),
        ...ws.facilities.map((f) => f.name),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [workspaces, query, areaFilter, capacityFilter, selectedCategory]);

  const isUnfiltered = !query.trim() && !areaFilter.trim() && !capacityFilter && selectedCategory === "ALL";
  const featuredTwo = isUnfiltered ? filtered.slice(0, 2) : [];
  const remaining = isUnfiltered ? filtered.slice(2) : filtered;

  const renderWorkspaceCard = (
    ws: HomeWorkspaceCardData,
    featured: boolean,
    rankIndex: number,
  ) => {
    const prices = ws.rooms.map((r) => r.pricePerHour);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;

    return (
      <article
        key={ws.id}
        className="group rounded-[22px] bg-surface overflow-hidden flex flex-col shadow-[0_8px_28px_rgba(0,0,0,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_44px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
      >
        <div
          className={`relative w-full overflow-hidden bg-surface-muted ${
            featured ? "h-56 sm:h-64" : "h-48"
          }`}
        >
          {ws.imageUrl ? (
            <img
              src={ws.imageUrl}
              alt={ws.name}
              loading={featured ? "eager" : "lazy"}
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted font-semibold text-sm">
              {ws.shortName}
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1C1C]/85 via-[#1C1C1C]/20 to-black/10 pointer-events-none" />

          {rankIndex === 0 && ws.sessions > 0 && isUnfiltered && (
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#FFBA00] text-[#1C1C1C] text-xs font-bold tracking-tight shadow-sm">
              #1 Terpopuler
            </div>
          )}
          {rankIndex === 1 && isUnfiltered && (
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#FFBA00]/90 text-[#1C1C1C] text-xs font-bold tracking-tight shadow-sm">
              #2 Terpopuler
            </div>
          )}

          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1C1C1C]/80 backdrop-blur-md text-xs font-semibold text-[#FFBA00] flex items-center gap-1 tabular-nums">
            <svg
              aria-hidden="true"
              className="w-3.5 h-3.5 text-[#FFBA00] fill-[#FFBA00]"
              viewBox="0 0 20 20"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <span>{ws.rating.toFixed(1)}</span>
          </div>

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs text-white">
            <span className="px-2.5 py-1 rounded-full bg-[#1C1C1C]/75 backdrop-blur-md font-semibold uppercase tracking-wider text-[11px] whitespace-nowrap">
              {ws.faculty.replace(/_/g, " ")}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1C1C1C]/75 backdrop-blur-md font-medium tabular-nums whitespace-nowrap shrink-0">
              {ws.rooms.length} ruangan
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 flex-1 flex flex-col">
          <div className="flex-1">
            <div className="flex items-start gap-3">
              {ws.logoUrl ? (
                <img
                  src={ws.logoUrl}
                  alt={`Logo ${ws.shortName}`}
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-10 rounded-xl object-cover shrink-0 border border-line bg-surface-muted shadow-xs"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1C1C1C] dark:bg-[#FFBA00] text-xs font-extrabold text-[#FFBA00] dark:text-[#1C1C1C] border border-line/40 shadow-xs"
                >
                  {ws.shortName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-foreground tracking-tight group-hover:text-[#8A8A8A] dark:group-hover:text-[#FFBA00] transition-colors truncate">
                  {ws.name}
                </h3>

                <p className="text-xs text-muted mt-1 flex items-center gap-1.5">
                  <svg
                    aria-hidden="true"
                    className="w-3.5 h-3.5 shrink-0 text-[#FFBA00]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                    />
                  </svg>
                  <span className="truncate">
                    {ws.address || "Area Pusat"}, {ws.city}
                  </span>
                </p>
              </div>
            </div>

            <p className="text-sm text-muted mt-3 line-clamp-2 leading-relaxed">
              {ws.description}
            </p>

            <div className="mt-4 pt-3.5 border-t border-line flex flex-wrap gap-1.5">
              {ws.rooms.map((r) => (
                <span
                  key={r.id}
                  className="px-2.5 py-1 rounded-full text-xs bg-surface-muted text-foreground/90 tabular-nums"
                >
                  {r.name} ({r.capacity} org)
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 sm:mt-6 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs font-medium text-muted block">Tarif per jam</span>
              <span className="text-sm sm:text-base font-bold text-[#1C1C1C] dark:text-[#FFBA00] tabular-nums whitespace-nowrap">
                {minPrice === maxPrice
                  ? `${formatCurrency(minPrice)}/jam`
                  : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`}
              </span>
            </div>

            <Link
              href={`/workspace/${ws.slug}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] shadow-[0_6px_16px_rgba(255,186,0,0.2)] transition-all whitespace-nowrap active:scale-[0.98]"
            >
              Lihat Ruangan
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-8">
      {/* Bar Pencarian & Filter Kategori tanpa stroke */}
      <div className="p-4 sm:p-5 rounded-[22px] bg-surface shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <svg
              aria-hidden="true"
              className="w-4 h-4 text-[#8A8A8A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
            <input
              type="search"
              aria-label="Cari workspace, ruangan, area, atau menu"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama tempat, lokasi (mis. Tunjungan, Sukolilo), tipe ruangan, atau menu..."
              className="w-full pl-10 pr-10 py-2.5 rounded-full bg-surface-muted text-sm text-foreground placeholder:text-muted/75 focus:outline-none focus:ring-2 focus:ring-accent/40"
            />
            {query && (
              <button
                type="button"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <span className="text-xs font-medium text-muted tabular-nums shrink-0">
            Menampilkan <strong className="text-foreground">{filtered.length}</strong> dari{" "}
            {workspaces.length} mitra aktif
          </span>
        </div>

        {/* Filter cepat Area / Kota */}
        {availableCities.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted mr-1">
              Area:
            </span>
            <button
              type="button"
              onClick={() => setAreaFilter("")}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                !areaFilter.trim()
                  ? "bg-[#FFBA00] text-[#1C1C1C]"
                  : "bg-surface-muted text-muted hover:text-foreground"
              }`}
            >
              Semua Area
            </button>
            {availableCities.map((cityName) => {
              const active = areaFilter.trim().toLowerCase() === cityName.toLowerCase();
              return (
                <button
                  key={cityName}
                  type="button"
                  onClick={() => setAreaFilter(active ? "" : cityName)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                      : "bg-surface-muted text-muted hover:text-foreground"
                  }`}
                >
                  {cityName}
                </button>
              );
            })}
            {areaFilter.trim() &&
              !availableCities.some((c) => c.toLowerCase() === areaFilter.trim().toLowerCase()) && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFBA00]/20 text-foreground">
                  Daerah: &quot;{areaFilter.trim()}&quot;
                </span>
              )}
          </div>
        )}

        <div className="mt-5 -mx-4 sm:-mx-5 px-4 sm:px-5 border-b border-line">
          <div className="flex items-center justify-start sm:justify-between gap-6 overflow-x-auto no-scrollbar">
            {CATEGORY_FILTERS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-pressed={active}
                  className={`group relative pb-3.5 pt-1 px-2 flex items-center gap-2 text-sm transition-colors whitespace-nowrap shrink-0 min-h-11 cursor-pointer ${
                    active
                      ? "text-foreground font-semibold"
                      : "text-foreground/60 hover:text-foreground"
                  }`}
                >
                  <CategoryIcon name={cat.icon} active={active} />
                  <span>{cat.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Hasil Katalog */}
      {filtered.length === 0 ? (
        <div className="p-12 rounded-[22px] bg-surface shadow-[0_10px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.35)] text-center space-y-3">
          {areaFilter.trim() || query.trim() ? (
            <>
              <p className="text-base sm:text-lg font-bold text-foreground">
                Maaf kami belum ada cabang di daerah {areaFilter.trim() || query.trim()}
              </p>
              <p className="text-sm text-muted max-w-lg mx-auto">
                Saat ini cabang VeteranSpace tersedia di {availableCities.join(", ") || "Surabaya"}. Anda dapat menampilkan semua cabang atau mendaftarkan workspace baru di daerah tersebut.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-semibold text-foreground">
                Tidak ada workspace yang cocok dengan pencarian Anda.
              </p>
              <p className="text-sm text-muted">
                Coba ubah kata kunci atau pilih &quot;Semua Kategori&quot; untuk melihat seluruh workspace yang tersedia.
              </p>
            </>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setAreaFilter("");
                setCapacityFilter("");
                setSelectedCategory("ALL");
              }}
              className="inline-flex min-h-10 items-center px-5 py-2 rounded-full bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors cursor-pointer"
            >
              Tampilkan Semua Workspace
            </button>
            <Link
              href="/mitra/daftar"
              className="inline-flex min-h-10 items-center px-5 py-2 rounded-full bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-bold transition-colors"
            >
              Gabung Jadi Mitra
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {featuredTwo.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
              {featuredTwo.map((ws, idx) => (
                <ParallaxLayer key={ws.id} speed={idx % 2 === 0 ? -0.025 : 0.025} maxOffset={22}>
                  {renderWorkspaceCard(ws, true, idx)}
                </ParallaxLayer>
              ))}
            </div>
          )}

          {remaining.length > 0 && (
            <div className="space-y-6 sm:space-y-8">
              {chunkAutoLayout(remaining, {
                firstRowSize: isUnfiltered ? 3 : 2,
                maxPerRowAfterFirst: 3,
              }).map((row, rowIdx) => (
                <div key={rowIdx} className={`${row.rowClass} gap-6 sm:gap-8`}>
                  {row.items.map((ws, idx) =>
                    row.itemClass ? (
                      <div key={ws.id} className={row.itemClass}>
                        {renderWorkspaceCard(ws, false, isUnfiltered ? idx + 2 : idx)}
                      </div>
                    ) : (
                      renderWorkspaceCard(ws, false, isUnfiltered ? idx + 2 : idx)
                    ),
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
