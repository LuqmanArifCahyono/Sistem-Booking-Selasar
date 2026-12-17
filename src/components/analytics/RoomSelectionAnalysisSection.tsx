"use client";

import { useState } from "react";
import type {
  RoomAnalyticsReportPayload,
  RoomFeaturedReviewItem,
  RoomTopClientItem,
  RoomUsageAnalyticsRow,
} from "@/lib/room-analytics";

interface RoomSelectionAnalysisSectionProps {
  roomReport: RoomAnalyticsReportPayload | null;
  loading?: boolean;
  error?: string | null;
}

const ROOM_TYPE_LABEL: Record<string, string> = {
  MEETING_ROOM: "Meeting Room",
  FOCUS_POD: "Focus Pod",
  SHARED_DESK: "Shared Desk",
  STUDIO: "Studio",
  LOUNGE: "Lounge",
};

const DEMAND_LABEL: Record<RoomUsageAnalyticsRow["demandCategory"], string> = {
  PALING_SERING: "Banyak Dipilih",
  CUKUP_DIMINATI: "Moderat",
  JARANG_DIPILIH: "Jarang Dipilih",
};

const TREND_LABEL: Record<RoomUsageAnalyticsRow["trendDirection"], string> = {
  NAIK: "Naik",
  STABIL: "Stabil",
  TURUN: "Turun",
};

function formatCurrencyCompact(val: number): string {
  if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  if (val >= 1_000) return `Rp ${Math.round(val / 1_000)}rb`;
  return `Rp ${val.toLocaleString("id-ID")}`;
}

function formatTimeDot(timeStr: string): string {
  if (!timeStr) return "-";
  const normalized = timeStr.trim();
  const colonIdx = normalized.indexOf(":");
  if (colonIdx !== -1 && normalized.length >= colonIdx + 3) {
    return `${normalized.slice(0, colonIdx)}.${normalized.slice(colonIdx + 1, colonIdx + 3)}`;
  }
  return normalized;
}

