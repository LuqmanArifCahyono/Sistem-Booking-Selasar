"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { RoomAnalyticsReportPayload } from "@/lib/room-analytics";
import { RoomSelectionAnalysisSection } from "@/components/analytics/RoomSelectionAnalysisSection";
import {
  buildStraightLinePath,
  formatDateToIso,
  formatIsoToDdMm,
  formatIsoToDdMmYyyy,
  LINE_SERIES_COLORS,
  parseIsoLocal,
  type SvgPoint,
} from "@/components/analytics/lineChartUtils";

export interface RevenueTransactionRow {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  organizationId?: string;
  roomId?: string;
  roomName: string;
  workspaceName: string;
  durationHours?: number;
  totalPrice: number;
  platformFee: number;
  vendorNet: number;
  status: string;
}

export interface AdminPanelReportExtras {
  city: string;
  address: string | null;
  rating: number;
  subscriptionPlan: string;
  subscriptionFee: number;
  subscriptionStatus: string;
  daysRemaining: number | null;
  allTimeGross: number;
  allTimeCommission: number;
  allTimeNet: number;
  rooms: Array<{
    id?: string;
    name: string;
    type: string;
    capacity: number;
    pricePerHour: number;
    openTime: string;
    closeTime: string;
    isActive?: boolean;
  }>;
  facilities: Array<{
    name: string;
    category: string;
    price: number;
    servings?: number | null;
  }>;
  roomBreakdown: Array<{
    roomId: string;
    roomName: string;
    sessions: number;
    hours: number;
    grossRevenue: number;
    vendorNet: number;
  }>;
  detailedBookings: Array<{
    id: string;
    invoiceNumber?: string | null;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    roomName: string;
    customerName: string;
    customerEmail: string;
    facilityNames: string[];
    totalPrice: number;
    platformFee: number;
    vendorNet: number;
    paymentStatus: string;
    status: string;
    cancelReason?: string | null;
  }>;
}

export interface SuperAdminPanelReportExtras {
  stats: Array<{ label: string; value: number; hint: string }>;
  totalPlatformCommission: number;
  totalMonthlySubscription: number;
  totalGrossTurnover: number;
  totalProductiveHours: number;
  mostPopularWorkspace: string;
  mostPopularRoom: string;
  regionsBreakdown: Array<{
    city: string;
    partnerCount: number;
    roomCount: number;
    bookingCount: number;
    productiveHours: number;
    grossRevenue: number;
    platformCommission: number;
    topWorkspaceName: string;
    bookingSharePercent: number;
  }>;
  workspacesBreakdown: Array<{
    id?: string;
    name: string;
    shortName: string;
    city: string;
    bookingCount: number;
    totalGrossRevenue: number;
    platformCommission: number;
    vendorNetRevenue: number;
    subscriptionFee: number;
    subscriptionStatus: string;
    catalogMenus?: Array<{
      name: string;
      category: string;
      price: number;
      servings: number | null;
    }>;
  }>;
  partners: Array<{
    name: string;
    shortName: string;
    city: string;
    approvalStatus: string;
    subscriptionPlan: string;
    subscriptionFee: number;
    subscriptionStatus: string;
    daysRemaining: number | null;
    daysExpired: number;
    roomsCount: number;
    adminName: string | null;
    adminEmail: string | null;
  }>;
  accounts: Array<{
    name: string;
    email: string;
    role: string;
    organizationName: string | null;
    isActive: boolean;
  }>;
  auditLogs: Array<{
    action: string;
    entity: string;
    summary?: string | null;
    createdAt: string;
    actorName: string;
    actorRole?: string;
  }>;
}

interface RevenueReportSectionProps {
  mode: "admin" | "superadmin";
  entityName: string;
  organizationId?: string;
  bookings: RevenueTransactionRow[];
  adminExtras?: AdminPanelReportExtras;
  superAdminExtras?: SuperAdminPanelReportExtras;
}

interface BucketRoomDetail {
  roomName: string;
  workspaceName: string;
  sessions: number;
  hours: number;
  gross: number;
  bookingTitles: string[];
}

interface RevenueBucket {
  key: string;
  startIso: string;
  endIso: string;
  label: string;
  fullRangeLabel: string;
  gross: number;
  primaryMetric: number;
  sessions: number;
  roomDetails: BucketRoomDetail[];
}

interface RoomSeriesLine {
  seriesKey: string;
  roomName: string;
  workspaceShortName: string;
  color: string;
  totalValue: number;
  predictedNext: number;
  trendDirection: "NAIK" | "STABIL" | "TURUN";
  demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH";
  avgRating: number;
  reviewCount: number;
  values: number[];
  bucketDetails: Array<{
    sessions: number;
    hours: number;
    gross: number;
    bookingTitles: string[];
  }>;
}

interface SelectedRoomNode {
  seriesKey: string;
  bucketIdx: number | "pred";
}

function summarizeRoomsForRows(rows: RevenueTransactionRow[]): BucketRoomDetail[] {
  const byRoom = new Map<string, BucketRoomDetail>();
  for (const r of rows) {
    const key = `${r.workspaceName}::${r.roomName}`;
    const existing = byRoom.get(key) ?? {
      roomName: r.roomName,
      workspaceName: r.workspaceName,
      sessions: 0,
      hours: 0,
      gross: 0,
      bookingTitles: [],
    };
    existing.sessions += 1;
    existing.hours = Math.round((existing.hours + (r.durationHours ?? 1)) * 100) / 100;
    existing.gross += r.totalPrice;
    if (r.title && !existing.bookingTitles.includes(r.title)) {
      existing.bookingTitles.push(r.title);
    }
    byRoom.set(key, existing);
  }
  return [...byRoom.values()].sort((a, b) => b.gross - a.gross || b.sessions - a.sessions);
}

