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
  roomId?: string;
  roomName: string;
  workspaceName: string;
  durationHours?: number;
  totalPrice: number;
  platformFee: number;
  vendorNet: number;
  status: string;
}

interface RevenueReportSectionProps {
  mode: "admin" | "superadmin";
  entityName: string;
  organizationId?: string;
  bookings: RevenueTransactionRow[];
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
}: RevenueReportSectionProps) {
  const revenueSvgRef = useRef<SVGSVGElement | null>(null);
  const roomSvgRef = useRef<SVGSVGElement | null>(null);

  const initialBounds = useMemo(() => computeDefaultDateBounds(bookings), [bookings]);

  const [startDate, setStartDate] = useState<string>(initialBounds.minDate);
  const [endDate, setEndDate] = useState<string>(initialBounds.maxDate);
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

  const validBookings = useMemo(
    () => bookings.filter((b) => b.status !== "DIBATALKAN"),
    [bookings],
  );

  // Ambil laporan ruangan, klien tersering, review, dan SQL mentah langsung dari API database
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
        if (organizationId) qs.set("organizationId", organizationId);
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
  }, [normalizedRange.start, normalizedRange.end, organizationId]);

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

  function buildPrintableHtmlDocument(forAutoPrint: boolean): string {
    const cleanSvg = (el: SVGSVGElement | null) =>
      (el?.outerHTML ?? "<p>Grafik tidak tersedia.</p>")
        .replace(/fill="var\(--surface,\s*#FFFFFF\)"/gi, 'fill="#FFFFFF"')
        .replace(/class="[^"]*"/g, "")
        .replace(/currentColor/g, "#334155");

    const printableRevSvg = cleanSvg(revenueSvgRef.current);
    const printableRoomSvg = cleanSvg(roomSvgRef.current);

    const rowsHtml = filteredRows
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(formatIsoToDdMmYyyy(r.date))}</td>
          <td>${escapeHtml(r.workspaceName)}</td>
          <td>${escapeHtml(r.roomName)}</td>
          <td>${escapeHtml(r.title)}</td>
          <td class="num">Rp ${r.totalPrice.toLocaleString("id-ID")}</td>
          <td class="num">Rp ${(mode === "admin" ? r.vendorNet : r.platformFee).toLocaleString("id-ID")}</td>
        </tr>`,
      )
      .join("");

    const roomRowsHtml = (roomReport?.rooms ?? [])
      .map(
        (r) => `
        <tr>
          <td>#${r.rank}</td>
          <td><strong>${escapeHtml(r.roomName)}</strong><br/><span style="color:#64748b;font-size:10px;">${escapeHtml(r.workspaceShortName)} · Rp ${r.pricePerHour.toLocaleString("id-ID")}/jam</span></td>
          <td class="num">${r.totalSessions} sesi (${r.totalHours} j)</td>
          <td>${r.uniqueClients} klien${r.topClientName ? `<br/><span style="color:#64748b;font-size:10px;">Tersering: ${escapeHtml(r.topClientName)} (${r.topClientSessions}x)</span>` : ""}</td>
          <td>${r.reviewCount > 0 ? `★ ${r.avgRating.toFixed(1)} (${r.reviewCount})` : "-"}<br/><span style="color:#475569;font-size:10px;">${escapeHtml(r.selectionFactorReason)}</span></td>
          <td class="num">${r.trendDirection} (~${r.predictedNextSessions} sesi)</td>
        </tr>`,
      )
      .join("");

    return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Penghasilan & Ruangan - ${escapeHtml(entityName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 28px; line-height: 1.5; }
    .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #b45309; }
    h1 { font-size: 22px; margin: 4px 0 2px; }
    h2 { font-size: 15px; margin: 22px 0 8px; }
    .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .kpi-label { font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 17px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .chart-box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; margin-bottom: 20px; background: #ffffff; }
    .chart-box svg { width: 100%; height: auto; display: block; }
    .narrative { border: 1px solid #fde68a; background: #fffbeb; border-radius: 8px; padding: 12px 14px; font-size: 12px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 18px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; }
    pre { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; font-size: 9.5px; overflow-x: auto; white-space: pre-wrap; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">VeteranSpace · Laporan Finansial & Analitik Ruangan</div>
      <h1>${escapeHtml(entityName)}</h1>
      <div class="meta">Periode Laporan: ${escapeHtml(periodRangeLabel)} (${daySpan} hari)</div>
    </div>
    <div class="meta">Dicetak: ${escapeHtml(new Date().toLocaleString("id-ID"))}</div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Total Omzet Kotor</div>
      <div class="kpi-val">Rp ${summary.gross.toLocaleString("id-ID")}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${mode === "admin" ? "Hak Bersih Mitra (90%)" : "Komisi Platform (10%)"}</div>
      <div class="kpi-val">Rp ${(mode === "admin" ? summary.net : summary.fee).toLocaleString("id-ID")}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Transaksi Terkonfirmasi</div>
      <div class="kpi-val">${summary.count} Sesi</div>
    </div>
  </div>

  <div class="chart-box">
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Grafik Garis Pendapatan - ${escapeHtml(periodRangeLabel)}</div>
    ${printableRevSvg}
  </div>

  <div class="chart-box">
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Grafik Garis Penggunaan Ruangan & Prediksi - ${escapeHtml(periodRangeLabel)}</div>
    ${printableRoomSvg}
  </div>

  ${
    roomReport
      ? `<h2>Keterangan Laporan Ruangan Paling Sering Dipakai Client & Analisis Review</h2>
  <div class="narrative">${escapeHtml(roomReport.narrativeSummary)}</div>
  <table>
    <thead>
      <tr>
        <th>Rank</th>
        <th>Ruangan & Tarif</th>
        <th class="num">Pemakaian</th>
        <th>Client & Tersering</th>
        <th>Review & Alasan Banyak/Jarang Dipilih</th>
        <th class="num">Prediksi</th>
      </tr>
    </thead>
    <tbody>
      ${roomRowsHtml}
    </tbody>
  </table>`
      : ""
  }

  <h2>Rincian Transaksi</h2>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Mitra Workspace</th>
        <th>Ruangan</th>
        <th>Kegiatan / Pesanan</th>
        <th class="num">Omzet Kotor</th>
        <th class="num">${mode === "admin" ? "Hak Bersih (90%)" : "Komisi (10%)"}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Tidak ada transaksi pada rentang tanggal ini.</td></tr>'}
    </tbody>
  </table>

  ${
    roomReport?.executedSql
      ? `<h2>Lampiran Query SQL Analitik (Basis Data Lanjut)</h2>
  <pre>${escapeHtml(roomReport.executedSql)}</pre>`
      : ""
  }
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
      const cleaned = String(val).replace(/\r?\n+/g, " ").replace(/"/g, '""');
      return `"${cleaned}"`;
    };
    const csvRow = (cells: Array<string | number>): string =>
      cells.map(csvCell).join(";");

    const primaryLabel =
      mode === "admin" ? "Hak Bersih Mitra 90% (Rp)" : "Komisi Platform 10% (Rp)";
    const primarySummary = mode === "admin" ? summary.net : summary.fee;

    const rowsSection =
      filteredRows.length > 0
        ? filteredRows.map((r, idx) =>
            csvRow([
              idx + 1,
              formatIsoToDdMmYyyy(r.date),
              r.workspaceName,
              r.roomName,
              r.title,
              r.status,
              r.totalPrice,
              r.platformFee,
              r.vendorNet,
            ]),
          )
        : [
            csvRow([
              "-",
              "-",
              "-",
              "-",
              "Tidak ada transaksi pada rentang tanggal ini.",
              "-",
              0,
              0,
              0,
            ]),
          ];

    const roomSectionRows = (roomReport?.rooms ?? []).map((rm) =>
      csvRow([
        rm.rank,
        rm.roomName,
        rm.workspaceShortName,
        rm.pricePerHour,
        rm.totalSessions,
        rm.totalHours,
        rm.sharePercent,
        rm.uniqueClients,
        rm.topClientName ? `${rm.topClientName} (${rm.topClientSessions}x)` : "-",
        rm.reviewCount > 0 ? `${rm.avgRating.toFixed(1)} (${rm.reviewCount} ulasan)` : "-",
        rm.trendDirection,
        rm.predictedNextSessions,
        rm.selectionFactorReason,
      ]),
    );

    const lines: string[] = [
      csvRow(["VETERANSPACE - LAPORAN FINANSIAL & ANALITIK RUANGAN"]),
      csvRow(["Entitas / Cakupan", entityName]),
      csvRow(["Peran Laporan", mode === "admin" ? "Panel Admin Mitra" : "Panel Super Admin"]),
      csvRow(["Periode Tanggal", periodRangeLabel]),
      csvRow(["Dicetak Pada", new Date().toLocaleString("id-ID")]),
      "",
      csvRow(["RINGKASAN EKSEKUTIF", "Nilai", "Keterangan"]),
      csvRow(["Total Omzet Kotor (Rp)", summary.gross, "Akumulasi transaksi terkonfirmasi"]),
      csvRow(["Komisi Platform 10% (Rp)", summary.fee, "Hak pengelola platform VeteranSpace"]),
      csvRow(["Hak Bersih Mitra 90% (Rp)", summary.net, "Pendapatan bersih untuk mitra"]),
      csvRow(["Transaksi Terkonfirmasi (Sesi)", summary.count, "Tidak termasuk pesanan dibatalkan"]),
      "",
      csvRow(["REKAP TREN PENDAPATAN (DERET TANGGAL)"]),
      csvRow(["Periode", "Jumlah Sesi", "Omzet Kotor (Rp)", primaryLabel]),
      ...buckets.map((b) => csvRow([b.fullRangeLabel, b.sessions, b.gross, b.primaryMetric])),
      csvRow(["TOTAL PERIODE", summary.count, summary.gross, primarySummary]),
      "",
      ...(roomReport
        ? [
            csvRow(["KETERANGAN LAPORAN RUANGAN PALING SERING DIPAKAI CLIENT"]),
            csvRow(["Ringkasan", roomReport.narrativeSummary]),
            csvRow([
              "Rank",
              "Ruangan",
              "Mitra",
              "Tarif/Jam (Rp)",
              "Total Sesi",
              "Total Jam",
              "Pangsa (%)",
              "Klien Unik",
              "Klien Tersering",
              "Rating & Ulasan",
              "Tren",
              "Prediksi Sesi Berikutnya",
              "Alasan Banyak/Jarang Dipilih & Review",
            ]),
            ...roomSectionRows,
            "",
          ]
        : []),
      csvRow(["RINCIAN TRANSAKSI"]),
      csvRow([
        "No",
        "Tanggal (dd/mm/yyyy)",
        "Mitra Workspace",
        "Ruangan",
        "Kegiatan / Pesanan",
        "Status",
        "Omzet Kotor (Rp)",
        "Komisi Platform 10% (Rp)",
        "Hak Bersih Mitra 90% (Rp)",
      ]),
      ...rowsSection,
      csvRow(["", "", "", "", "TOTAL", `${summary.count} Sesi`, summary.gross, summary.fee, summary.net]),
    ];

    const safeSlug =
      entityName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "veteranspace";
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Laporan-Penghasilan-${safeSlug}-${normalizedRange.start}_sd_${normalizedRange.end}.csv`;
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
      {/* Header & Kontrol Deret Tanggal dd/mm/yyyy */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-end gap-5 pb-4 border-b border-line">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Analitik Pendapatan &amp; Penggunaan Ruangan
          </h2>
          <p className="text-sm sm:text-base font-bold text-muted mt-1">{entityName}</p>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

      {/* 3. KETERANGAN LAPORAN RUANGAN PALING SERING DIPAKAI CLIENT + ALASAN REVIEW + SQL */}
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