function parseReasonTags(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[•|,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getDemandBadgeClass(cat: RoomUsageAnalyticsRow["demandCategory"]): string {
  if (cat === "PALING_SERING") {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (cat === "JARANG_DIPILIH") {
    return "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "border-line bg-surface-muted text-muted";
}

function getOverlayDemandClass(cat: RoomUsageAnalyticsRow["demandCategory"]): string {
  if (cat === "PALING_SERING") {
    return "border-emerald-400/40 bg-emerald-950/85 text-emerald-200";
  }
  if (cat === "JARANG_DIPILIH") {
    return "border-amber-400/40 bg-amber-950/85 text-amber-200";
  }
  return "border-white/30 bg-[#0D0D0D]/85 text-white";
}

function StarIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2.25l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.14l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z" />
    </svg>
  );
}

function BuildingIcon({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-3M9 9v.01M9 12v.01M9 15v.01M9 18v.01" />
    </svg>
  );
}

function UsersIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ClockIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ChevronIcon({
  direction,
  className = "h-3.5 w-3.5",
}: {
  direction: "left" | "right";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {direction === "left" ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
    </svg>
  );
}

function TrendIcon({
  direction,
  className = "h-3 w-3",
}: {
  direction: RoomUsageAnalyticsRow["trendDirection"];
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {direction === "NAIK" ? (
        <>
          <path d="M22 7l-8.5 8.5-5-5L2 17" />
          <path d="M16 7h6v6" />
        </>
      ) : direction === "TURUN" ? (
        <>
          <path d="M22 17l-8.5-8.5-5 5L2 7" />
          <path d="M16 17h6v-6" />
        </>
      ) : (
        <path d="M5 12h14" />
      )}
    </svg>
  );
}

function TrendPill({
  direction,
  predicted,
}: {
  direction: RoomUsageAnalyticsRow["trendDirection"];
  predicted: number;
}) {
  const tone =
    direction === "NAIK"
      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25"
      : direction === "TURUN"
        ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25"
        : "text-muted bg-surface-muted border-line";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone}`}
    >
      <TrendIcon direction={direction} className="h-3 w-3" />
      <span>
        Tren {TREND_LABEL[direction]} · Proyeksi {predicted}x
      </span>
    </span>
  );
}

function ClientAvatar({
  name,
  imageUrl,
  sizeClass = "h-10 w-10",
  textClass = "text-xs",
}: {
  name: string;
  imageUrl?: string | null;
  sizeClass?: string;
  textClass?: string;
}) {
  const initial = (name.trim().charAt(0) || "K").toUpperCase();

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={name}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-line`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} ${textClass} inline-flex shrink-0 items-center justify-center rounded-full bg-surface-active font-bold text-ink ring-1 ring-line`}
    >
      {initial}
    </span>
  );
}

function FrequentClientsRow({ clients }: { clients: RoomTopClientItem[] }) {
  if (!clients || clients.length === 0) {
    return (
      <div className="pt-2.5 border-t border-line">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted mb-1">
          Klien Tersering
        </p>
        <p className="text-[11px] text-muted">Belum ada pemesanan pada rentang tanggal ini.</p>
      </div>
    );
  }

  return (
    <div className="pt-2.5 border-t border-line">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted mb-2">
        Klien Tersering
      </p>
      <div className="flex flex-wrap gap-1.5">
        {clients.slice(0, 3).map((client) => (
          <div
            key={client.userId || client.email || client.name}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted/80 py-1 pl-1 pr-2.5"
          >
            <ClientAvatar
              name={client.name}
              imageUrl={client.imageUrl}
              sizeClass="h-5 w-5"
              textClass="text-[9px]"
            />
            <span className="max-w-[115px] truncate text-[11px] font-medium text-ink">
              {client.name}
            </span>
            <span className="text-[10px] font-semibold text-muted">{client.sessions}x</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ClientCommentHighlightCard({ review }: { review: RoomFeaturedReviewItem }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-muted/65 p-5 sm:p-6 flex items-start gap-4 transition-colors hover:border-[#FFBA00]/45">
      <ClientAvatar
        name={review.userName}
        imageUrl={review.userImageUrl}
        sizeClass="h-12 w-12"
        textClass="text-sm"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm sm:text-[15px] font-semibold leading-relaxed text-ink">
          &ldquo;{review.comment}&rdquo;
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-ink">{review.userName}</p>
            <p className="text-[11px] text-muted">
              {review.roomName} · {review.workspaceShortName}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              <StarIcon className="h-3 w-3 text-[#FFBA00]" />
              {review.rating}.0
            </span>
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[10px] font-medium text-muted">
              {review.reasonTag}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function RoomSpotlightCard({
  row,
  variant,
}: {
  row: RoomUsageAnalyticsRow;
  variant: "top" | "low";
}) {
  const isTop = variant === "top";
  const accentBorder = isTop ? "border-emerald-500/30" : "border-amber-500/30";
  const badgeStyle = isTop
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
  const typeLabel = ROOM_TYPE_LABEL[row.roomType] ?? row.roomType.replace("_", " ");
  const reasonTags = parseReasonTags(row.topReasonTags);

  return (
    <div
      className={`rounded-2xl border ${accentBorder} bg-surface overflow-hidden flex flex-col`}
    >
      {/* Header visual bergaya katalog ruangan */}
      <div className="relative aspect-[16/9] w-full bg-surface-muted overflow-hidden">
        {row.roomImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={row.roomImageUrl}
            alt={row.roomName}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-active text-muted">
            <BuildingIcon className="h-9 w-9 opacity-45" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur-sm ${
              isTop
                ? "border-emerald-400/50 bg-emerald-950/85 text-emerald-200"
                : "border-amber-400/50 bg-amber-950/85 text-amber-200"
            }`}
          >
            Peringkat #{row.rank} · {isTop ? "Paling Sering Dipilih" : "Jarang Dipilih"}
          </span>
        </div>

        <span className="absolute top-3 right-3 rounded-full border border-white/30 bg-[#0D0D0D]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
          {typeLabel}
        </span>

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <h4 className="truncate text-base sm:text-lg font-bold tracking-tight">
              {row.roomName}
            </h4>
            <p className="truncate text-xs text-white/80">
              {row.workspaceName} · {row.city}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">
            <StarIcon className="h-3.5 w-3.5 text-[#FFBA00]" />
            {row.reviewCount > 0 ? row.avgRating.toFixed(1) : "-"}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          {row.roomDescription && (
            <p className="text-xs leading-relaxed text-muted line-clamp-2">
              {row.roomDescription}
            </p>
          )}

          {/* Meta kapasitas & jam buka bergaya katalog */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <UsersIcon className="h-3.5 w-3.5" />
              {row.capacity} orang
            </span>
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="h-3.5 w-3.5" />
              {formatTimeDot(row.openTime)} – {formatTimeDot(row.closeTime)}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
              Jam Puncak: {row.peakSlotLabel}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-surface-muted/70 px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Sesi</p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {row.totalSessions}x{" "}
                <span className="text-[11px] font-normal text-muted">({row.sharePercent}%)</span>
              </p>
            </div>
            <div className="rounded-xl bg-surface-muted/70 px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Tarif / Jam</p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {formatCurrencyCompact(row.pricePerHour)}
              </p>
            </div>
            <div className="rounded-xl bg-surface-muted/70 px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Klien Unik</p>
              <p className="mt-0.5 text-sm font-bold text-ink">{row.uniqueClients} orang</p>
            </div>
          </div>

          {reasonTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {reasonTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-surface-active px-2.5 py-0.5 text-[10px] font-medium text-ink"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {row.selectionFactorReason && (
            <p className="text-xs leading-relaxed text-muted">{row.selectionFactorReason}</p>
          )}

          {row.latestReviewQuote && (
            <div className="rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 flex items-start gap-3">
              <ClientAvatar
                name={row.latestReviewerName || "Client"}
                imageUrl={row.latestReviewerImageUrl}
                sizeClass="h-9 w-9"
                textClass="text-xs"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium italic text-ink">
                  &ldquo;{row.latestReviewQuote}&rdquo;
                </p>
                {row.latestReviewerName && (
                  <p className="mt-1 text-[11px] font-semibold text-muted">
                    {row.latestReviewerName}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <FrequentClientsRow clients={row.topClients} />
      </div>
    </div>
  );
}

function CatalogRankingCard({ row }: { row: RoomUsageAnalyticsRow }) {
  const typeLabel = ROOM_TYPE_LABEL[row.roomType] ?? row.roomType.replace("_", " ");
  const reasonTags = parseReasonTags(row.topReasonTags);
  const demandLabel = DEMAND_LABEL[row.demandCategory];

  return (
    <article className="group rounded-[20px] border border-line bg-surface overflow-hidden flex flex-col transition-colors hover:border-[#FFBA00]/45">
      {/* Foto ruangan gaya katalog */}
      <div className="relative aspect-[4/3] w-full bg-surface-muted overflow-hidden">
        {row.roomImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={row.roomImageUrl}
            alt={row.roomName}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-active text-muted">
            <BuildingIcon className="h-10 w-10 opacity-45" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur-sm ${getOverlayDemandClass(
            row.demandCategory
          )}`}
        >
          #{row.rank} · {demandLabel}
        </span>

        <span className="absolute top-3 right-3 rounded-full border border-white/30 bg-[#0D0D0D]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
          {typeLabel}
        </span>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
            <StarIcon className="h-3.5 w-3.5 text-[#FFBA00]" />
            {row.reviewCount > 0 ? row.avgRating.toFixed(1) : "-"}
            <span className="text-[10px] font-normal text-white/75">({row.reviewCount})</span>
          </span>
          <span className="rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
            {row.totalSessions} sesi · {row.sharePercent}%
          </span>
        </div>
      </div>

      {/* Isi card bergaya katalog ruangan */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
        <div className="space-y-2.5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-semibold text-base text-ink leading-snug">{row.roomName}</h4>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getDemandBadgeClass(
                  row.demandCategory
                )}`}
              >
                {row.totalHours} jam
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {row.workspaceShortName} · {row.city}
            </p>
          </div>

          {row.roomDescription && (
            <p className="text-xs text-muted leading-relaxed line-clamp-2">
              {row.roomDescription}
            </p>
          )}

          {/* Kapasitas & Jam Operasional */}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <UsersIcon className="h-3.5 w-3.5" />
              {row.capacity} org
            </span>
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="h-3.5 w-3.5" />
              {formatTimeDot(row.openTime)} – {formatTimeDot(row.closeTime)}
            </span>
            <span>Puncak: {row.peakSlotLabel}</span>
          </div>

          {/* Harga & Prediksi */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <span className="text-sm font-bold text-ink">
                Rp {row.pricePerHour.toLocaleString("id-ID")}
              </span>
              <span className="text-[11px] text-muted">/jam</span>
            </div>
            <TrendPill direction={row.trendDirection} predicted={row.predictedNextSessions} />
          </div>

          {/* Alasan dominan + ulasan klien */}
          {reasonTags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {reasonTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-ink"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {row.latestReviewQuote && (
            <div className="rounded-xl border border-line bg-surface-muted/45 p-2.5 flex items-start gap-2.5">
              <ClientAvatar
                name={row.latestReviewerName || "Client"}
                imageUrl={row.latestReviewerImageUrl}
                sizeClass="h-7 w-7"
                textClass="text-[10px]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-ink italic line-clamp-2">
                  &ldquo;{row.latestReviewQuote}&rdquo;
                </p>
                {row.latestReviewerName && (
                  <p className="mt-0.5 text-[10px] font-semibold text-muted">
                    - {row.latestReviewerName}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <FrequentClientsRow clients={row.topClients} />
      </div>
    </article>
  );
}

export function RoomSelectionAnalysisSection({
  roomReport,
  loading = false,
  error = null,
}: RoomSelectionAnalysisSectionProps) {
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [showAllRows, setShowAllRows] = useState(false);
  const [reviewOffset, setReviewOffset] = useState(0);

  if (loading && !roomReport) {
    return (
      <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8 animate-pulse space-y-4">
        <div className="h-6 w-80 rounded-lg bg-surface-muted" />
        <div className="h-32 rounded-2xl bg-surface-muted" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-64 rounded-2xl bg-surface-muted" />
          <div className="h-64 rounded-2xl bg-surface-muted" />
          <div className="h-64 rounded-2xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[24px] border border-red-500/30 bg-red-500/5 p-5 text-sm text-red-600 dark:text-red-400">
        Gagal memuat analitik ruangan: {error}
      </div>
    );
  }

  if (!roomReport || roomReport.rooms.length === 0) {
    return null;
  }

  const allRooms = roomReport.rooms;
  const filteredRooms =
    filterCategory === "ALL"
      ? allRooms
      : allRooms.filter((r) => r.demandCategory === filterCategory);

  const visibleRooms = showAllRows ? filteredRooms : filteredRooms.slice(0, 6);

  const highCount = allRooms.filter((r) => r.demandCategory === "PALING_SERING").length;
  const midCount = allRooms.filter((r) => r.demandCategory === "CUKUP_DIMINATI").length;
  const lowCount = allRooms.filter((r) => r.demandCategory === "JARANG_DIPILIH").length;
  const totalReviews = allRooms.reduce((sum, r) => sum + r.reviewCount, 0);

  const featuredReviews = roomReport.featuredReviews ?? [];
  const canPaginateReviews = featuredReviews.length > 2;
  const safeOffset = featuredReviews.length > 0 ? reviewOffset % featuredReviews.length : 0;
  const visibleFeaturedReviews =
    featuredReviews.length <= 2
      ? featuredReviews
      : [
          featuredReviews[safeOffset],
          featuredReviews[(safeOffset + 1) % featuredReviews.length],
        ];

  return (
    <section className="rounded-[24px] border border-line bg-surface p-5 sm:p-7 space-y-6">
      {/* Header bersih */}
      <div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-ink">
          Analisis Ruangan Paling Sering vs Jarang Dipilih oleh Client
        </h3>
      </div>

      {/* Ringkasan KPI + Sorotan Komentar & Profil Client */}
      <div className="rounded-2xl border border-[#FFBA00]/25 bg-gradient-to-br from-[#FFBA00]/[0.07] via-surface to-surface p-5 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Banyak Dipilih
            </p>
            <p className="mt-1.5 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {highCount} ruang
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Jarang Dipilih
            </p>
            <p className="mt-1.5 text-xl font-bold text-amber-600 dark:text-amber-400">
              {lowCount} ruang
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Total Pemakaian
            </p>
            <p className="mt-1.5 text-xl font-bold text-ink">
              {roomReport.totalSessionsAllRooms} sesi
            </p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Review Terhimpun
            </p>
            <p className="mt-1.5 text-xl font-bold text-ink">{totalReviews} ulasan</p>
          </div>
        </div>

        {/* Kartu kutipan komentar client dengan PP */}
        {visibleFeaturedReviews.length > 0 && (
          <div className="pt-4 border-t border-line/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                Sorotan Komentar &amp; Profil Client
              </p>
              {canPaginateReviews && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Komentar sebelumnya"
                    onClick={() =>
                      setReviewOffset(
                        (prev) => (prev - 2 + featuredReviews.length) % featuredReviews.length
                      )
                    }
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-muted transition-colors"
                  >
                    <ChevronIcon direction="left" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Komentar berikutnya"
                    onClick={() =>
                      setReviewOffset((prev) => (prev + 2) % featuredReviews.length)
                    }
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-surface-muted transition-colors"
                  >
                    <ChevronIcon direction="right" className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleFeaturedReviews.map((review) => (
                <ClientCommentHighlightCard key={review.id} review={review} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Spotlight Perbandingan Paling Sering vs Jarang Dipilih */}
      {roomReport.mostUsedRoom && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <RoomSpotlightCard row={roomReport.mostUsedRoom} variant="top" />
          {roomReport.leastUsedRoom &&
          roomReport.leastUsedRoom.roomId !== roomReport.mostUsedRoom.roomId ? (
            <RoomSpotlightCard row={roomReport.leastUsedRoom} variant="low" />
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-surface-muted/40 p-6 flex flex-col justify-center items-center text-center">
              <p className="text-sm font-semibold text-ink">Hanya 1 ruangan aktif terdata</p>
              <p className="mt-1 text-xs text-muted max-w-sm">
                Tambahkan lebih banyak ruangan untuk membandingkan tingkat minat penyewa antar
                ruangan pada periode yang sama.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Peringkat Ruangan dalam Tampilan Katalog */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-ink">
              Peringkat Ruangan Berdasarkan Pilihan Client
            </h4>
            <p className="text-xs text-muted">
              Menampilkan kartu katalog ruangan lengkap dengan foto, tarif, prediksi permintaan, dan
              daftar klien tersering.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: `Semua (${allRooms.length})` },
              { id: "PALING_SERING", label: `Banyak Dipilih (${highCount})` },
              { id: "CUKUP_DIMINATI", label: `Moderat (${midCount})` },
              { id: "JARANG_DIPILIH", label: `Jarang Dipilih (${lowCount})` },
            ].map((tab) => {
              const active = filterCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterCategory(tab.id);
                    setShowAllRows(false);
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#FFBA00] text-[#1C1C1C]"
                      : "bg-surface-muted text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleRooms.map((row) => (
            <CatalogRankingCard key={row.roomId} row={row} />
          ))}
        </div>

        {filteredRooms.length > 6 && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="rounded-full border border-line bg-surface-muted px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-active transition-colors"
            >
              {showAllRows
                ? "Tampilkan 6 Teratas"
                : `Lihat Semua (${filteredRooms.length} Ruangan)`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default RoomSelectionAnalysisSection;