function formatCompactRp(value: number): string {
  if (value >= 1_000_000) {
    return `Rp${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
  }
  if (value >= 1_000) {
    return `Rp${Math.round(value / 1_000).toLocaleString("id-ID")}rb`;
  }
  return `Rp${value}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function computeDefaultDateBounds(rows: RevenueTransactionRow[]): {
  minDate: string;
  maxDate: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = formatDateToIso(today);

  const valid = rows.filter((r) => r.status !== "DIBATALKAN" && /^\d{4}-\d{2}-\d{2}$/.test(r.date));
  if (valid.length === 0) {
    const start = new Date(today);
    start.setDate(start.getDate() - 13);
    return { minDate: formatDateToIso(start), maxDate: todayIso };
  }

  let minIso = valid[0].date;
  let maxIso = valid[0].date;
  for (const r of valid) {
    if (r.date < minIso) minIso = r.date;
    if (r.date > maxIso) maxIso = r.date;
  }
  return { minDate: minIso, maxDate: maxIso };
}

export function RevenueReportSection({
  mode,
  entityName,
  organizationId,
  bookings,
  adminExtras,
  superAdminExtras,
}: RevenueReportSectionProps) {
  const revenueSvgRef = useRef<SVGSVGElement | null>(null);
  const roomSvgRef = useRef<SVGSVGElement | null>(null);

  const initialBounds = useMemo(() => computeDefaultDateBounds(bookings), [bookings]);

  const [startDate, setStartDate] = useState<string>(initialBounds.minDate);
  const [endDate, setEndDate] = useState<string>(initialBounds.maxDate);
  const [selectedScopeId, setSelectedScopeId] = useState<string>("ALL");
  const [roomMetric, setRoomMetric] = useState<"sessions" | "hours">("sessions");
  const [hoveredRevIdx, setHoveredRevIdx] = useState<number | null>(null);
  const [selectedRevIdx, setSelectedRevIdx] = useState<number | null>(null);
  const [hoveredRoomNode, setHoveredRoomNode] = useState<SelectedRoomNode | null>(null);
  const [selectedRoomNode, setSelectedRoomNode] = useState<SelectedRoomNode | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [roomReport, setRoomReport] = useState<RoomAnalyticsReportPayload | null>(null);
  const [roomLoading, setRoomLoading] = useState<boolean>(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const normalizedRange = useMemo(() => {
    const s = startDate || initialBounds.minDate;
    const e = endDate || initialBounds.maxDate;
    return s <= e ? { start: s, end: e } : { start: e, end: s };
  }, [startDate, endDate, initialBounds]);

  const scopeOptions = useMemo(() => {
    const opts: Array<{ id: string; label: string; sublabel?: string }> = [];
    if (mode === "admin") {
      if (adminExtras?.rooms && adminExtras.rooms.length > 0) {
        for (const rm of adminExtras.rooms) {
          if (rm.isActive === false) continue;
          const id = rm.id || rm.name;
          opts.push({
            id,
            label: rm.name,
            sublabel: `${rm.capacity} org · Rp ${rm.pricePerHour.toLocaleString("id-ID")}/jam`,
          });
        }
      } else {
        const seen = new Set<string>();
        for (const b of bookings) {
          const id = b.roomId || b.roomName;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          opts.push({ id, label: b.roomName });
        }
      }
    } else if (superAdminExtras?.workspacesBreakdown && superAdminExtras.workspacesBreakdown.length > 0) {
      for (const ws of superAdminExtras.workspacesBreakdown) {
        const id = ws.id || ws.name;
        opts.push({
          id,
          label: ws.name,
          sublabel: `${ws.city} · ${ws.bookingCount} sesi`,
        });
      }
    } else {
      const seen = new Set<string>();
      for (const b of bookings) {
        const id = b.organizationId || b.workspaceName;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        opts.push({ id, label: b.workspaceName });
      }
    }
    return opts;
  }, [mode, adminExtras, superAdminExtras, bookings]);

  const activeScopeOption = useMemo(
    () => scopeOptions.find((opt) => opt.id === selectedScopeId) ?? null,
    [scopeOptions, selectedScopeId],
  );

  const effectiveOrgId =
    mode === "admin"
      ? organizationId
      : activeScopeOption
        ? activeScopeOption.id
        : undefined;
  const effectiveRoomId =
    mode === "admin" && activeScopeOption ? activeScopeOption.id : undefined;

  const displayEntityName = activeScopeOption
    ? `${entityName} - ${activeScopeOption.label}`
    : entityName;

  const validBookings = useMemo(() => {
    const nonCancelled = bookings.filter((b) => b.status !== "DIBATALKAN");
    if (!activeScopeOption) return nonCancelled;
    if (mode === "admin") {
      return nonCancelled.filter((b) =>
        b.roomId ? b.roomId === activeScopeOption.id : b.roomName === activeScopeOption.label,
      );
    }
    return nonCancelled.filter((b) =>
      b.organizationId
        ? b.organizationId === activeScopeOption.id
        : b.workspaceName === activeScopeOption.label,
    );
  }, [bookings, activeScopeOption, mode]);

  // Ambil laporan ruangan, klien tersering, menu dipesan, dan ulasan periode dari API database
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function fetchRoomReport() {
      setRoomLoading(true);
      setRoomError(null);
      try {
        const qs = new URLSearchParams({
          startDate: normalizedRange.start,
          endDate: normalizedRange.end,
        });
        if (effectiveOrgId) qs.set("organizationId", effectiveOrgId);
        if (effectiveRoomId) qs.set("roomId", effectiveRoomId);
        const res = await fetch(`/api/analytics/rooms?${qs.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: RoomAnalyticsReportPayload;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !json.ok || !json.data) {
          setRoomError(json.error || "Gagal memuat analitik ruangan dari database.");
        } else {
          setRoomReport(json.data);
        }
      } catch (err) {
        if (!active) return;
        if ((err as Error).name !== "AbortError") {
          setRoomError("Koneksi ke API analitik ruangan terganggu.");
        }
      } finally {
        if (active) setRoomLoading(false);
      }
    }

    fetchRoomReport();
    return () => {
      active = false;
      controller.abort();
    };
  }, [normalizedRange.start, normalizedRange.end, effectiveOrgId, effectiveRoomId]);

  const { buckets, filteredRows, daySpan } = useMemo(() => {
    const startObj = parseIsoLocal(normalizedRange.start);
    const endObj = parseIsoLocal(normalizedRange.end);
    const diffDays = Math.max(
      1,
      Math.round((endObj.getTime() - startObj.getTime()) / (24 * 60 * 60 * 1000)) + 1,
    );

    const rows = validBookings
      .filter((b) => b.date >= normalizedRange.start && b.date <= normalizedRange.end)
      .sort((a, b) => a.date.localeCompare(b.date));

    const outBuckets: RevenueBucket[] = [];

    if (diffDays <= 35) {
      // Bucket harian pada deret tanggal terpilih
      for (let i = 0; i < diffDays; i++) {
        const cur = new Date(startObj);
        cur.setDate(startObj.getDate() + i);
        const iso = formatDateToIso(cur);
        const dayRows = rows.filter((r) => r.date === iso);
        const gross = dayRows.reduce((s, r) => s + r.totalPrice, 0);
        const primaryMetric = dayRows.reduce(
          (s, r) => s + (mode === "admin" ? r.vendorNet : r.platformFee),
          0,
        );
        outBuckets.push({
          key: iso,
          startIso: iso,
          endIso: iso,
          label: formatIsoToDdMm(iso),
          fullRangeLabel: formatIsoToDdMmYyyy(iso),
          gross,
          primaryMetric,
          sessions: dayRows.length,
          roomDetails: summarizeRoomsForRows(dayRows),
        });
      }
    } else if (diffDays <= 180) {
      // Bucket mingguan agar garis tetap spesifik & terbaca
      let cursor = new Date(startObj);
      while (cursor <= endObj) {
        const wEnd = new Date(cursor);
        wEnd.setDate(cursor.getDate() + 6);
        if (wEnd > endObj) wEnd.setTime(endObj.getTime());
        const wStartIso = formatDateToIso(cursor);
        const wEndIso = formatDateToIso(wEnd);
        const binRows = rows.filter((r) => r.date >= wStartIso && r.date <= wEndIso);
        outBuckets.push({
          key: `${wStartIso}_${wEndIso}`,
          startIso: wStartIso,
          endIso: wEndIso,
          label: formatIsoToDdMm(wStartIso),
          fullRangeLabel: `${formatIsoToDdMmYyyy(wStartIso)} – ${formatIsoToDdMmYyyy(wEndIso)}`,
          gross: binRows.reduce((s, r) => s + r.totalPrice, 0),
          primaryMetric: binRows.reduce(
            (s, r) => s + (mode === "admin" ? r.vendorNet : r.platformFee),
            0,
          ),
          sessions: binRows.length,
          roomDetails: summarizeRoomsForRows(binRows),
        });
        cursor = new Date(wEnd);
        cursor.setDate(wEnd.getDate() + 1);
      }
    } else {
      // Bucket bulanan untuk rentang sangat panjang (> 6 bulan)
      let curY = startObj.getFullYear();
      let curM = startObj.getMonth();
      const endY = endObj.getFullYear();
      const endM = endObj.getMonth();
      while (curY < endY || (curY === endY && curM <= endM)) {
        const ym = `${curY}-${String(curM + 1).padStart(2, "0")}`;
        const mStartIso = `${ym}-01`;
        const mLastDay = new Date(curY, curM + 1, 0);
        const mEndIso = formatDateToIso(mLastDay);
        const effStart = mStartIso < normalizedRange.start ? normalizedRange.start : mStartIso;
        const effEnd = mEndIso > normalizedRange.end ? normalizedRange.end : mEndIso;
        const binRows = rows.filter((r) => r.date >= effStart && r.date <= effEnd);
        outBuckets.push({
          key: ym,
          startIso: effStart,
          endIso: effEnd,
          label: `${String(curM + 1).padStart(2, "0")}/${curY}`,
          fullRangeLabel: `${formatIsoToDdMmYyyy(effStart)} – ${formatIsoToDdMmYyyy(effEnd)}`,
          gross: binRows.reduce((s, r) => s + r.totalPrice, 0),
          primaryMetric: binRows.reduce(
            (s, r) => s + (mode === "admin" ? r.vendorNet : r.platformFee),
            0,
          ),
          sessions: binRows.length,
          roomDetails: summarizeRoomsForRows(binRows),
        });
        curM += 1;
        if (curM > 11) {
          curM = 0;
          curY += 1;
        }
      }
    }

    return { buckets: outBuckets, filteredRows: rows, daySpan: diffDays };
  }, [validBookings, normalizedRange, mode]);

  const summary = useMemo(() => {
    const gross = filteredRows.reduce((s, r) => s + r.totalPrice, 0);
    const fee = filteredRows.reduce((s, r) => s + r.platformFee, 0);
    const net = filteredRows.reduce((s, r) => s + r.vendorNet, 0);
    const peakBucket =
      [...buckets].sort((a, b) => b.gross - a.gross)[0] ?? null;
    const avgPerBucket =
      buckets.length > 0 ? Math.round(gross / buckets.length) : 0;
    return { gross, fee, net, count: filteredRows.length, peakBucket, avgPerBucket };
  }, [filteredRows, buckets]);

  // Bangun seri grafik garis penggunaan ruangan sepanjang deret tanggal
  const roomSeriesLines = useMemo<RoomSeriesLine[]>(() => {
    const sqlRooms = roomReport?.rooms ?? [];
    const targetRooms: Array<{
      roomName: string;
      workspaceShortName: string;
      predictedNext: number;
      trendDirection: "NAIK" | "STABIL" | "TURUN";
      demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH";
      avgRating: number;
      reviewCount: number;
    }> = [];

    if (sqlRooms.length > 0) {
      const limit = mode === "admin" ? 6 : 5;
      const picked = [...sqlRooms.slice(0, limit)];
      const least = roomReport?.leastUsedRoom;
      if (
        least &&
        !picked.some(
          (r) =>
            r.roomName === least.roomName &&
            r.workspaceShortName === least.workspaceShortName,
        )
      ) {
        picked.push(least);
      }
      for (const r of picked) {
        targetRooms.push({
          roomName: r.roomName,
          workspaceShortName: r.workspaceShortName,
          predictedNext: r.predictedNextSessions,
          trendDirection: r.trendDirection,
          demandCategory: r.demandCategory,
          avgRating: r.avgRating,
          reviewCount: r.reviewCount,
        });
      }
    } else {
      const fallbackMap = new Map<string, { roomName: string; ws: string; count: number }>();
      for (const r of filteredRows) {
        const key = r.roomName;
        const cur = fallbackMap.get(key) ?? {
          roomName: r.roomName,
          ws: r.workspaceName,
          count: 0,
        };
        cur.count += 1;
        fallbackMap.set(key, cur);
      }
      const sorted = [...fallbackMap.values()].sort((a, b) => b.count - a.count);
      const maxFallback = sorted[0]?.count ?? 1;
      for (const item of sorted.slice(0, 5)) {
        const demandCategory: "PALING_SERING" | "CUKUP_DIMINATI" | "JARANG_DIPILIH" =
          item.count >= Math.max(2, Math.ceil(maxFallback * 0.6))
            ? "PALING_SERING"
            : item.count <= 1
              ? "JARANG_DIPILIH"
              : "CUKUP_DIMINATI";
        targetRooms.push({
          roomName: item.roomName,
          workspaceShortName: item.ws,
          predictedNext: item.count,
          trendDirection: "STABIL",
          demandCategory,
          avgRating: 0,
          reviewCount: 0,
        });
      }
    }

    return targetRooms.map((tr, idx) => {
      const bucketDetails: Array<{
        sessions: number;
        hours: number;
        gross: number;
        bookingTitles: string[];
      }> = [];
      const values = buckets.map((b) => {
        const matching = filteredRows.filter(
          (row) =>
            row.date >= b.startIso &&
            row.date <= b.endIso &&
            row.roomName === tr.roomName &&
            (mode === "admin" ||
              row.workspaceName.toLowerCase().includes(tr.workspaceShortName.toLowerCase()) ||
              sqlRooms.some((sr) => sr.roomName === tr.roomName && sr.workspaceName === row.workspaceName)),
        );
        const hours =
          Math.round(
            matching.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100,
          ) / 100;
        const gross = matching.reduce((s, r) => s + r.totalPrice, 0);
        const bookingTitles = [...new Set(matching.map((m) => m.title).filter(Boolean))];
        bucketDetails.push({
          sessions: matching.length,
          hours,
          gross,
          bookingTitles,
        });
        if (roomMetric === "hours") return hours;
        return matching.length;
      });
      const totalValue =
        Math.round(values.reduce((s, v) => s + v, 0) * 100) / 100;
      return {
        seriesKey: `${tr.workspaceShortName}::${tr.roomName}`,
        roomName: tr.roomName,
        workspaceShortName: tr.workspaceShortName,
        color: LINE_SERIES_COLORS[idx % LINE_SERIES_COLORS.length],
        totalValue,
        predictedNext: tr.predictedNext,
        trendDirection: tr.trendDirection,
        demandCategory: tr.demandCategory,
        avgRating: tr.avgRating,
        reviewCount: tr.reviewCount,
        values,
        bucketDetails,
      };
    });
  }, [roomReport, filteredRows, buckets, mode, roomMetric]);

  const periodRangeLabel = `${formatIsoToDdMmYyyy(normalizedRange.start)} s.d. ${formatIsoToDdMmYyyy(normalizedRange.end)}`;

  function applyQuickRange(days: number | "all") {
    if (days === "all") {
      setStartDate(initialBounds.minDate);
      setEndDate(initialBounds.maxDate);
      return;
    }
    const anchor = parseIsoLocal(initialBounds.maxDate);
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - (days - 1));
    setStartDate(formatDateToIso(start));
    setEndDate(initialBounds.maxDate);
  }

  // Geometri Grafik Garis Pendapatan (gaya sumbu X/Y klasik + titik bulat)
  const chartWidth = Math.max(780, buckets.length * 48);
  const chartHeight = 336;
  const padLeft = 86;
  const padRight = 32;
  const padTop = 42;
  const padBottom = 60;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const maxRevY = Math.max(10000, ...buckets.map((b) => b.gross));

  const revPointsGross: SvgPoint[] = buckets.map((b, i) => ({
    x:
      buckets.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (i / (buckets.length - 1)) * plotW,
    y: padTop + plotH - (b.gross / maxRevY) * plotH,
  }));
  const revPointsPrimary: SvgPoint[] = buckets.map((b, i) => ({
    x:
      buckets.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (i / (buckets.length - 1)) * plotW,
    y: padTop + plotH - (b.primaryMetric / maxRevY) * plotH,
  }));

  // Geometri Grafik Garis Ruangan (+ 1 slot proyeksi di kanan)
  const roomSlotCount = Math.max(1, buckets.length);
  const roomProjPadRight = 88;
  const roomPlotW = chartWidth - padLeft - roomProjPadRight;
  const maxRoomY = Math.max(
    2,
    ...roomSeriesLines.flatMap((line) => [
      ...line.values,
      roomMetric === "sessions" ? line.predictedNext / Math.max(1, Math.min(4, Math.ceil(buckets.length / 4))) : 0,
    ]),
  );

  function getRoomPointX(i: number): number {
    if (roomSlotCount <= 1) return padLeft + roomPlotW / 2;
    return padLeft + (i / (roomSlotCount - 1)) * roomPlotW;
  }

  const scopedPanelData = useMemo(() => {
    const scopeTitle = activeScopeOption
      ? activeScopeOption.label
      : mode === "admin"
        ? "Semua Ruangan"
        : "Semua Mitra Workspace";
    const filterLabelText = mode === "admin" ? "Filter Ruangan" : "Filter Mitra";
    const filterValueText = activeScopeOption
      ? activeScopeOption.label
      : mode === "admin"
        ? "Tampilkan Semua Ruangan"
        : "Tampilkan Semua Mitra";

    const orderedMenus = roomReport?.orderedMenus ?? [];
    const periodReviews = roomReport?.featuredReviews ?? [];
    const totalMenuQty = orderedMenus.reduce((s, m) => s + m.totalQty, 0);
    const totalMenuSubtotal = orderedMenus.reduce((s, m) => s + m.totalSubtotal, 0);

    const activeMitraMeta =
      mode === "superadmin" && activeScopeOption
        ? superAdminExtras?.workspacesBreakdown.find(
            (ws) => (ws.id || ws.name) === activeScopeOption.id,
          ) ?? null
        : null;
    const activeRoomMeta =
      mode === "admin" && activeScopeOption
        ? adminExtras?.rooms.find((rm) => (rm.id || rm.name) === activeScopeOption.id) ?? null
        : null;

    const catalogMenus =
      mode === "admin"
        ? adminExtras?.facilities ?? []
        : activeMitraMeta?.catalogMenus
          ? activeMitraMeta.catalogMenus
          : (superAdminExtras?.workspacesBreakdown ?? []).flatMap((w) => w.catalogMenus ?? []);

    const scopedAdminRoomBreakdown = adminExtras
      ? activeScopeOption
        ? adminExtras.roomBreakdown.filter(
            (rm) => rm.roomId === activeScopeOption.id || rm.roomName === activeScopeOption.label,
          )
        : adminExtras.roomBreakdown
      : [];
    const scopedAdminRooms = adminExtras
      ? activeScopeOption
        ? adminExtras.rooms.filter(
            (rm) => (rm.id || rm.name) === activeScopeOption.id || rm.name === activeScopeOption.label,
          )
        : adminExtras.rooms
      : [];
    const scopedAdminBookings = adminExtras
      ? adminExtras.detailedBookings.filter((b) => {
          const inDate = b.date >= normalizedRange.start && b.date <= normalizedRange.end;
          if (!inDate) return false;
          if (!activeScopeOption) return true;
          return b.roomName === activeScopeOption.label;
        })
      : [];

    const scopedWorkspacesBreakdown = superAdminExtras
      ? activeScopeOption
        ? superAdminExtras.workspacesBreakdown.filter(
            (ws) => (ws.id || ws.name) === activeScopeOption.id,
          )
        : superAdminExtras.workspacesBreakdown
      : [];
    const scopedPartners = superAdminExtras
      ? activeScopeOption
        ? superAdminExtras.partners.filter((pt) => pt.name === activeScopeOption.label)
        : superAdminExtras.partners
      : [];
    const scopedRegionsBreakdown = superAdminExtras
      ? activeMitraMeta
        ? superAdminExtras.regionsBreakdown.filter((rg) => rg.city === activeMitraMeta.city)
        : superAdminExtras.regionsBreakdown
      : [];
    const scopedAccounts = superAdminExtras
      ? activeScopeOption
        ? superAdminExtras.accounts.filter(
            (ac) => ac.organizationName === activeScopeOption.label,
          )
        : superAdminExtras.accounts
      : [];
    const scopedAuditLogs = superAdminExtras
      ? activeScopeOption
        ? superAdminExtras.auditLogs.filter((lg) => {
            const hay = `${lg.summary ?? ""} ${lg.actorName} ${lg.action}`.toLowerCase();
            return (
              hay.includes(activeScopeOption.label.toLowerCase()) ||
              (activeMitraMeta?.shortName
                ? hay.includes(activeMitraMeta.shortName.toLowerCase())
                : false)
            );
          })
        : superAdminExtras.auditLogs
      : [];

    const scheduledCount = scopedAdminBookings.length > 0
      ? scopedAdminBookings.filter((b) => b.status === "DIJADWALKAN").length
      : filteredRows.filter((b) => b.status === "DIJADWALKAN").length;
    const completedCount = scopedAdminBookings.length > 0
      ? scopedAdminBookings.filter((b) => b.status === "SELESAI").length
      : filteredRows.filter((b) => b.status === "SELESAI").length;
    const cancelledCount = scopedAdminBookings.filter((b) => b.status === "DIBATALKAN").length;
    const totalTxInScope =
      adminExtras
        ? scopedAdminBookings.length
        : filteredRows.length;
    const productiveHoursInScope =
      Math.round(filteredRows.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100) / 100;
    const activeRoomsCountInScope = activeScopeOption
      ? 1
      : scopedAdminRooms.filter((r) => r.isActive !== false).length || roomReport?.rooms.length || 0;

    return {
      scopeTitle,
      filterLabelText,
      filterValueText,
      orderedMenus,
      periodReviews,
      totalMenuQty,
      totalMenuSubtotal,
      scheduledCount,
      completedCount,
      cancelledCount,
      totalTxInScope,
      productiveHoursInScope,
      activeRoomsCountInScope,
      activeMitraMeta,
      activeRoomMeta,
      catalogMenus,
      scopedAdminRoomBreakdown,
      scopedAdminRooms,
      scopedAdminBookings,
      scopedWorkspacesBreakdown,
      scopedPartners,
      scopedRegionsBreakdown,
      scopedAccounts,
      scopedAuditLogs,
    };
  }, [activeScopeOption, mode, roomReport, superAdminExtras, adminExtras, normalizedRange, filteredRows]);

  function buildPrintableRegionSvg(
    regions: NonNullable<SuperAdminPanelReportExtras["regionsBreakdown"]>,
  ): string {
    if (regions.length === 0) return "";
    const maxHours = Math.max(1, ...regions.map((r) => r.productiveHours));
    const maxSess = Math.max(1, ...regions.map((r) => r.bookingCount));
    const w = Math.max(560, regions.length * 150);
    const h = 220;
    const pL = 70;
    const pR = 36;
    const pT = 28;
    const pB = 46;
    const pw = w - pL - pR;
    const ph = h - pT - pB;
    const ptH = regions.map((r, i) => ({
      x: regions.length <= 1 ? pL + pw / 2 : pL + (i / (regions.length - 1)) * pw,
      y: pT + ph - (r.productiveHours / maxHours) * ph,
    }));
    const ptS = regions.map((r, i) => ({
      x: regions.length <= 1 ? pL + pw / 2 : pL + (i / (regions.length - 1)) * pw,
      y: pT + ph - (r.bookingCount / maxSess) * ph,
    }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      <text x="16" y="${pT + ph / 2}" transform="rotate(-90 16 ${pT + ph / 2})" text-anchor="middle" font-size="9.5" font-weight="700" letter-spacing="1.5" fill="#475569">JAM &amp; SESI</text>
      <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ph}" stroke="#334155" stroke-width="1.5" />
      <line x1="${pL}" y1="${pT + ph}" x2="${w - pR}" y2="${pT + ph}" stroke="#334155" stroke-width="1.5" />
      ${[0, 0.5, 1]
        .map((t) => {
          const y = pT + ph - t * ph;
          return `<line x1="${pL}" y1="${y}" x2="${w - pR}" y2="${y}" stroke="#94a3b8" stroke-opacity="0.3" stroke-dasharray="3 4" />
            <line x1="${pL - 4}" y1="${y}" x2="${pL + 4}" y2="${y}" stroke="#334155" stroke-width="1.3" />
            <text x="${pL - 10}" y="${y + 4}" text-anchor="end" font-size="10" fill="#475569">${Math.round(maxHours * t)} j</text>`;
        })
        .join("")}
      <path d="${buildStraightLinePath(ptH)}" fill="none" stroke="#FFBA00" stroke-width="2.4" />
      <path d="${buildStraightLinePath(ptS)}" fill="none" stroke="#10B981" stroke-width="2" />
      ${regions
        .map(
          (r, i) => `
          <line x1="${ptH[i].x}" y1="${pT + ph - 3}" x2="${ptH[i].x}" y2="${pT + ph + 4}" stroke="#334155" stroke-width="1.2" />
          <circle cx="${ptS[i].x}" cy="${ptS[i].y}" r="4.2" fill="#FFFFFF" stroke="#10B981" stroke-width="2" />
          <circle cx="${ptH[i].x}" cy="${ptH[i].y}" r="5" fill="#FFFFFF" stroke="#FFBA00" stroke-width="2.4" />
          <text x="${ptH[i].x}" y="${Math.max(14, ptH[i].y - 10)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B45309">${r.productiveHours}j · ${r.bookingCount} sesi</text>
          <text x="${ptH[i].x}" y="${pT + ph + 17}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">${escapeHtml(r.city)}</text>
        `,
        )
        .join("")}
    </svg>`;
  }

  function buildPrintableAdminRoomPerfSvg(
    rmRows: NonNullable<AdminPanelReportExtras["roomBreakdown"]>,
  ): string {
    if (rmRows.length === 0) return "";
    const maxRev = Math.max(10000, ...rmRows.map((r) => r.grossRevenue));
    const w = Math.max(560, rmRows.length * 145);
    const h = 225;
    const pL = 80;
    const pR = 32;
    const pT = 30;
    const pB = 48;
    const pw = w - pL - pR;
    const ph = h - pT - pB;
    const pts = rmRows.map((r, i) => ({
      x: rmRows.length <= 1 ? pL + pw / 2 : pL + (i / (rmRows.length - 1)) * pw,
      y: pT + ph - (r.grossRevenue / maxRev) * ph,
    }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      <text x="16" y="${pT + ph / 2}" transform="rotate(-90 16 ${pT + ph / 2})" text-anchor="middle" font-size="9.5" font-weight="700" letter-spacing="1.5" fill="#475569">OMZET</text>
      <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ph}" stroke="#334155" stroke-width="1.5" />
      <line x1="${pL}" y1="${pT + ph}" x2="${w - pR}" y2="${pT + ph}" stroke="#334155" stroke-width="1.5" />
      ${[0, 0.5, 1]
        .map((t) => {
          const y = pT + ph - t * ph;
          return `<line x1="${pL}" y1="${y}" x2="${w - pR}" y2="${y}" stroke="#94a3b8" stroke-opacity="0.3" stroke-dasharray="3 4" />
            <line x1="${pL - 4}" y1="${y}" x2="${pL + 4}" y2="${y}" stroke="#334155" stroke-width="1.3" />
            <text x="${pL - 10}" y="${y + 4}" text-anchor="end" font-size="10" fill="#475569">${t === 0 ? "0" : `Rp ${Math.round((maxRev * t) / 1000).toLocaleString("id-ID")}rb`}</text>`;
        })
        .join("")}
      <path d="${buildStraightLinePath(pts)}" fill="none" stroke="#FFBA00" stroke-width="2.4" />
      ${rmRows
        .map(
          (rm, i) => `
          <line x1="${pts[i].x}" y1="${pT + ph - 3}" x2="${pts[i].x}" y2="${pT + ph + 4}" stroke="#334155" stroke-width="1.2" />
          <circle cx="${pts[i].x}" cy="${pts[i].y}" r="5" fill="#FFFFFF" stroke="#FFBA00" stroke-width="2.4" />
          <text x="${pts[i].x}" y="${Math.max(14, pts[i].y - 10)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B45309">${rm.sessions}x · Rp ${Math.round(rm.grossRevenue / 1000)}rb</text>
          <text x="${pts[i].x}" y="${pT + ph + 17}" text-anchor="middle" font-size="10" fill="#334155">${escapeHtml(rm.roomName.length > 22 ? `${rm.roomName.slice(0, 21)}...` : rm.roomName)}</text>
        `,
        )
        .join("")}
    </svg>`;
  }

  function buildPrintableHtmlDocument(forAutoPrint: boolean): string {
    const cleanSvg = (el: SVGSVGElement | null) =>
      (el?.outerHTML ?? "<p>Grafik tidak tersedia.</p>")
        .replace(/fill="var\(--surface,\s*#FFFFFF\)"/gi, 'fill="#FFFFFF"')
        .replace(/class="[^"]*"/g, "")
        .replace(/currentColor/g, "#334155");

    const printableRevSvg = cleanSvg(revenueSvgRef.current);
    const printableRoomSvg = cleanSvg(roomSvgRef.current);
    const primaryLabel = mode === "admin" ? "Hak Bersih Mitra (90%)" : "Komisi Platform (10%)";

    const revTableRowsHtml = buckets
      .map(
        (b) => `
        <tr>
          <td>${escapeHtml(b.fullRangeLabel)}</td>
          <td class="num">${b.sessions} sesi</td>
          <td class="num">Rp ${b.gross.toLocaleString("id-ID")}</td>
          <td class="num">Rp ${b.primaryMetric.toLocaleString("id-ID")}</td>
          <td>${escapeHtml(
            b.roomDetails.length > 0
              ? b.roomDetails.map((rd) => `${rd.roomName} (${rd.sessions}x)`).join(", ")
              : "-",
          )}</td>
        </tr>`,
      )
      .join("");

    const roomSeriesMatrixHtml = roomSeriesLines
      .map(
        (l) => `
        <tr>
          <td><strong>${escapeHtml(l.roomName)}</strong><br/><span class="sub">${escapeHtml(l.workspaceShortName)}</span></td>
          <td>${l.demandCategory === "PALING_SERING" ? "Banyak Dipilih" : l.demandCategory === "JARANG_DIPILIH" ? "Jarang Dipilih" : "Moderat"}</td>
          <td class="num">${l.totalValue} ${roomMetric === "hours" ? "jam" : "sesi"}</td>
          <td class="num">${l.trendDirection}</td>
          <td class="num">~${l.predictedNext} sesi</td>
          <td class="num">${l.reviewCount > 0 ? `★ ${l.avgRating.toFixed(1)} (${l.reviewCount})` : "-"}</td>
        </tr>`,
      )
      .join("");

    const rowsHtml = filteredRows
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(formatIsoToDdMmYyyy(r.date))}</td>
          <td>${escapeHtml(r.workspaceName)}</td>
          <td>${escapeHtml(r.roomName)}</td>
          <td>${escapeHtml(r.title)}</td>
          <td>${escapeHtml(r.status)}</td>
          <td class="num">Rp ${r.totalPrice.toLocaleString("id-ID")}</td>
          <td class="num">Rp ${(mode === "admin" ? r.vendorNet : r.platformFee).toLocaleString("id-ID")}</td>
        </tr>`,
      )
      .join("");

    const roomRowsHtml = (roomReport?.rooms ?? [])
      .map((r) => {
        const clientsText =
          r.topClients && r.topClients.length > 0
            ? r.topClients.map((c) => `${c.name} (${c.sessions}x)`).join(", ")
            : r.topClientName
              ? `${r.topClientName} (${r.topClientSessions}x)`
              : "-";
        return `
        <tr>
          <td>#${r.rank}</td>
          <td><strong>${escapeHtml(r.roomName)}</strong><br/><span class="sub">${escapeHtml(r.workspaceShortName)} · ${escapeHtml(r.city)} · Kap ${r.capacity} org · Rp ${r.pricePerHour.toLocaleString("id-ID")}/jam</span></td>
          <td>${r.demandCategory === "PALING_SERING" ? "Banyak Dipilih" : r.demandCategory === "JARANG_DIPILIH" ? "Jarang Dipilih" : "Moderat"}</td>
          <td class="num">${r.totalSessions} sesi (${r.totalHours} j · ${r.sharePercent}%)</td>
          <td>${r.uniqueClients} klien<br/><span class="sub">Tersering: ${escapeHtml(clientsText)}</span></td>
          <td>${r.reviewCount > 0 ? `★ ${r.avgRating.toFixed(1)} (${r.reviewCount})` : "-"}<br/><span class="sub">${escapeHtml(r.selectionFactorReason)}</span></td>
          <td class="num">${r.trendDirection} (~${r.predictedNextSessions} sesi)</td>
        </tr>`;
      })
      .join("");

    const reviewsHtml = (roomReport?.featuredReviews ?? [])
      .map(
        (rv) => `
        <tr>
          <td><strong>${escapeHtml(rv.userName)}</strong></td>
          <td>${escapeHtml(rv.roomName)}<br/><span class="sub">${escapeHtml(rv.workspaceShortName)}</span></td>
          <td class="num">★ ${rv.rating}.0</td>
          <td>${escapeHtml(rv.reasonTag)} (${escapeHtml(rv.sentiment)})</td>
          <td>"${escapeHtml(rv.comment)}"</td>
        </tr>`,
      )
      .join("");

    const adminSectionHtml = adminExtras
      ? `
  <h2>Ringkasan Platform Mitra (${escapeHtml(scopedPanelData.scopeTitle)} · ${escapeHtml(periodRangeLabel)})</h2>
  <div class="kpis kpis-4">
    <div class="kpi"><div class="kpi-label">Jadwal Aktif</div><div class="kpi-val">${scopedPanelData.scheduledCount}</div><div class="sub">Status DIJADWALKAN · ${escapeHtml(scopedPanelData.scopeTitle)}</div></div>
    <div class="kpi"><div class="kpi-label">Total Transaksi</div><div class="kpi-val">${scopedPanelData.totalTxInScope}</div><div class="sub">${scopedPanelData.completedCount} selesai${scopedPanelData.cancelledCount > 0 ? ` · ${scopedPanelData.cancelledCount} dibatalkan` : ""}</div></div>
    <div class="kpi"><div class="kpi-label">Jam Produktif</div><div class="kpi-val">${scopedPanelData.productiveHoursInScope.toLocaleString("id-ID")} Jam</div><div class="sub">${scopedPanelData.activeRoomsCountInScope} ruang · ${escapeHtml(scopedPanelData.scopeTitle)}</div></div>
    <div class="kpi"><div class="kpi-label">Pesanan Menu &amp; Ulasan</div><div class="kpi-val">${scopedPanelData.totalMenuQty} Item</div><div class="sub">${scopedPanelData.orderedMenus.length} varian menu · ${scopedPanelData.periodReviews.length} ulasan</div></div>
  </div>
  <h2>Ringkasan Bisnis &amp; Langganan Mitra (${escapeHtml(scopedPanelData.scopeTitle)})</h2>
  <div class="kpis kpis-4">
    <div class="kpi"><div class="kpi-label">Omzet Kotor Periode (${daySpan} hari)</div><div class="kpi-val">Rp ${summary.gross.toLocaleString("id-ID")}</div><div class="sub">Total seluruh waktu: Rp ${adminExtras.allTimeGross.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Komisi Platform (10%)</div><div class="kpi-val">Rp ${summary.fee.toLocaleString("id-ID")}</div><div class="sub">Total seluruh waktu: Rp ${adminExtras.allTimeCommission.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Hak Bersih Mitra (90%)</div><div class="kpi-val">Rp ${summary.net.toLocaleString("id-ID")}</div><div class="sub">Total seluruh waktu: Rp ${adminExtras.allTimeNet.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Langganan SaaS (${escapeHtml(adminExtras.subscriptionStatus)})</div><div class="kpi-val">Rp ${adminExtras.subscriptionFee.toLocaleString("id-ID")}/bln</div><div class="sub">${escapeHtml(adminExtras.subscriptionPlan)}${adminExtras.daysRemaining !== null ? ` · Sisa ${adminExtras.daysRemaining} hari` : ""}</div></div>
  </div>
  ${
    scopedPanelData.scopedAdminRoomBreakdown.length > 0
      ? `<div class="chart-box">
    <div class="chart-title">Grafik Garis Performa Ruangan - ${escapeHtml(displayEntityName)}</div>
    ${buildPrintableAdminRoomPerfSvg(scopedPanelData.scopedAdminRoomBreakdown)}
  </div>
  <table>
    <thead><tr><th>Ruangan</th><th class="num">Sesi (Semua)</th><th class="num">Total Jam</th><th class="num">Omzet Kotor</th><th class="num">Hak Bersih (90%)</th></tr></thead>
    <tbody>${scopedPanelData.scopedAdminRoomBreakdown
      .map(
        (rm) =>
          `<tr><td><strong>${escapeHtml(rm.roomName)}</strong></td><td class="num">${rm.sessions} sesi</td><td class="num">${(Math.round(rm.hours * 100) / 100).toLocaleString("id-ID")} jam</td><td class="num">Rp ${rm.grossRevenue.toLocaleString("id-ID")}</td><td class="num">Rp ${rm.vendorNet.toLocaleString("id-ID")}</td></tr>`,
      )
      .join("")}</tbody>
  </table>`
      : ""
  }
  <h2>Katalog Ruangan &amp; Menu/Fasilitas (${escapeHtml(scopedPanelData.scopeTitle)})</h2>
  <table>
    <thead><tr><th>Ruangan</th><th>Tipe</th><th class="num">Kapasitas</th><th>Jam Operasional</th><th class="num">Tarif / Jam</th><th>Status</th></tr></thead>
    <tbody>${scopedPanelData.scopedAdminRooms
      .map(
        (rm) =>
          `<tr><td><strong>${escapeHtml(rm.name)}</strong></td><td>${escapeHtml(rm.type)}</td><td class="num">${rm.capacity} org</td><td>${escapeHtml(rm.openTime)} - ${escapeHtml(rm.closeTime)}</td><td class="num">Rp ${rm.pricePerHour.toLocaleString("id-ID")}</td><td>${rm.isActive === false ? "Nonaktif" : "Aktif"}</td></tr>`,
      )
      .join("")}</tbody>
  </table>
  ${
    scopedPanelData.catalogMenus.length > 0
      ? `<table>
    <thead><tr><th>Katalog Menu / Fasilitas Mitra</th><th>Kategori</th><th class="num">Porsi / Kapasitas</th><th class="num">Harga</th></tr></thead>
    <tbody>${scopedPanelData.catalogMenus
      .map(
        (fc) =>
          `<tr><td><strong>${escapeHtml(fc.name)}</strong></td><td>${escapeHtml(fc.category)}</td><td class="num">${fc.servings ? `${fc.servings} org` : "-"}</td><td class="num">Rp ${fc.price.toLocaleString("id-ID")}</td></tr>`,
      )
      .join("")}</tbody>
  </table>`
      : ""
  }
  <h2>Rekap &amp; Riwayat Peminjaman (${escapeHtml(scopedPanelData.scopeTitle)} · ${escapeHtml(periodRangeLabel)})</h2>
  <table>
    <thead><tr><th>Invoice</th><th>Waktu Sewa</th><th>Ruangan</th><th>Kegiatan &amp; Penyewa</th><th>Add-on</th><th class="num">Omzet Kotor</th><th class="num">Hak Bersih (90%)</th><th>Status</th></tr></thead>
    <tbody>${scopedPanelData.scopedAdminBookings.length > 0
      ? scopedPanelData.scopedAdminBookings
          .map(
            (b) =>
              `<tr><td>${escapeHtml(b.invoiceNumber || "INV-CAMPUS")}</td><td>${escapeHtml(b.date)}<br/><span class="sub">${escapeHtml(b.startTime)} - ${escapeHtml(b.endTime)}</span></td><td>${escapeHtml(b.roomName)}</td><td><strong>${escapeHtml(b.title)}</strong><br/><span class="sub">${escapeHtml(b.customerName)} (${escapeHtml(b.customerEmail)})</span></td><td>${escapeHtml(b.facilityNames.length > 0 ? b.facilityNames.join(", ") : "Tanpa Add-on")}</td><td class="num">Rp ${b.totalPrice.toLocaleString("id-ID")}</td><td class="num">Rp ${b.vendorNet.toLocaleString("id-ID")}</td><td>${escapeHtml(b.status)} (${escapeHtml(b.paymentStatus)})${b.cancelReason ? `<br/><span class="sub">${escapeHtml(b.cancelReason)}</span>` : ""}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="8" style="text-align:center;color:#64748b;">Tidak ada riwayat peminjaman untuk filter dan rentang tanggal ini.</td></tr>'}</tbody>
  </table>`
      : "";

    const mostUsed = roomReport?.mostUsedRoom;
    const leastUsed = roomReport?.leastUsedRoom;

    const saGrossShow = scopedPanelData.activeMitraMeta
      ? summary.gross
      : superAdminExtras?.totalGrossTurnover ?? 0;
    const saCommShow = scopedPanelData.activeMitraMeta
      ? summary.fee
      : superAdminExtras?.totalPlatformCommission ?? 0;
    const saSubShow = scopedPanelData.activeMitraMeta
      ? scopedPanelData.activeMitraMeta.subscriptionFee
      : superAdminExtras?.totalMonthlySubscription ?? 0;
    const saHoursShow = scopedPanelData.activeMitraMeta
      ? Math.round(filteredRows.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100) / 100
      : superAdminExtras?.totalProductiveHours ?? 0;
    const saTopWsShow = scopedPanelData.activeMitraMeta
      ? scopedPanelData.activeMitraMeta.name
      : superAdminExtras?.mostPopularWorkspace ?? "-";
    const saTopRoomShow = scopedPanelData.activeMitraMeta
      ? mostUsed?.roomName ?? "-"
      : superAdminExtras?.mostPopularRoom ?? "-";

    const superAdminSectionHtml = superAdminExtras
      ? `
  <h2>Statistik &amp; Rekap Finansial (${escapeHtml(scopedPanelData.scopeTitle)})</h2>
  <div class="kpis kpis-4">
    <div class="kpi"><div class="kpi-label">Total Pemasukan Platform</div><div class="kpi-val">Rp ${(saCommShow + saSubShow).toLocaleString("id-ID")}</div><div class="sub">Komisi 10% + SaaS</div></div>
    <div class="kpi"><div class="kpi-label">Komisi Transaksi (10%)</div><div class="kpi-val">Rp ${saCommShow.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Langganan Mitra (SaaS)</div><div class="kpi-val">Rp ${saSubShow.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Omzet Ekosistem / Mitra</div><div class="kpi-val">Rp ${saGrossShow.toLocaleString("id-ID")}</div></div>
  </div>
  <div class="kpis kpis-4">
    <div class="kpi"><div class="kpi-label">${scopedPanelData.activeMitraMeta ? "Mitra Terpilih" : "#1 Top Workspace"}</div><div class="kpi-val" style="font-size:14px;">${escapeHtml(saTopWsShow)}</div></div>
    <div class="kpi"><div class="kpi-label">Ruangan Terfavorit</div><div class="kpi-val" style="font-size:14px;">${escapeHtml(saTopRoomShow)}</div></div>
    <div class="kpi"><div class="kpi-label">Jam Produktif</div><div class="kpi-val">${saHoursShow.toLocaleString("id-ID")} Jam</div></div>
    <div class="kpi"><div class="kpi-label">Waktu Tersibuk</div><div class="kpi-val">13:00 - 17:00</div></div>
  </div>
  ${
    !scopedPanelData.activeMitraMeta
      ? `<table>
    <thead><tr><th>Metrik Ringkasan Platform</th><th class="num">Nilai</th><th>Keterangan</th></tr></thead>
    <tbody>${superAdminExtras.stats
      .map(
        (st) =>
          `<tr><td><strong>${escapeHtml(st.label)}</strong></td><td class="num">${st.value}</td><td>${escapeHtml(st.hint)}</td></tr>`,
      )
      .join("")}</tbody>
  </table>`
      : ""
  }
  <h2>Analitik Wilayah (${scopedPanelData.scopedRegionsBreakdown.length} Kota Terkait)</h2>
  <div class="chart-box">
    <div class="chart-title">Grafik Garis Tren Wilayah - ${escapeHtml(scopedPanelData.scopeTitle)}</div>
    ${buildPrintableRegionSvg(scopedPanelData.scopedRegionsBreakdown)}
  </div>
  <table>
    <thead><tr><th>Kota / Wilayah</th><th class="num">Mitra &amp; Ruang</th><th class="num">Total Sesi</th><th class="num">Jam Produktif</th><th class="num">Pangsa</th><th>Workspace Unggulan</th><th class="num">Omzet Kotor</th></tr></thead>
    <tbody>${scopedPanelData.scopedRegionsBreakdown
      .map(
        (rg) =>
          `<tr><td><strong>${escapeHtml(rg.city)}</strong></td><td class="num">${rg.partnerCount} mitra · ${rg.roomCount} ruang</td><td class="num">${rg.bookingCount} sesi</td><td class="num">${rg.productiveHours} jam</td><td class="num">${rg.bookingSharePercent}%</td><td>${escapeHtml(rg.topWorkspaceName)}</td><td class="num">Rp ${rg.grossRevenue.toLocaleString("id-ID")}</td></tr>`,
      )
      .join("")}</tbody>
  </table>
  <h2>Rekapitulasi Finansial Mitra (${scopedPanelData.scopedWorkspacesBreakdown.length} Mitra)</h2>
  <table>
    <thead><tr><th>Nama Workspace</th><th>Kota</th><th class="num">Jumlah Sewa</th><th class="num">Omzet Kotor</th><th class="num">Komisi Platform (10%)</th><th class="num">Hak Mitra (90%)</th><th>Langganan SaaS</th></tr></thead>
    <tbody>${scopedPanelData.scopedWorkspacesBreakdown
      .map(
        (ws) =>
          `<tr><td><strong>${escapeHtml(ws.name)}</strong><br/><span class="sub">@${escapeHtml(ws.shortName)}</span></td><td>${escapeHtml(ws.city)}</td><td class="num">${ws.bookingCount} sesi</td><td class="num">Rp ${ws.totalGrossRevenue.toLocaleString("id-ID")}</td><td class="num">Rp ${ws.platformCommission.toLocaleString("id-ID")}</td><td class="num">Rp ${ws.vendorNetRevenue.toLocaleString("id-ID")}</td><td>Rp ${ws.subscriptionFee.toLocaleString("id-ID")}/bln (${escapeHtml(ws.subscriptionStatus)})</td></tr>`,
      )
      .join("")}</tbody>
  </table>
  ${
    scopedPanelData.activeMitraMeta && scopedPanelData.catalogMenus.length > 0
      ? `<h2>Katalog Menu &amp; Paket Tersedia - ${escapeHtml(scopedPanelData.activeMitraMeta.name)}</h2>
  <table>
    <thead><tr><th>Nama Menu / Paket</th><th>Kategori</th><th class="num">Porsi</th><th class="num">Harga</th></tr></thead>
    <tbody>${scopedPanelData.catalogMenus
      .map(
        (cm) =>
          `<tr><td><strong>${escapeHtml(cm.name)}</strong></td><td>${escapeHtml(cm.category)}</td><td class="num">${cm.servings ? `${cm.servings} org` : "-"}</td><td class="num">Rp ${cm.price.toLocaleString("id-ID")}</td></tr>`,
      )
      .join("")}</tbody>
  </table>`
      : ""
  }
  <h2>Daftar Mitra, Kontrak &amp; Pengelola (${scopedPanelData.scopedPartners.length} Mitra)</h2>
  <table>
    <thead><tr><th>Mitra Workspace</th><th>Kota</th><th>Approval</th><th>Paket &amp; Status SaaS</th><th class="num">Ruang</th><th>Admin Pengelola</th></tr></thead>
    <tbody>${scopedPanelData.scopedPartners
      .map(
        (pt) =>
          `<tr><td><strong>${escapeHtml(pt.name)}</strong></td><td>${escapeHtml(pt.city)}</td><td>${escapeHtml(pt.approvalStatus)}</td><td>${escapeHtml(pt.subscriptionPlan)} · Rp ${pt.subscriptionFee.toLocaleString("id-ID")}/bln (${escapeHtml(pt.subscriptionStatus)})</td><td class="num">${pt.roomsCount}</td><td>${escapeHtml(pt.adminName || "-")}<br/><span class="sub">${escapeHtml(pt.adminEmail || "-")}</span></td></tr>`,
      )
      .join("")}</tbody>
  </table>
  <h2>Akun Terdaftar (${scopedPanelData.scopedAccounts.length} Akun)</h2>
  <table>
    <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Mitra / Organisasi</th><th>Status</th></tr></thead>
    <tbody>${scopedPanelData.scopedAccounts
      .map(
        (ac) =>
          `<tr><td><strong>${escapeHtml(ac.name)}</strong></td><td>${escapeHtml(ac.email)}</td><td>${escapeHtml(ac.role)}</td><td>${escapeHtml(ac.organizationName || "-")}</td><td>${ac.isActive ? "Aktif" : "Nonaktif"}</td></tr>`,
      )
      .join("")}</tbody>
  </table>
  <h2>Jejak Audit Aktivitas (${scopedPanelData.scopedAuditLogs.length} Catatan)</h2>
  <table>
    <thead><tr><th>Waktu</th><th>Aksi</th><th>Entitas</th><th>Pelaku</th><th>Ringkasan</th></tr></thead>
    <tbody>${scopedPanelData.scopedAuditLogs.length > 0
      ? scopedPanelData.scopedAuditLogs
          .map(
            (lg) =>
              `<tr><td>${escapeHtml(lg.createdAt)}</td><td><strong>${escapeHtml(lg.action)}</strong></td><td>${escapeHtml(lg.entity)}</td><td>${escapeHtml(lg.actorName)}${lg.actorRole ? ` (${escapeHtml(lg.actorRole)})` : ""}</td><td>${escapeHtml(lg.summary || "-")}</td></tr>`,
          )
          .join("")
      : '<tr><td colspan="5" style="text-align:center;color:#64748b;">Tidak ada jejak audit khusus untuk filter ini.</td></tr>'}</tbody>
  </table>`
      : "";

    return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Lengkap Panel &amp; Analitik - ${escapeHtml(displayEntityName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 24px; line-height: 1.45; }
    .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #b45309; }
    h1 { font-size: 21px; margin: 4px 0 2px; }
    h2 { font-size: 14.5px; margin: 22px 0 8px; padding-top: 4px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { font-size: 11.5px; color: #475569; }
    .sub { font-size: 10px; color: #64748b; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpis-4 { grid-template-columns: repeat(4, 1fr); }
    .kpis-2 { grid-template-columns: repeat(2, 1fr); }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; page-break-inside: avoid; }
    .kpi-label { font-size: 10px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 16px; font-weight: 800; margin-top: 3px; font-variant-numeric: tabular-nums; }
    .chart-box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; margin-bottom: 16px; background: #ffffff; page-break-inside: avoid; }
    .chart-title { font-size: 12.5px; font-weight: 700; margin-bottom: 8px; color: #0f172a; }
    .chart-box svg { width: 100%; height: auto; display: block; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 16px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; }
    @media print { body { margin: 8px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">VeteranSpace · Laporan Resmi ${mode === "admin" ? "Panel Admin Mitra" : "Panel Super Admin"}</div>
      <h1>${escapeHtml(displayEntityName)}</h1>
      <div class="meta">${escapeHtml(scopedPanelData.filterLabelText)}: <strong>${escapeHtml(scopedPanelData.filterValueText)}</strong> · Periode: ${escapeHtml(periodRangeLabel)} (${daySpan} hari)</div>
    </div>
    <div class="meta">Dicetak: ${escapeHtml(new Date().toLocaleString("id-ID"))}</div>
  </div>

  <h2>Ringkasan Periode Terpilih (${escapeHtml(periodRangeLabel)})</h2>
  <div class="kpis kpis-4">
    <div class="kpi"><div class="kpi-label">Omzet Kotor (${daySpan} hari)</div><div class="kpi-val">Rp ${summary.gross.toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">${primaryLabel}</div><div class="kpi-val">Rp ${(mode === "admin" ? summary.net : summary.fee).toLocaleString("id-ID")}</div></div>
    <div class="kpi"><div class="kpi-label">Sesi Terkonfirmasi</div><div class="kpi-val">${summary.count} Sesi</div></div>
    <div class="kpi"><div class="kpi-label">Puncak Periode</div><div class="kpi-val" style="font-size:13px;">${escapeHtml(summary.peakBucket && summary.peakBucket.gross > 0 ? `${summary.peakBucket.fullRangeLabel} · Rp ${summary.peakBucket.gross.toLocaleString("id-ID")}` : "Belum ada")}</div></div>
  </div>

  <div class="chart-box">
    <div class="chart-title">Grafik Garis Pendapatan - ${escapeHtml(periodRangeLabel)}</div>
    ${printableRevSvg}
  </div>

  <table>
    <thead>
      <tr>
        <th>Tanggal / Periode</th>
        <th class="num">Sesi</th>
        <th class="num">Omzet Kotor</th>
        <th class="num">${primaryLabel}</th>
        <th>Ruangan Dipesan</th>
      </tr>
    </thead>
    <tbody>
      ${revTableRowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;">Tidak ada titik data pada rentang tanggal ini.</td></tr>'}
    </tbody>
  </table>

  <div class="chart-box">
    <div class="chart-title">Grafik Garis Penggunaan Ruangan &amp; Prediksi Kebutuhan - ${escapeHtml(periodRangeLabel)}</div>
    ${printableRoomSvg}
  </div>

  ${
    mostUsed
      ? `<div class="kpis kpis-2">
    <div class="kpi"><div class="kpi-label" style="color:#047857;">Paling Sering Dipilih</div><div class="kpi-val">${escapeHtml(mostUsed.roomName)} (${escapeHtml(mostUsed.workspaceShortName)})</div><div class="sub">${mostUsed.totalSessions} sesi · ${mostUsed.totalHours} jam · Proyeksi ~${mostUsed.predictedNextSessions} sesi</div></div>
    ${
      leastUsed && leastUsed.roomId !== mostUsed.roomId
        ? `<div class="kpi"><div class="kpi-label" style="color:#b45309;">Paling Jarang Dipilih</div><div class="kpi-val">${escapeHtml(leastUsed.roomName)} (${escapeHtml(leastUsed.workspaceShortName)})</div><div class="sub">${leastUsed.totalSessions} sesi · ${leastUsed.totalHours} jam · Proyeksi ~${leastUsed.predictedNextSessions} sesi</div></div>`
        : ""
    }
  </div>`
      : ""
  }

  <table>
    <thead>
      <tr>
        <th>Ruangan (Seri Grafik)</th>
        <th>Status Pilihan</th>
        <th class="num">Total (${roomMetric === "hours" ? "Jam" : "Sesi"})</th>
        <th class="num">Tren</th>
        <th class="num">Proyeksi</th>
        <th class="num">Rating</th>
      </tr>
    </thead>
    <tbody>
      ${roomSeriesMatrixHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Belum ada seri ruangan.</td></tr>'}
    </tbody>
  </table>

  ${
    roomReport
      ? `<h2>Analisis Peringkat Ruangan, Klien Tersering &amp; Ulasan Client</h2>
  <table>
    <thead>
      <tr>
        <th>Rank</th>
        <th>Ruangan &amp; Spesifikasi</th>
        <th>Kategori</th>
        <th class="num">Pemakaian</th>
        <th>Klien Tersering</th>
        <th>Ulasan &amp; Alasan</th>
        <th class="num">Prediksi</th>
      </tr>
    </thead>
    <tbody>
      ${roomRowsHtml}
    </tbody>
  </table>
  <h2>Menu Paket &amp; Makanan Dipesan - ${escapeHtml(scopedPanelData.scopeTitle)} (${scopedPanelData.orderedMenus.length} Item · Total ${scopedPanelData.totalMenuQty}x)</h2>
  <table>
    <thead>
      <tr>
        <th>Menu / Paket</th>
        <th>Kategori</th>
        <th class="num">Harga Satuan</th>
        <th class="num">Pesanan</th>
        <th class="num">Qty Dipesan</th>
        <th class="num">Total Omzet Menu</th>
      </tr>
    </thead>
    <tbody>
      ${scopedPanelData.orderedMenus.length > 0
        ? scopedPanelData.orderedMenus
            .map(
              (m) =>
                `<tr><td><strong>${escapeHtml(m.facilityName)}</strong></td><td>${escapeHtml(m.category)}</td><td class="num">Rp ${m.unitPrice.toLocaleString("id-ID")}</td><td class="num">${m.orderCount} sesi</td><td class="num">${m.totalQty}x</td><td class="num">Rp ${m.totalSubtotal.toLocaleString("id-ID")}</td></tr>`,
            )
            .join("")
        : `<tr><td colspan="6" style="text-align:center;color:#64748b;">Belum ada pesanan menu paket atau makanan untuk ${escapeHtml(scopedPanelData.scopeTitle)} pada periode ${escapeHtml(periodRangeLabel)}.</td></tr>`}
    </tbody>
  </table>
  <h2>Semua Ulasan Client pada Periode Terpilih (${scopedPanelData.periodReviews.length} Ulasan)</h2>
  <table>
    <thead>
      <tr>
        <th>Nama Client</th>
        <th>Ruangan &amp; Mitra</th>
        <th class="num">Rating</th>
        <th>Kategori</th>
        <th>Komentar</th>
      </tr>
    </thead>
    <tbody>
      ${reviewsHtml || `<tr><td colspan="5" style="text-align:center;color:#64748b;">Belum ada ulasan client untuk ${escapeHtml(scopedPanelData.scopeTitle)} pada periode ${escapeHtml(periodRangeLabel)}.</td></tr>`}
    </tbody>
  </table>`
      : ""
  }

  <h2>Rincian Transaksi Periode Terpilih (${filteredRows.length} Transaksi)</h2>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Mitra Workspace</th>
        <th>Ruangan</th>
        <th>Kegiatan / Pesanan</th>
        <th>Status</th>
        <th class="num">Omzet Kotor</th>
        <th class="num">${primaryLabel}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Tidak ada transaksi pada rentang tanggal ini.</td></tr>'}
    </tbody>
  </table>

  ${adminSectionHtml}
  ${superAdminSectionHtml}
  ${forAutoPrint ? "<script>window.onload = function(){ window.print(); }</script>" : ""}
</body>
</html>`;
  }

  function handlePrintPdfWithChart() {
    const html = buildPrintableHtmlDocument(true);
    const win = window.open("", "_blank", "width=1024,height=780");
    if (!win) {
      setExportNotice("Pop-up diblokir browser. Izinkan pop-up untuk mencetak atau simpan sebagai PDF.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    setExportNotice("Jendela cetak dibuka. Pilih \"Save as PDF\" pada dialog cetak.");
  }

  function handleDownloadCsv() {
    const csvCell = (val: string | number): string => {
      if (typeof val === "number") return String(val);
      const cleaned = String(val)
        .replace(/\u2014/g, "-")
        .replace(/\r?\n+/g, " ")
        .replace(/"/g, '""');
      return `"${cleaned}"`;
    };
    const csvRow = (cells: Array<string | number>): string =>
      cells.map(csvCell).join(";");

    const primaryLabel =
      mode === "admin" ? "Hak Bersih Mitra 90% (Rp)" : "Komisi Platform 10% (Rp)";
    const primarySummary = mode === "admin" ? summary.net : summary.fee;
    const metricUnit = roomMetric === "hours" ? "Jam" : "Sesi";

    const mostUsed = roomReport?.mostUsedRoom;
    const leastUsed = roomReport?.leastUsedRoom;

    const lines: string[] = [
      csvRow(["VETERANSPACE - LAPORAN LENGKAP PANEL & ANALITIK RUANGAN"]),
      csvRow(["Entitas / Cakupan", displayEntityName]),
      csvRow(["Peran Panel", mode === "admin" ? "Panel Admin Mitra" : "Panel Super Admin"]),
      csvRow([
        mode === "admin" ? "Filter Ruangan" : "Filter Mitra",
        activeScopeOption ? activeScopeOption.label : mode === "admin" ? "Tampilkan Semua Ruangan" : "Tampilkan Semua Mitra",
      ]),
      csvRow(["Periode Tanggal", periodRangeLabel]),
      csvRow(["Rentang Hari", daySpan]),
      csvRow(["Dicetak Pada", new Date().toLocaleString("id-ID")]),
      "",

      csvRow(["[BAGIAN 1] RINGKASAN EKSEKUTIF PERIODE TERPILIH"]),
      csvRow(["No", "Indikator", "Nilai", "Satuan", "Keterangan"]),
      csvRow([1, "Total Omzet Kotor Periode", summary.gross, "Rp", "Akumulasi transaksi terkonfirmasi"]),
      csvRow([2, "Komisi Platform 10% Periode", summary.fee, "Rp", "Hak pengelola platform VeteranSpace"]),
      csvRow([3, "Hak Bersih Mitra 90% Periode", summary.net, "Rp", "Pendapatan bersih untuk mitra"]),
      csvRow([4, "Total Sesi Terkonfirmasi", summary.count, "Sesi", "Tidak termasuk pesanan dibatalkan"]),
      csvRow([
        5,
        "Rata-rata Omzet per Titik Grafik",
        summary.avgPerBucket,
        "Rp",
        `${buckets.length} titik waktu pada grafik garis`,
      ]),
      csvRow([
        6,
        "Puncak Periode",
        summary.peakBucket && summary.peakBucket.gross > 0 ? summary.peakBucket.gross : 0,
        "Rp",
        summary.peakBucket && summary.peakBucket.gross > 0
          ? summary.peakBucket.fullRangeLabel
          : "Belum ada transaksi",
      ]),
      "",

      csvRow(["[BAGIAN 2] DATA GRAFIK GARIS PENDAPATAN (DERET TANGGAL)"]),
      csvRow([
        "No",
        "Tanggal / Periode",
        "Jumlah Sesi",
        "Omzet Kotor (Rp)",
        primaryLabel,
        "Daftar Ruangan pada Titik Ini",
      ]),
      ...buckets.map((b, idx) =>
        csvRow([
          idx + 1,
          b.fullRangeLabel,
          b.sessions,
          b.gross,
          b.primaryMetric,
          b.roomDetails.length > 0
            ? b.roomDetails.map((rd) => `${rd.roomName} (${rd.sessions}x · Rp ${rd.gross.toLocaleString("id-ID")})`).join(" | ")
            : "-",
        ]),
      ),
      csvRow(["", "TOTAL PERIODE", summary.count, summary.gross, primarySummary, "-"]),
      "",

      csvRow([`[BAGIAN 3A] DATA GRAFIK GARIS PENGGUNAAN RUANGAN - MATRIKS PER TANGGAL (${metricUnit.toUpperCase()})`]),
      csvRow([
        "No",
        "Tanggal / Periode",
        ...roomSeriesLines.map((l) => `${l.roomName} (${l.workspaceShortName}) [${metricUnit}]`),
        `Total Semua Ruangan [${metricUnit}]`,
      ]),
      ...buckets.map((b, bIdx) => {
        const vals = roomSeriesLines.map((l) => l.values[bIdx] ?? 0);
        const rowSum = Math.round(vals.reduce((s, v) => s + v, 0) * 100) / 100;
        return csvRow([bIdx + 1, b.fullRangeLabel, ...vals, rowSum]);
      }),
      csvRow([
        "",
        `TOTAL PERIODE (${metricUnit})`,
        ...roomSeriesLines.map((l) => l.totalValue),
        Math.round(roomSeriesLines.reduce((s, l) => s + l.totalValue, 0) * 100) / 100,
      ]),
      csvRow([
        "",
        "PROYEKSI PERIODE BERIKUTNYA (Sesi)",
        ...roomSeriesLines.map((l) => l.predictedNext),
        roomSeriesLines.reduce((s, l) => s + l.predictedNext, 0),
      ]),
      "",

      csvRow(["[BAGIAN 3B] RINGKASAN SERI GRAFIK, PALING SERING VS JARANG DIPILIH & PREDIKSI"]),
      csvRow([
        "No",
        "Ruangan",
        "Mitra Workspace",
        "Status Permintaan",
        `Total (${metricUnit})`,
        "Tren",
        "Proyeksi Sesi Berikutnya",
        "Rating Rata-rata",
        "Jumlah Ulasan",
      ]),
      ...roomSeriesLines.map((l, idx) => {
        const isMost =
          mostUsed && l.roomName === mostUsed.roomName && l.workspaceShortName === mostUsed.workspaceShortName;
        const isLeast =
          leastUsed &&
          leastUsed.roomId !== mostUsed?.roomId &&
          l.roomName === leastUsed.roomName &&
          l.workspaceShortName === leastUsed.workspaceShortName;
        const statusLabel = isMost
          ? "Paling Sering Dipilih"
          : isLeast
            ? "Paling Jarang Dipilih"
            : l.demandCategory === "PALING_SERING"
              ? "Banyak Dipilih"
              : l.demandCategory === "JARANG_DIPILIH"
                ? "Jarang Dipilih"
                : "Moderat";
        return csvRow([
          idx + 1,
          l.roomName,
          l.workspaceShortName,
          statusLabel,
          l.totalValue,
          l.trendDirection,
          l.predictedNext,
          l.reviewCount > 0 ? Number(l.avgRating.toFixed(1)) : 0,
          l.reviewCount,
        ]);
      }),
      "",
    ];

    if (roomReport) {
      lines.push(
        csvRow(["[BAGIAN 4] ANALISIS PERINGKAT RUANGAN, KLIEN TERSERING & FAKTOR PENENTU"]),
        csvRow([
          "Rank",
          "Ruangan",
          "Mitra Workspace",
          "Kota",
          "Tipe",
          "Kapasitas (Org)",
          "Jam Operasional",
          "Tarif/Jam (Rp)",
          "Status Permintaan",
          "Total Sesi",
          "Total Jam",
          "Pangsa (%)",
          "Klien Unik",
          "Daftar Klien Tersering",
          "Jam Puncak",
          "Add-on Terlaris",
          "Rating",
          "Jumlah Ulasan",
          "Tren",
          "Proyeksi Sesi",
          "Faktor Penentu Pilihan",
        ]),
        ...roomReport.rooms.map((rm) =>
          csvRow([
            rm.rank,
            rm.roomName,
            rm.workspaceShortName,
            rm.city,
            rm.roomType,
            rm.capacity,
            `${rm.openTime} - ${rm.closeTime}`,
            rm.pricePerHour,
            rm.demandCategory === "PALING_SERING"
              ? "Banyak Dipilih"
              : rm.demandCategory === "JARANG_DIPILIH"
                ? "Jarang Dipilih"
                : "Moderat",
            rm.totalSessions,
            rm.totalHours,
            rm.sharePercent,
            rm.uniqueClients,
            rm.topClients && rm.topClients.length > 0
              ? rm.topClients.map((c) => `${c.name} (${c.sessions}x)`).join(" | ")
              : rm.topClientName
                ? `${rm.topClientName} (${rm.topClientSessions}x)`
                : "-",
            rm.peakSlotLabel,
            rm.topAddonName ?? "-",
            rm.reviewCount > 0 ? Number(rm.avgRating.toFixed(1)) : 0,
            rm.reviewCount,
            rm.trendDirection,
            rm.predictedNextSessions,
            rm.selectionFactorReason,
          ]),
        ),
        "",
        csvRow(["[BAGIAN 5] SEMUA ULASAN CLIENT PADA PERIODE TERPILIH"]),
        csvRow(["No", "Nama Client", "Ruangan", "Mitra", "Rating", "Kategori Alasan", "Sentimen", "Komentar", "Tanggal"]),
        ...(roomReport.featuredReviews.length > 0
          ? roomReport.featuredReviews.map((rv, idx) =>
              csvRow([
                idx + 1,
                rv.userName,
                rv.roomName,
                rv.workspaceShortName,
                rv.rating,
                rv.reasonTag,
                rv.sentiment,
                rv.comment,
                rv.createdAt.slice(0, 10),
              ]),
            )
          : [csvRow(["-", "-", "-", "-", 0, "-", "-", "Belum ada ulasan ruangan pada periode ini.", "-"])]),
        "",
        csvRow(["[BAGIAN 5B] MENU PAKET, MAKANAN & FASILITAS YANG DIPESAN PADA PERIODE INI"]),
        csvRow(["No", "Nama Menu / Paket", "Kategori", "Porsi", "Harga Satuan (Rp)", "Jumlah Pesanan (Sesi)", "Qty Dipesan", "Total Subtotal (Rp)"]),
        ...((roomReport.orderedMenus ?? []).length > 0
          ? roomReport.orderedMenus.map((m, idx) =>
              csvRow([
                idx + 1,
                m.facilityName,
                m.category,
                m.servings ?? 0,
                m.unitPrice,
                m.orderCount,
                m.totalQty,
                m.totalSubtotal,
              ]),
            )
          : [csvRow(["-", "Belum ada menu/paket yang dipesan pada rentang tanggal ini.", "-", 0, 0, 0, 0, 0])]),
        "",
      );
    }

    lines.push(
      csvRow(["[BAGIAN 6] RINCIAN TRANSAKSI PERIODE TERPILIH"]),
      csvRow([
        "No",
        "Tanggal (dd/mm/yyyy)",
        "Mitra Workspace",
        "Ruangan",
        "Kegiatan / Pesanan",
        "Status",
        "Durasi (Jam)",
        "Omzet Kotor (Rp)",
        "Komisi Platform 10% (Rp)",
        "Hak Bersih Mitra 90% (Rp)",
      ]),
      ...(filteredRows.length > 0
        ? filteredRows.map((r, idx) =>
            csvRow([
              idx + 1,
              formatIsoToDdMmYyyy(r.date),
              r.workspaceName,
              r.roomName,
              r.title,
              r.status,
              r.durationHours ?? 1,
              r.totalPrice,
              r.platformFee,
              r.vendorNet,
            ]),
          )
        : [csvRow(["-", "-", "-", "-", "Tidak ada transaksi pada rentang tanggal ini.", "-", 0, 0, 0, 0])]),
      csvRow([
        "",
        "",
        "",
        "",
        "TOTAL PERIODE",
        `${summary.count} Sesi`,
        Math.round(filteredRows.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100) / 100,
        summary.gross,
        summary.fee,
        summary.net,
      ]),
      "",
    );

    if (adminExtras) {
      lines.push(
        csvRow([`[BAGIAN 7] DATA PANEL ADMIN MITRA (${scopedPanelData.scopeTitle}) - RINGKASAN BISNIS & LANGGANAN SAAS`]),
        csvRow(["Item", "Nilai", "Keterangan"]),
        csvRow(["Nama Workspace", displayEntityName, `Kota ${adminExtras.city}`]),
        csvRow(["Alamat", adminExtras.address || "-", `Rating ${adminExtras.rating.toFixed(1)}`]),
        csvRow(["Paket Langganan SaaS", adminExtras.subscriptionPlan, `Status ${adminExtras.subscriptionStatus}`]),
        csvRow([
          "Biaya Langganan Bulanan (Rp)",
          adminExtras.subscriptionFee,
          adminExtras.daysRemaining !== null ? `Sisa masa aktif ${adminExtras.daysRemaining} hari` : "-",
        ]),
        csvRow(["Omzet Kotor Periode Terpilih (Rp)", summary.gross, `Filter: ${scopedPanelData.filterValueText}`]),
        csvRow(["Hak Bersih Mitra Periode Terpilih (Rp)", summary.net, `Periode ${periodRangeLabel}`]),
        csvRow(["Jadwal Aktif (Periode & Filter)", scopedPanelData.scheduledCount, `Status DIJADWALKAN (${scopedPanelData.scopeTitle})`]),
        csvRow(["Total Transaksi (Periode & Filter)", scopedPanelData.totalTxInScope, `${scopedPanelData.completedCount} selesai · ${scopedPanelData.cancelledCount} dibatalkan`]),
        csvRow(["Jam Produktif (Periode & Filter)", scopedPanelData.productiveHoursInScope, `${scopedPanelData.activeRoomsCountInScope} ruang aktif`]),
        csvRow(["Menu Paket Dipesan & Ulasan", scopedPanelData.totalMenuQty, `${scopedPanelData.orderedMenus.length} varian menu · ${scopedPanelData.periodReviews.length} ulasan`]),
        csvRow(["Omzet Kotor Keseluruhan Workspace (Rp)", adminExtras.allTimeGross, "Seluruh transaksi aktif & selesai"]),
        csvRow(["Hak Bersih Mitra Keseluruhan Workspace (Rp)", adminExtras.allTimeNet, "Pendapatan bersih pengelola"]),
        "",
        csvRow([`[BAGIAN 8] REKAP PERFORMA KEUANGAN RUANGAN (${scopedPanelData.scopeTitle})`]),
        csvRow(["No", "Ruangan", "Total Sesi", "Total Jam", "Omzet Kotor (Rp)", "Hak Bersih Mitra 90% (Rp)"]),
        ...scopedPanelData.scopedAdminRoomBreakdown.map((rm, idx) =>
          csvRow([
            idx + 1,
            rm.roomName,
            rm.sessions,
            Math.round(rm.hours * 100) / 100,
            rm.grossRevenue,
            rm.vendorNet,
          ]),
        ),
        "",
        csvRow([`[BAGIAN 9] KATALOG RUANGAN & MENU / FASILITAS (${scopedPanelData.scopeTitle})`]),
        csvRow(["Jenis", "Nama Item", "Kategori / Tipe", "Kapasitas / Porsi", "Jam Operasional", "Harga / Tarif (Rp)", "Status"]),
        ...scopedPanelData.scopedAdminRooms.map((rm) =>
          csvRow([
            "Ruangan",
            rm.name,
            rm.type,
            rm.capacity,
            `${rm.openTime} - ${rm.closeTime}`,
            rm.pricePerHour,
            rm.isActive === false ? "Nonaktif" : "Aktif",
          ]),
        ),
        ...scopedPanelData.catalogMenus.map((fc) =>
          csvRow([
            "Menu / Add-on",
            fc.name,
            fc.category,
            fc.servings ?? 0,
            "-",
            fc.price,
            "Tersedia",
          ]),
        ),
        "",
        csvRow([`[BAGIAN 10] REKAP & RIWAYAT PEMINJAMAN (${scopedPanelData.scopeTitle} · ${periodRangeLabel})`]),
        csvRow([
          "No",
          "No. Invoice",
          "Tanggal",
          "Waktu Sewa",
          "Ruangan",
          "Kegiatan",
          "Penyewa",
          "Email Penyewa",
          "Fasilitas Tambahan",
          "Durasi (Jam)",
          "Omzet Kotor (Rp)",
          "Komisi 10% (Rp)",
          "Hak Bersih 90% (Rp)",
          "Status Pembayaran",
          "Status Jadwal",
          "Alasan Batal",
        ]),
        ...(scopedPanelData.scopedAdminBookings.length > 0
          ? scopedPanelData.scopedAdminBookings.map((b, idx) =>
              csvRow([
                idx + 1,
                b.invoiceNumber || "INV-CAMPUS",
                b.date,
                `${b.startTime} - ${b.endTime}`,
                b.roomName,
                b.title,
                b.customerName,
                b.customerEmail,
                b.facilityNames.length > 0 ? b.facilityNames.join(" | ") : "Tanpa Add-on",
                b.durationHours,
                b.totalPrice,
                b.platformFee,
                b.vendorNet,
                b.paymentStatus,
                b.status,
                b.cancelReason || "-",
              ]),
            )
          : [csvRow(["-", "-", "-", "-", "-", "Tidak ada peminjaman untuk filter dan periode ini.", "-", "-", "-", 0, 0, 0, 0, "-", "-", "-"])]),
        "",
      );
    }

    if (superAdminExtras) {
      const saGrossCsv = scopedPanelData.activeMitraMeta
        ? summary.gross
        : superAdminExtras.totalGrossTurnover;
      const saCommCsv = scopedPanelData.activeMitraMeta
        ? summary.fee
        : superAdminExtras.totalPlatformCommission;
      const saSubCsv = scopedPanelData.activeMitraMeta
        ? scopedPanelData.activeMitraMeta.subscriptionFee
        : superAdminExtras.totalMonthlySubscription;
      const saHoursCsv = scopedPanelData.activeMitraMeta
        ? Math.round(filteredRows.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100) / 100
        : superAdminExtras.totalProductiveHours;

      lines.push(
        csvRow([`[BAGIAN 7] STATISTIK & REKAP EKOSISTEM (${scopedPanelData.scopeTitle})`]),
        csvRow(["Indikator", "Nilai", "Keterangan"]),
        ...(!scopedPanelData.activeMitraMeta
          ? superAdminExtras.stats.map((st) => csvRow([st.label, st.value, st.hint]))
          : []),
        csvRow([
          "Total Pemasukan Platform (Rp)",
          saCommCsv + saSubCsv,
          "Komisi 10% + Langganan SaaS",
        ]),
        csvRow(["Komisi Transaksi 10% (Rp)", saCommCsv, `Filter: ${scopedPanelData.filterValueText}`]),
        csvRow(["Langganan SaaS Mitra (Rp)", saSubCsv, `Filter: ${scopedPanelData.filterValueText}`]),
        csvRow(["Total Omzet (Rp)", saGrossCsv, "90% disalurkan ke mitra"]),
        csvRow(["Total Jam Produktif", saHoursCsv, "Jam sewa ruang, diskusi, studio"]),
        csvRow([
          scopedPanelData.activeMitraMeta ? "Mitra Terpilih" : "#1 Top Workspace",
          scopedPanelData.activeMitraMeta
            ? scopedPanelData.activeMitraMeta.name
            : superAdminExtras.mostPopularWorkspace,
          "Cakupan laporan",
        ]),
        csvRow([
          "Ruangan Terfavorit",
          scopedPanelData.activeMitraMeta
            ? mostUsed?.roomName ?? "-"
            : superAdminExtras.mostPopularRoom,
          "Okupansi tertinggi",
        ]),
        "",
        csvRow([`[BAGIAN 8] DATA GRAFIK & ANALITIK WILAYAH (${scopedPanelData.scopeTitle})`]),
        csvRow([
          "No",
          "Kota / Wilayah",
          "Jumlah Mitra",
          "Jumlah Ruang",
          "Total Sesi",
          "Jam Produktif",
          "Pangsa Sesi (%)",
          "Omzet Kotor (Rp)",
          "Komisi Platform 10% (Rp)",
          "Workspace Unggulan",
        ]),
        ...scopedPanelData.scopedRegionsBreakdown.map((rg, idx) =>
          csvRow([
            idx + 1,
            rg.city,
            rg.partnerCount,
            rg.roomCount,
            rg.bookingCount,
            rg.productiveHours,
            rg.bookingSharePercent,
            rg.grossRevenue,
            rg.platformCommission,
            rg.topWorkspaceName,
          ]),
        ),
        "",
        csvRow([`[BAGIAN 9] REKAPITULASI FINANSIAL MITRA (${scopedPanelData.scopeTitle})`]),
        csvRow([
          "No",
          "Nama Workspace",
          "ShortName",
          "Kota",
          "Jumlah Sewa",
          "Omzet Kotor (Rp)",
          "Komisi Platform 10% (Rp)",
          "Hak Mitra 90% (Rp)",
          "Langganan SaaS (Rp)",
          "Status SaaS",
        ]),
        ...scopedPanelData.scopedWorkspacesBreakdown.map((ws, idx) =>
          csvRow([
            idx + 1,
            ws.name,
            ws.shortName,
            ws.city,
            ws.bookingCount,
            ws.totalGrossRevenue,
            ws.platformCommission,
            ws.vendorNetRevenue,
            ws.subscriptionFee,
            ws.subscriptionStatus,
          ]),
        ),
        "",
        csvRow([`[BAGIAN 9B] KATALOG MENU & PAKET TERSEDIA (${scopedPanelData.scopeTitle})`]),
        csvRow(["No", "Nama Menu / Paket", "Kategori", "Porsi", "Harga (Rp)"]),
        ...(scopedPanelData.catalogMenus.length > 0
          ? scopedPanelData.catalogMenus.map((cm, idx) =>
              csvRow([idx + 1, cm.name, cm.category, cm.servings ?? 0, cm.price]),
            )
          : [csvRow(["-", "Belum ada katalog menu.", "-", 0, 0])]),
        "",
        csvRow([`[BAGIAN 10] DAFTAR MITRA, KONTRAK & STATUS LANGGANAN (${scopedPanelData.scopeTitle})`]),
        csvRow([
          "No",
          "Nama Mitra",
          "ShortName",
          "Kota",
          "Status Persetujuan",
          "Paket Langganan",
          "Tarif SaaS (Rp)",
          "Status Langganan",
          "Sisa Hari",
          "Lewat Masa Aktif (Hari)",
          "Jumlah Ruang",
          "Admin Pengelola",
          "Email Admin",
        ]),
        ...scopedPanelData.scopedPartners.map((pt, idx) =>
          csvRow([
            idx + 1,
            pt.name,
            pt.shortName,
            pt.city,
            pt.approvalStatus,
            pt.subscriptionPlan,
            pt.subscriptionFee,
            pt.subscriptionStatus,
            pt.daysRemaining ?? 0,
            pt.daysExpired,
            pt.roomsCount,
            pt.adminName ?? "-",
            pt.adminEmail ?? "-",
          ]),
        ),
        "",
        csvRow([`[BAGIAN 11] DAFTAR AKUN PENGELOLA & PENGGUNA (${scopedPanelData.scopeTitle})`]),
        csvRow(["No", "Nama", "Email", "Peran", "Mitra / Organisasi", "Status"]),
        ...scopedPanelData.scopedAccounts.map((ac, idx) =>
          csvRow([
            idx + 1,
            ac.name,
            ac.email,
            ac.role,
            ac.organizationName ?? "-",
            ac.isActive ? "Aktif" : "Nonaktif",
          ]),
        ),
        "",
        csvRow([`[BAGIAN 12] JEJAK AUDIT AKTIVITAS (${scopedPanelData.scopeTitle})`]),
        csvRow(["No", "Waktu", "Aksi", "Entitas", "Pelaku", "Peran Pelaku", "Ringkasan"]),
        ...(scopedPanelData.scopedAuditLogs.length > 0
          ? scopedPanelData.scopedAuditLogs.map((lg, idx) =>
              csvRow([
                idx + 1,
                lg.createdAt,
                lg.action,
                lg.entity,
                lg.actorName,
                lg.actorRole ?? "-",
                lg.summary ?? "-",
              ]),
            )
          : [csvRow(["-", "-", "-", "-", "-", "-", "Tidak ada catatan audit khusus untuk filter ini."])]),
        "",
      );
    }

    const safeSlug =
      displayEntityName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "veteranspace";
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Laporan-Lengkap-${safeSlug}-${normalizedRange.start}_sd_${normalizedRange.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(
      `Laporan CSV terstruktur (${periodRangeLabel}) berhasil diunduh.`,
    );
  }

  const labelStep = buckets.length > 16 ? Math.ceil(buckets.length / 10) : 1;
  const activeRevIdx = hoveredRevIdx ?? selectedRevIdx;
  const activeRevBucket =
    activeRevIdx !== null && buckets[activeRevIdx] ? buckets[activeRevIdx] : null;
  const activeRoomNode = hoveredRoomNode ?? selectedRoomNode;
  const activeRoomSeries = activeRoomNode
    ? roomSeriesLines.find((l) => l.seriesKey === activeRoomNode.seriesKey) ?? null
    : null;
  const primarySeriesName =
    mode === "admin" ? "Hak Bersih Mitra (90%)" : "Komisi Platform (10%)";

  return (
    <section className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-6">
      {/* Header & Kontrol Deret Tanggal + Filter Dropdown Ruangan / Mitra */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,660px)] xl:items-end gap-5 pb-4 border-b border-line">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Analitik Pendapatan &amp; Penggunaan Ruangan
          </h2>
          <p className="text-sm sm:text-base font-bold text-muted mt-1">{displayEntityName}</p>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="min-w-0">
              <label
                htmlFor={`rep-scope-${mode}`}
                className="block text-[11px] font-semibold text-muted mb-1"
              >
                {mode === "admin" ? "Filter Ruangan" : "Filter Mitra"}
              </label>
              <select
                id={`rep-scope-${mode}`}
                value={activeScopeOption ? activeScopeOption.id : "ALL"}
                onChange={(e) => {
                  setSelectedScopeId(e.target.value);
                  setSelectedRevIdx(null);
                  setSelectedRoomNode(null);
                }}
                className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-medium text-foreground cursor-pointer"
              >
                <option value="ALL">
                  {mode === "admin" ? "Tampilkan Semua Ruangan" : "Tampilkan Semua Mitra"}
                </option>
                {scopeOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor={`rep-start-${mode}`}
                className="block text-[11px] font-semibold text-muted mb-1"
              >
                Dari Tanggal
              </label>
              <input
                id={`rep-start-${mode}`}
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor={`rep-end-${mode}`}
                className="block text-[11px] font-semibold text-muted mb-1"
              >
                Sampai Tanggal
              </label>
              <input
                id={`rep-end-${mode}`}
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted mr-1">
              Cepat:
            </span>
            {(
              [
                { label: "7 Hari", val: 7 as const },
                { label: "14 Hari", val: 14 as const },
                { label: "30 Hari", val: 30 as const },
                { label: "Semua Periode", val: "all" as const },
              ]
            ).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyQuickRange(preset.val)}
                className="px-2.5 py-1 rounded-full border border-line bg-background hover:bg-surface-muted hover:border-accent/40 text-[11px] font-semibold text-foreground transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ringkasan Platform Dinamis untuk Panel Admin Mitra (bereaksi terhadap dropdown & periode tanggal) */}
      {mode === "admin" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
              Ringkasan Platform - {scopedPanelData.scopeTitle}
            </span>
            <span className="text-[11px] font-mono text-muted">{periodRangeLabel}</span>
          </div>
          <div
            aria-label="Ringkasan Platform Mitra"
            className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
          >
            {[
              {
                label: "Jadwal Aktif",
                value: scopedPanelData.scheduledCount,
                hint: `Sesi terjadwal · ${scopedPanelData.scopeTitle}`,
              },
              {
                label: "Total Transaksi",
                value: scopedPanelData.totalTxInScope,
                hint: `${scopedPanelData.completedCount} selesai${
                  scopedPanelData.cancelledCount > 0
                    ? ` · ${scopedPanelData.cancelledCount} dibatalkan`
                    : ""
                }`,
              },
              {
                label: "Jam Produktif",
                value: `${scopedPanelData.productiveHoursInScope.toLocaleString("id-ID")} Jam`,
                hint: `${scopedPanelData.activeRoomsCountInScope} ruang · ${scopedPanelData.scopeTitle}`,
              },
              {
                label: "Pesanan Menu & Ulasan",
                value: scopedPanelData.totalMenuQty,
                hint: `${scopedPanelData.orderedMenus.length} menu dipesan · ${scopedPanelData.periodReviews.length} ulasan`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="group relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="absolute inset-x-0 top-0 h-1 bg-accent-lime" />
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                  {item.label}
                </p>
                <p className="mt-3 text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-muted">{item.hint}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ringkasan KPI Periode Terpilih */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            Omzet Kotor ({daySpan} hari)
          </span>
          <span className="text-lg font-bold font-mono text-foreground mt-1 block">
            Rp {summary.gross.toLocaleString("id-ID")}
          </span>
        </div>

        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            {primarySeriesName}
          </span>
          <span className="text-lg font-bold font-mono mt-1 block text-accent">
            Rp {(mode === "admin" ? summary.net : summary.fee).toLocaleString("id-ID")}
          </span>
        </div>

        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            Sesi Terkonfirmasi
          </span>
          <span className="text-lg font-bold font-mono text-status-done mt-1 block">
            {summary.count} transaksi
          </span>
        </div>

        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            Puncak Harian/Periode
          </span>
          <span className="text-sm font-bold font-mono text-foreground mt-1 block truncate">
            {summary.peakBucket && summary.peakBucket.gross > 0
              ? `${summary.peakBucket.fullRangeLabel} · Rp ${summary.peakBucket.gross.toLocaleString("id-ID")}`
              : "Belum ada puncak"}
          </span>
        </div>
      </div>

      {/* 1. GRAFIK GARIS PENDAPATAN */}
      <div className="rounded-panel border border-line bg-background/60 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Grafik Garis Pendapatan ({periodRangeLabel})
            </h3>
            <p className="text-[11px] text-muted">
              Rata-rata per titik:{" "}
              <span className="font-mono font-semibold text-foreground">
                Rp {summary.avgPerBucket.toLocaleString("id-ID")}
              </span>{" "}
              · Klik titik lingkaran pada grafik untuk melihat detail ruangan &amp; transaksi.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <span className="w-4 h-0.5 rounded-full inline-block bg-[#FFBA00]" />
              Omzet Kotor
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <span className="w-4 h-0.5 rounded-full inline-block bg-[#10B981]" />
              {primarySeriesName}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <svg
            ref={revenueSvgRef}
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full min-w-[660px] h-[290px] sm:h-[325px]"
            role="img"
            aria-label={`Grafik garis pendapatan periode ${periodRangeLabel}`}
          >
            {/* Label Sumbu Y vertikal */}
            <text
              x={16}
              y={padTop + plotH / 2}
              transform={`rotate(-90 16 ${padTop + plotH / 2})`}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              letterSpacing="2"
              fill="#6B7280"
            >
              PENDAPATAN
            </text>

            {/* Garis Sumbu Y & Sumbu X klasik + tanda tick */}
            <line
              x1={padLeft}
              y1={padTop}
              x2={padLeft}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth="1.6"
            />
            <line
              x1={padLeft}
              y1={padTop + plotH}
              x2={chartWidth - padRight}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth="1.6"
            />

            {/* Grid horizontal & Tick Sumbu Y */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + plotH - t * plotH;
              return (
                <g key={t}>
                  {t > 0 && (
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#6B7280"
                      strokeOpacity={0.14}
                      strokeDasharray="3 4"
                    />
                  )}
                  <line
                    x1={padLeft - 4}
                    y1={y}
                    x2={padLeft + 4}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.6}
                    strokeWidth="1.4"
                  />
                  <text
                    x={padLeft - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#6B7280"
                    fontFamily="ui-monospace, monospace"
                  >
                    {t === 0 ? "0" : formatCompactRp(Math.round(maxRevY * t))}
                  </text>
                </g>
              );
            })}

            {/* Garis Lurus Omzet & Hak Bersih/Komisi */}
            {revPointsGross.length > 0 && (
              <path
                d={buildStraightLinePath(revPointsGross)}
                fill="none"
                stroke="#FFBA00"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            )}
            {revPointsPrimary.length > 0 && (
              <path
                d={buildStraightLinePath(revPointsPrimary)}
                fill="none"
                stroke="#10B981"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            )}

            {/* Node Lingkaran Berongga (Bulat-Bulat) & Tick Sumbu X */}
            {buckets.map((b, i) => {
              const pG = revPointsGross[i];
              const pP = revPointsPrimary[i];
              const showLabel = i % labelStep === 0 || i === buckets.length - 1;
              const isActive = activeRevIdx === i;
              const topRoom = b.roomDetails[0] ?? null;

              return (
                <g
                  key={b.key}
                  onMouseEnter={() => setHoveredRevIdx(i)}
                  onMouseLeave={() => setHoveredRevIdx(null)}
                  onClick={() => setSelectedRevIdx((prev) => (prev === i ? null : i))}
                  className="cursor-pointer"
                >
                  {/* Tick Sumbu X */}
                  <line
                    x1={pG.x}
                    y1={padTop + plotH - 3.5}
                    x2={pG.x}
                    y2={padTop + plotH + 4}
                    stroke="currentColor"
                    strokeOpacity={0.55}
                    strokeWidth="1.2"
                  />

                  {isActive && (
                    <line
                      x1={pG.x}
                      y1={padTop}
                      x2={pG.x}
                      y2={padTop + plotH}
                      stroke="#FFBA00"
                      strokeOpacity={0.5}
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Hit area transparan agar mudah ditekan */}
                  <circle cx={pG.x} cy={pG.y} r={12} fill="transparent" />
                  <circle cx={pP.x} cy={pP.y} r={10} fill="transparent" />

                  {/* Bulat-bulat berongga klasik */}
                  <circle
                    cx={pP.x}
                    cy={pP.y}
                    r={isActive ? 5.5 : 4}
                    fill="var(--surface, #FFFFFF)"
                    className="fill-surface"
                    stroke="#10B981"
                    strokeWidth={isActive ? 2.6 : 1.8}
                  />
                  <circle
                    cx={pG.x}
                    cy={pG.y}
                    r={isActive ? 6.5 : 4.8}
                    fill="var(--surface, #FFFFFF)"
                    className="fill-surface"
                    stroke="#FFBA00"
                    strokeWidth={isActive ? 3 : 2}
                  />
                  {isActive && <circle cx={pG.x} cy={pG.y} r={2.5} fill="#FFBA00" />}

                  {(b.gross > 0 || isActive) && (
                    <text
                      x={pG.x}
                      y={Math.max(16, pG.y - 11)}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#B45309"
                      fontFamily="ui-monospace, monospace"
                    >
                      {formatCompactRp(b.gross)}
                    </text>
                  )}

                  {showLabel && (
                    <text
                      x={pG.x}
                      y={padTop + plotH + 17}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#6B7280"
                    >
                      {b.label}
                    </text>
                  )}

                  {isActive && topRoom && (
                    <g pointerEvents="none">
                      {(() => {
                        const boxW = 200;
                        const boxH = 44;
                        const bx = Math.min(
                          chartWidth - padRight - boxW,
                          Math.max(padLeft + 4, pG.x - boxW / 2),
                        );
                        const by = Math.max(8, pG.y - boxH - 22);
                        return (
                          <g>
                            <rect
                              x={bx}
                              y={by}
                              width={boxW}
                              height={boxH}
                              rx={8}
                              fill="#111827"
                              fillOpacity={0.94}
                              stroke="#FFBA00"
                              strokeWidth="1"
                            />
                            <text
                              x={bx + 10}
                              y={by + 16}
                              fontSize="10"
                              fontWeight="700"
                              fill="#FFFFFF"
                            >
                              {topRoom.roomName.length > 26
                                ? `${topRoom.roomName.slice(0, 25)}…`
                                : topRoom.roomName}
                              {b.roomDetails.length > 1 ? ` (+${b.roomDetails.length - 1})` : ""}
                            </text>
                            <text
                              x={bx + 10}
                              y={by + 31}
                              fontSize="9.5"
                              fill="#FFBA00"
                              fontFamily="ui-monospace, monospace"
                            >
                              {b.fullRangeLabel} · {b.sessions} sesi
                            </text>
                          </g>
                        );
                      })()}
                    </g>
                  )}
                </g>
              );
            })}

            {/* Label Sumbu X "───► Waktu" */}
            <g transform={`translate(${padLeft + plotW / 2 - 42}, ${chartHeight - 10})`}>
              <line
                x1={0}
                y1={-4}
                x2={34}
                y2={-4}
                stroke="#6B7280"
                strokeWidth="1.2"
              />
              <polyline
                points="29,-7 35,-4 29,-1"
                fill="none"
                stroke="#6B7280"
                strokeWidth="1.2"
              />
              <text x={42} y={0} fontSize="10.5" fontWeight="600" fill="#6B7280">
                Waktu
              </text>
            </g>
          </svg>
        </div>

        {/* Kartu Detail Ruangan saat Titik Lingkaran Pendapatan Diklik/Disorot */}
        {activeRevBucket && (
          <div className="rounded-xl border border-[#FFBA00]/40 bg-surface p-3.5 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FFBA00]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] dark:text-[#FFBA00] font-mono">
                  {activeRevBucket.fullRangeLabel}
                </span>
                <span className="font-semibold text-foreground">
                  Omzet Rp {activeRevBucket.gross.toLocaleString("id-ID")} · {primarySeriesName} Rp{" "}
                  {activeRevBucket.primaryMetric.toLocaleString("id-ID")}
                </span>
                <span className="text-muted">({activeRevBucket.sessions} sesi)</span>
              </div>
              {selectedRevIdx !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedRevIdx(null)}
                  className="text-[11px] font-semibold text-muted hover:text-foreground cursor-pointer"
                >
                  Tutup Detail
                </button>
              )}
            </div>
            {activeRevBucket.roomDetails.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {activeRevBucket.roomDetails.map((rd) => (
                  <div
                    key={`${rd.workspaceName}-${rd.roomName}`}
                    className="rounded-lg border border-line bg-surface-muted/60 px-2.5 py-1.5"
                  >
                    <p className="font-bold text-foreground">
                      {rd.roomName}{" "}
                      <span className="font-normal text-muted">({rd.workspaceName})</span>
                    </p>
                    <p className="text-[11px] text-muted font-mono">
                      {rd.sessions} sesi · {rd.hours} jam · Rp {rd.gross.toLocaleString("id-ID")}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-muted">
                Tidak ada transaksi ruangan pada titik tanggal ini.
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. GRAFIK GARIS PENGGUNAAN RUANGAN & PREDIKSI */}
      <div className="rounded-panel border border-line bg-background/60 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Grafik Garis Penggunaan Ruangan &amp; Prediksi Kebutuhan
            </h3>
            <p className="text-[11px] text-muted mt-0.5">
              Klik pada titik bulat (lingkaran) garis untuk melihat nama ruangan, tanggal, dan detail pemakaiannya.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRoomMetric("sessions")}
              className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                roomMetric === "sessions"
                  ? "bg-[#FFBA00] text-[#1C1C1C]"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sesi Booking
            </button>
            <button
              type="button"
              onClick={() => setRoomMetric("hours")}
              className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                roomMetric === "hours"
                  ? "bg-[#FFBA00] text-[#1C1C1C]"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Total Jam
            </button>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <svg
            ref={roomSvgRef}
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full min-w-[660px] h-[290px] sm:h-[325px]"
            role="img"
            aria-label={`Grafik garis penggunaan ruangan periode ${periodRangeLabel}`}
          >
            {/* Label Sumbu Y vertikal */}
            <text
              x={16}
              y={padTop + plotH / 2}
              transform={`rotate(-90 16 ${padTop + plotH / 2})`}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              letterSpacing="2"
              fill="#6B7280"
            >
              {roomMetric === "hours" ? "TOTAL JAM" : "FREKUENSI SESI"}
            </text>

            {/* Garis Sumbu Y & X Klasik */}
            <line
              x1={padLeft}
              y1={padTop}
              x2={padLeft}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth="1.6"
            />
            <line
              x1={padLeft}
              y1={padTop + plotH}
              x2={chartWidth - 20}
              y2={padTop + plotH}
              stroke="currentColor"
              strokeOpacity={0.55}
              strokeWidth="1.6"
            />

            {/* Grid Y & Tick */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + plotH - t * plotH;
              const val = Math.round(maxRoomY * t * 10) / 10;
              return (
                <g key={t}>
                  {t > 0 && (
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - 20}
                      y2={y}
                      stroke="#6B7280"
                      strokeOpacity={0.14}
                      strokeDasharray="3 4"
                    />
                  )}
                  <line
                    x1={padLeft - 4}
                    y1={y}
                    x2={padLeft + 4}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.6}
                    strokeWidth="1.4"
                  />
                  <text
                    x={padLeft - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#6B7280"
                    fontFamily="ui-monospace, monospace"
                  >
                    {val} {roomMetric === "hours" ? "j" : "x"}
                  </text>
                </g>
              );
            })}

            {/* Zona Prediksi di sisi kanan */}
            <rect
              x={padLeft + roomPlotW + 8}
              y={padTop}
              width={roomProjPadRight - 28}
              height={plotH}
              rx={8}
              fill="#FFBA00"
              fillOpacity={0.07}
            />
            <text
              x={padLeft + roomPlotW + (roomProjPadRight - 12) / 2}
              y={padTop + plotH + 17}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#B45309"
            >
              Prediksi
            </text>

            {/* Garis Lurus Multi-Line per Ruangan + Lingkaran Berongga Interaktif */}
            {roomSeriesLines.map((line) => {
              const pts: SvgPoint[] = line.values.map((v, i) => ({
                x: getRoomPointX(i),
                y: padTop + plotH - (v / maxRoomY) * plotH,
              }));
              const lastPt = pts[pts.length - 1];
              const projPerBucket =
                roomMetric === "sessions"
                  ? Math.min(
                      maxRoomY,
                      line.predictedNext / Math.max(1, Math.min(4, Math.ceil(buckets.length / 4))),
                    )
                  : line.values[line.values.length - 1] ?? 0;
              const projPt: SvgPoint = {
                x: padLeft + roomPlotW + (roomProjPadRight - 18) / 2,
                y: padTop + plotH - (projPerBucket / maxRoomY) * plotH,
              };
              const isSeriesSelected = activeRoomNode?.seriesKey === line.seriesKey;
              const isPredActive =
                isSeriesSelected && activeRoomNode?.bucketIdx === "pred";

              return (
                <g key={line.seriesKey}>
                  <path
                    d={buildStraightLinePath(pts)}
                    fill="none"
                    stroke={line.color}
                    strokeOpacity={activeRoomNode && !isSeriesSelected ? 0.35 : 1}
                    strokeWidth={isSeriesSelected ? "3" : "2.2"}
                    strokeLinejoin="round"
                  />
                  {lastPt && (
                    <line
                      x1={lastPt.x}
                      y1={lastPt.y}
                      x2={projPt.x}
                      y2={projPt.y}
                      stroke={line.color}
                      strokeOpacity={activeRoomNode && !isSeriesSelected ? 0.35 : 0.9}
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                  )}

                  {/* Lingkaran Prediksi */}
                  <g
                    onMouseEnter={() =>
                      setHoveredRoomNode({ seriesKey: line.seriesKey, bucketIdx: "pred" })
                    }
                    onMouseLeave={() => setHoveredRoomNode(null)}
                    onClick={() =>
                      setSelectedRoomNode((prev) =>
                        prev?.seriesKey === line.seriesKey && prev.bucketIdx === "pred"
                          ? null
                          : { seriesKey: line.seriesKey, bucketIdx: "pred" },
                      )
                    }
                    className="cursor-pointer"
                  >
                    <circle cx={projPt.x} cy={projPt.y} r={11} fill="transparent" />
                    <circle
                      cx={projPt.x}
                      cy={projPt.y}
                      r={isPredActive ? 6.5 : 4.5}
                      fill="var(--surface, #FFFFFF)"
                      className="fill-surface"
                      stroke={line.color}
                      strokeWidth={isPredActive ? 3 : 2}
                    />
                    {isPredActive && <circle cx={projPt.x} cy={projPt.y} r={2.5} fill={line.color} />}
                  </g>

                  {/* Lingkaran Data Historis */}
                  {pts.map((pt, i) => {
                    const isPointActive =
                      isSeriesSelected && activeRoomNode?.bucketIdx === i;
                    return (
                      <g
                        key={i}
                        onMouseEnter={() =>
                          setHoveredRoomNode({ seriesKey: line.seriesKey, bucketIdx: i })
                        }
                        onMouseLeave={() => setHoveredRoomNode(null)}
                        onClick={() =>
                          setSelectedRoomNode((prev) =>
                            prev?.seriesKey === line.seriesKey && prev.bucketIdx === i
                              ? null
                              : { seriesKey: line.seriesKey, bucketIdx: i },
                          )
                        }
                        className="cursor-pointer"
                      >
                        <circle cx={pt.x} cy={pt.y} r={11} fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isPointActive ? 6.5 : line.values[i] > 0 ? 4.8 : 3.4}
                          fill="var(--surface, #FFFFFF)"
                          className="fill-surface"
                          stroke={line.color}
                          strokeOpacity={activeRoomNode && !isSeriesSelected ? 0.45 : 1}
                          strokeWidth={isPointActive ? 3 : 2}
                        />
                        {isPointActive && (
                          <circle cx={pt.x} cy={pt.y} r={2.5} fill={line.color} />
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Label Tanggal & Tick Sumbu X */}
            {buckets.map((b, i) => {
              const x = getRoomPointX(i);
              const showLabel = i % labelStep === 0 || i === buckets.length - 1;
              return (
                <g key={b.key}>
                  <line
                    x1={x}
                    y1={padTop + plotH - 3.5}
                    x2={x}
                    y2={padTop + plotH + 4}
                    stroke="currentColor"
                    strokeOpacity={0.55}
                    strokeWidth="1.2"
                  />
                  {showLabel && (
                    <text
                      x={x}
                      y={padTop + plotH + 17}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#6B7280"
                    >
                      {b.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Floating Tooltip SVG langsung di titik bulat yang aktif */}
            {activeRoomNode &&
              activeRoomSeries &&
              (() => {
                const isPred = activeRoomNode.bucketIdx === "pred";
                const idx =
                  typeof activeRoomNode.bucketIdx === "number" ? activeRoomNode.bucketIdx : -1;
                const val = isPred
                  ? activeRoomSeries.predictedNext
                  : activeRoomSeries.values[idx] ?? 0;
                const x = isPred
                  ? padLeft + roomPlotW + (roomProjPadRight - 18) / 2
                  : getRoomPointX(idx);
                const yRaw = isPred
                  ? Math.min(
                      maxRoomY,
                      activeRoomSeries.predictedNext /
                        Math.max(1, Math.min(4, Math.ceil(buckets.length / 4))),
                    )
                  : val;
                const y = padTop + plotH - (yRaw / maxRoomY) * plotH;
                const boxW = 225;
                const boxH = 44;
                const bx = Math.min(
                  chartWidth - 20 - boxW,
                  Math.max(padLeft + 4, x - boxW / 2),
                );
                const by = Math.max(8, y - boxH - 14);
                const bucketLabel = isPred
                  ? "Proyeksi Berikutnya"
                  : buckets[idx]?.fullRangeLabel ?? "-";
                return (
                  <g pointerEvents="none">
                    <rect
                      x={bx}
                      y={by}
                      width={boxW}
                      height={boxH}
                      rx={8}
                      fill="#111827"
                      fillOpacity={0.95}
                      stroke={activeRoomSeries.color}
                      strokeWidth="1.4"
                    />
                    <text x={bx + 10} y={by + 16} fontSize="10.5" fontWeight="700" fill="#FFFFFF">
                      {activeRoomSeries.roomName.length > 26
                        ? `${activeRoomSeries.roomName.slice(0, 25)}…`
                        : activeRoomSeries.roomName}
                    </text>
                    <text
                      x={bx + 10}
                      y={by + 31}
                      fontSize="9.5"
                      fill={activeRoomSeries.color}
                      fontFamily="ui-monospace, monospace"
                    >
                      {bucketLabel} ·{" "}
                      {isPred
                        ? `~${activeRoomSeries.predictedNext} sesi`
                        : `${val} ${roomMetric === "hours" ? "jam" : "sesi"}`}
                    </text>
                  </g>
                );
              })()}

            {/* Label Sumbu X "───► Waktu" */}
            <g transform={`translate(${padLeft + roomPlotW / 2 - 42}, ${chartHeight - 10})`}>
              <line
                x1={0}
                y1={-4}
                x2={34}
                y2={-4}
                stroke="#6B7280"
                strokeWidth="1.2"
              />
              <polyline
                points="29,-7 35,-4 29,-1"
                fill="none"
                stroke="#6B7280"
                strokeWidth="1.2"
              />
              <text x={42} y={0} fontSize="10.5" fontWeight="600" fill="#6B7280">
                Waktu
              </text>
            </g>
          </svg>
        </div>

        {/* Detail Informasi Ruangan ketika Bulat-Bulat Garis Diklik/Disorot */}
        {activeRoomNode &&
          activeRoomSeries &&
          (() => {
            const isPred = activeRoomNode.bucketIdx === "pred";
            const idx =
              typeof activeRoomNode.bucketIdx === "number" ? activeRoomNode.bucketIdx : -1;
            const detail = !isPred ? activeRoomSeries.bucketDetails[idx] : null;
            const dateText = isPred
              ? "Proyeksi Periode Berikutnya"
              : buckets[idx]?.fullRangeLabel ?? "-";
            return (
              <div
                className="rounded-xl border bg-surface p-4 text-xs space-y-2"
                style={{ borderColor: activeRoomSeries.color }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 border-2 border-white shadow-sm"
                      style={{ backgroundColor: activeRoomSeries.color }}
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-sm text-foreground">
                        {activeRoomSeries.roomName}
                      </span>
                      <span className="ml-2 text-muted">
                        ({activeRoomSeries.workspaceShortName})
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-mono font-semibold text-foreground">
                      {dateText}
                    </span>
                    {selectedRoomNode && (
                      <button
                        type="button"
                        onClick={() => setSelectedRoomNode(null)}
                        className="text-[11px] font-semibold text-muted hover:text-foreground cursor-pointer"
                      >
                        Tutup Detail
                      </button>
                    )}
                  </div>
                </div>

                {isPred ? (
                  <p className="text-muted">
                    Berdasarkan tren historis (
                    <strong className="text-foreground">
                      {activeRoomSeries.trendDirection === "NAIK"
                        ? "Naik"
                        : activeRoomSeries.trendDirection === "TURUN"
                          ? "Turun"
                          : "Stabil"}
                    </strong>
                    ), ruangan ini diproyeksikan mendapat sekitar{" "}
                    <strong className="text-foreground">
                      {activeRoomSeries.predictedNext} sesi
                    </strong>{" "}
                    pada periode berikutnya (total saat ini: {activeRoomSeries.totalValue}{" "}
                    {roomMetric === "hours" ? "jam" : "sesi"}).
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-muted">
                    <span>
                      Sesi di tanggal ini:{" "}
                      <strong className="text-foreground font-mono">
                        {detail?.sessions ?? 0} sesi
                      </strong>
                    </span>
                    <span>
                      Total durasi:{" "}
                      <strong className="text-foreground font-mono">
                        {detail?.hours ?? 0} jam
                      </strong>
                    </span>
                    <span>
                      Nominal:{" "}
                      <strong className="text-foreground font-mono">
                        Rp {(detail?.gross ?? 0).toLocaleString("id-ID")}
                      </strong>
                    </span>
                    {detail && detail.bookingTitles.length > 0 && (
                      <span>
                        Event:{" "}
                        <strong className="text-foreground">
                          {detail.bookingTitles.join(", ")}
                        </strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

        {/* Ringkasan Ruangan Paling Sering vs Paling Jarang Dipilih + Legend & Prediksi */}
        {(() => {
          const mostSeries =
            (roomReport?.mostUsedRoom
              ? roomSeriesLines.find(
                  (l) =>
                    l.roomName === roomReport.mostUsedRoom?.roomName &&
                    l.workspaceShortName === roomReport.mostUsedRoom?.workspaceShortName,
                )
              : null) ??
            [...roomSeriesLines].sort((a, b) => b.totalValue - a.totalValue)[0] ??
            null;
          const leastSeries =
            (roomReport?.leastUsedRoom
              ? roomSeriesLines.find(
                  (l) =>
                    l.roomName === roomReport.leastUsedRoom?.roomName &&
                    l.workspaceShortName === roomReport.leastUsedRoom?.workspaceShortName,
                )
              : null) ??
            [...roomSeriesLines].sort((a, b) => a.totalValue - b.totalValue)[0] ??
            null;

          const selectSeriesHighlight = (line: RoomSeriesLine) => {
            const maxVal = Math.max(...line.values);
            const bestIdx = maxVal > 0 ? line.values.indexOf(maxVal) : 0;
            setSelectedRoomNode((prev) =>
              prev?.seriesKey === line.seriesKey
                ? null
                : { seriesKey: line.seriesKey, bucketIdx: bestIdx },
            );
          };

          return (
            <div className="space-y-3">
              {mostSeries && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => selectSeriesHighlight(mostSeries)}
                    className="text-left rounded-control border border-emerald-500/35 bg-emerald-500/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:border-emerald-500/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Paling Sering Dipilih
                      </span>
                      <div className="font-bold text-sm text-foreground truncate pt-0.5">
                        {mostSeries.roomName}
                      </div>
                      <div className="text-[11px] text-muted truncate">
                        {mostSeries.workspaceShortName} ·{" "}
                        {mostSeries.reviewCount > 0
                          ? `★ ${mostSeries.avgRating.toFixed(1)} (${mostSeries.reviewCount} ulasan)`
                          : "Belum ada ulasan"}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                        {mostSeries.totalValue} {roomMetric === "hours" ? "jam" : "sesi"}
                      </div>
                      <div className="text-[10px] text-muted">
                        Proyeksi ~{mostSeries.predictedNext} sesi
                      </div>
                    </div>
                  </button>

                  {leastSeries && leastSeries.seriesKey !== mostSeries.seriesKey && (
                    <button
                      type="button"
                      onClick={() => selectSeriesHighlight(leastSeries)}
                      className="text-left rounded-control border border-amber-500/35 bg-amber-500/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:border-amber-500/60 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Paling Jarang Dipilih
                        </span>
                        <div className="font-bold text-sm text-foreground truncate pt-0.5">
                          {leastSeries.roomName}
                        </div>
                        <div className="text-[11px] text-muted truncate">
                          {leastSeries.workspaceShortName} ·{" "}
                          {leastSeries.reviewCount > 0
                            ? `★ ${leastSeries.avgRating.toFixed(1)} (${leastSeries.reviewCount} ulasan)`
                            : "Belum ada ulasan"}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <div className="text-sm font-bold text-amber-700 dark:text-amber-300">
                          {leastSeries.totalValue} {roomMetric === "hours" ? "jam" : "sesi"}
                        </div>
                        <div className="text-[10px] text-muted">
                          Proyeksi ~{leastSeries.predictedNext} sesi
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {roomSeriesLines.map((line) => {
                  const isMost = mostSeries?.seriesKey === line.seriesKey;
                  const isLeast =
                    leastSeries?.seriesKey === line.seriesKey &&
                    leastSeries?.seriesKey !== mostSeries?.seriesKey;
                  const badgeLabel = isMost
                    ? "Paling Sering Dipilih"
                    : isLeast
                      ? "Paling Jarang Dipilih"
                      : line.demandCategory === "PALING_SERING"
                        ? "Sering Dipilih"
                        : line.demandCategory === "JARANG_DIPILIH"
                          ? "Jarang Dipilih"
                          : "Cukup Diminati";
                  const badgeClass =
                    isMost || line.demandCategory === "PALING_SERING"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : isLeast || line.demandCategory === "JARANG_DIPILIH"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-surface-muted text-muted";

                  return (
                    <button
                      type="button"
                      key={`${line.workspaceShortName}-${line.roomName}-legend`}
                      onClick={() => selectSeriesHighlight(line)}
                      className={`text-left flex items-center justify-between gap-2 rounded-control border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        activeRoomNode?.seriesKey === line.seriesKey
                          ? "border-[#FFBA00] bg-[#FFBA00]/10"
                          : "border-line bg-surface hover:border-muted"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border-2 border-surface"
                          style={{
                            boxShadow: `0 0 0 2px ${line.color}`,
                            backgroundColor: line.color,
                          }}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-bold text-foreground truncate">{line.roomName}</div>
                          <div className="text-[10px] text-muted truncate">
                            {line.workspaceShortName} ·{" "}
                            {line.reviewCount > 0
                              ? `★ ${line.avgRating.toFixed(1)}`
                              : "Belum ada ulasan"}
                          </div>
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold ${badgeClass}`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <div className="font-bold text-foreground">
                          {line.totalValue} {roomMetric === "hours" ? "jam" : "sesi"}
                        </div>
                        <div className="text-[10px] text-accent">
                          {line.trendDirection === "NAIK"
                            ? "▲ Naik"
                            : line.trendDirection === "TURUN"
                              ? "▼ Turun"
                              : "● Stabil"}{" "}
                          · ~{line.predictedNext} sesi
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2B. RINGKASAN MENU PAKET/MAKANAN DIPESAN & SEMUA ULASAN PERIODE SESUAI FILTER DROPDOWN */}
      {(() => {
        const orderedMenus = roomReport?.orderedMenus ?? [];
        const periodReviews = roomReport?.featuredReviews ?? [];
        const totalMenuQty = orderedMenus.reduce((s, m) => s + m.totalQty, 0);
        const totalMenuSubtotal = orderedMenus.reduce((s, m) => s + m.totalSubtotal, 0);

        const activeMitraMeta =
          mode === "superadmin" && activeScopeOption
            ? superAdminExtras?.workspacesBreakdown.find(
                (ws) => (ws.id || ws.name) === activeScopeOption.id,
              ) ?? null
            : null;
        const activeRoomMeta =
          mode === "admin" && activeScopeOption
            ? adminExtras?.rooms.find((rm) => (rm.id || rm.name) === activeScopeOption.id) ?? null
            : null;

        const catalogFallbackMenus =
          mode === "admin"
            ? adminExtras?.facilities ?? []
            : activeMitraMeta?.catalogMenus
              ? activeMitraMeta.catalogMenus
              : (superAdminExtras?.workspacesBreakdown ?? []).flatMap((w) => w.catalogMenus ?? []);

        const scopeTitle = activeScopeOption
          ? activeScopeOption.label
          : mode === "admin"
            ? "Semua Ruangan"
            : "Semua Mitra Workspace";

        return (
          <div className="rounded-panel border border-line bg-background/60 p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground">
                  Detail Pesanan Paket Menu &amp; Ulasan - {scopeTitle}
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Menampilkan rangkuman sesi, menu paket &amp; makanan yang dipesan, serta seluruh
                  ulasan client selama {periodRangeLabel}.
                </p>
              </div>
              <span className="rounded-full bg-[#FFBA00]/15 px-3 py-1 text-[11px] font-bold text-[#B45309] dark:text-[#FFBA00] tabular-nums">
                {summary.count} Sesi · {totalMenuQty} Item Menu · {periodReviews.length} Ulasan
              </span>
            </div>

            {activeMitraMeta && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Kota &amp; ShortName
                  </span>
                  <span className="font-bold text-foreground">
                    {activeMitraMeta.city} (@{activeMitraMeta.shortName})
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Langganan SaaS
                  </span>
                  <span className="font-bold text-foreground">
                    Rp {activeMitraMeta.subscriptionFee.toLocaleString("id-ID")}/bln (
                    {activeMitraMeta.subscriptionStatus})
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Omzet Periode ({scopeTitle})
                  </span>
                  <span className="font-mono font-bold text-foreground">
                    Rp {summary.gross.toLocaleString("id-ID")}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Komisi 10% Periode
                  </span>
                  <span className="font-mono font-bold text-accent">
                    Rp {summary.fee.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            )}

            {activeRoomMeta && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Tipe &amp; Kapasitas
                  </span>
                  <span className="font-bold text-foreground">
                    {activeRoomMeta.type.replace("_", " ")} · {activeRoomMeta.capacity} orang
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Jam &amp; Tarif
                  </span>
                  <span className="font-bold text-foreground">
                    {activeRoomMeta.openTime} - {activeRoomMeta.closeTime} · Rp{" "}
                    {activeRoomMeta.pricePerHour.toLocaleString("id-ID")}/jam
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Dipesan Periode Ini
                  </span>
                  <span className="font-mono font-bold text-foreground">
                    {summary.count} sesi (
                    {Math.round(
                      filteredRows.reduce((s, r) => s + (r.durationHours ?? 1), 0) * 100,
                    ) / 100}{" "}
                    jam)
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">
                    Hak Bersih Mitra (90%)
                  </span>
                  <span className="font-mono font-bold text-status-done">
                    Rp {summary.net.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Panel Kiri: Menu Paket & Makanan Dipesan */}
              <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Menu Paket &amp; Makanan Dipesan
                  </h4>
                  <span className="text-[11px] font-mono font-bold text-accent">
                    {orderedMenus.length > 0
                      ? `Rp ${totalMenuSubtotal.toLocaleString("id-ID")}`
                      : "0 pesanan menu"}
                  </span>
                </div>

                {orderedMenus.length > 0 ? (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {orderedMenus.map((item) => (
                      <div
                        key={item.facilityId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-line bg-background px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-foreground truncate">{item.facilityName}</p>
                          <p className="text-[10px] text-muted">
                            {item.category} · {item.orderCount} pesanan · Rp{" "}
                            {item.unitPrice.toLocaleString("id-ID")}
                            {item.servings ? ` (${item.servings} porsi)` : ""}
                          </p>
                        </div>
                        <div className="text-right shrink-0 font-mono">
                          <span className="block font-bold text-foreground">{item.totalQty}x</span>
                          <span className="text-[10px] text-muted">
                            Rp {item.totalSubtotal.toLocaleString("id-ID")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="rounded-lg border border-dashed border-line bg-surface-muted/40 p-3 text-xs text-muted">
                      Belum ada pesanan menu paket atau makanan pada {scopeTitle} di periode{" "}
                      {periodRangeLabel}.
                    </p>
                    {catalogFallbackMenus.length > 0 && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted mb-1.5">
                          Daftar Menu / Paket Tersedia ({catalogFallbackMenus.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {catalogFallbackMenus.slice(0, 10).map((mc, i) => (
                            <span
                              key={`${mc.name}-${i}`}
                              className="rounded-full border border-line bg-background px-2.5 py-0.5 text-[10px] font-medium text-foreground"
                            >
                              {mc.name} · Rp {mc.price.toLocaleString("id-ID")}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Panel Kanan: Semua Ulasan Selama Periode yang Dipilih */}
              <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Semua Ulasan Periode Ini
                  </h4>
                  <span className="text-[11px] font-mono font-bold text-foreground">
                    {periodReviews.length} Ulasan
                  </span>
                </div>

                {periodReviews.length > 0 ? (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {periodReviews.map((rv) => (
                      <div
                        key={rv.id}
                        className="rounded-lg border border-line bg-background p-3 flex items-start gap-2.5 text-xs"
                      >
                        {rv.userImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={rv.userImageUrl}
                            alt={rv.userName}
                            className="h-8 w-8 rounded-full object-cover shrink-0 ring-1 ring-line"
                          />
                        ) : (
                          <span className="h-8 w-8 rounded-full bg-surface-muted flex items-center justify-center font-bold text-[11px] text-foreground shrink-0 ring-1 ring-line">
                            {(rv.userName.trim().charAt(0) || "K").toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-bold text-foreground">{rv.userName}</span>
                            <span className="text-[10px] font-mono text-muted">
                              {formatIsoToDdMmYyyy(rv.createdAt.slice(0, 10))} · ★ {rv.rating}.0
                            </span>
                          </div>
                          <p className="text-[10px] text-muted">
                            {rv.roomName} · {rv.workspaceShortName} · {rv.reasonTag}
                          </p>
                          <p className="text-xs text-foreground leading-relaxed">
                            &ldquo;{rv.comment}&rdquo;
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-line bg-surface-muted/40 p-3 text-xs text-muted">
                    Belum ada ulasan client yang ditulis untuk {scopeTitle} selama periode{" "}
                    {periodRangeLabel}.
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. KETERANGAN LAPORAN RUANGAN PALING SERING DIPAKAI CLIENT + ALASAN REVIEW */}
      <RoomSelectionAnalysisSection
        roomReport={roomReport}
        loading={roomLoading}
        error={roomError}
      />

      {/* Aksi Laporan PDF & CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-muted">
          {exportNotice ||
            `Laporan periode ${periodRangeLabel} siap dicetak ke PDF atau diekspor ke CSV terstruktur.`}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintPdfWithChart}
            className="px-4 py-2 rounded-control bg-[#FFBA00] hover:bg-[#FFD04D] text-[#1C1C1C] text-xs font-bold transition-colors cursor-pointer"
          >
            Cetak / Simpan PDF (Dengan Grafik)
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-3.5 py-2 rounded-control border border-line bg-background hover:bg-surface-muted text-muted hover:text-foreground text-xs font-semibold transition-colors cursor-pointer"
          >
            Unduh CSV
          </button>
        </div>
      </div>
    </section>
  );
}
