"use client";

import React, { useMemo, useRef, useState } from "react";

export type ReportPeriodUnit = "day" | "week" | "month" | "year";

export interface RevenueTransactionRow {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  roomName: string;
  workspaceName: string;
  totalPrice: number;
  platformFee: number;
  vendorNet: number;
  status: string;
}

interface RevenueReportSectionProps {
  mode: "admin" | "superadmin";
  entityName: string;
  bookings: RevenueTransactionRow[];
}

interface ChartBucket {
  key: string;
  label: string;
  gross: number;
  primaryMetric: number; // vendorNet (admin) | platformFee (superadmin)
  sessions: number;
}

const UNIT_LABEL: Record<ReportPeriodUnit, string> = {
  day: "Hari",
  week: "Minggu",
  month: "Bulan",
  year: "Tahun",
};

function parseIsoLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatIsoLocal(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactRp(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000).toLocaleString("id-ID")}rb`;
  }
  return String(value);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function RevenueReportSection({
  mode,
  entityName,
  bookings,
}: RevenueReportSectionProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [unit, setUnit] = useState<ReportPeriodUnit>("day");
  const [count, setCount] = useState<number>(14);
  const [includeUpcoming, setIncludeUpcoming] = useState<boolean>(true);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const validBookings = useMemo(
    () => bookings.filter((b) => b.status !== "DIBATALKAN"),
    [bookings],
  );

  // Anchor tanggal: kalau includeUpcoming aktif, ikutkan transaksi terbayar di masa depan terdekat
  const anchorDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!includeUpcoming || validBookings.length === 0) return today;
    let latest = today;
    for (const b of validBookings) {
      const dt = parseIsoLocal(b.date);
      if (dt > latest) latest = dt;
    }
    return latest;
  }, [validBookings, includeUpcoming]);

  const safeCount = Math.max(1, Math.min(365, Number.isFinite(count) ? Math.round(count) : 1));

  const { buckets, filteredRows, rangeStartIso, rangeEndIso } = useMemo(() => {
    const end = new Date(anchorDate);
    end.setHours(23, 59, 59, 999);
    const start = new Date(anchorDate);
    start.setHours(0, 0, 0, 0);

    if (unit === "day") {
      start.setDate(start.getDate() - (safeCount - 1));
    } else if (unit === "week") {
      start.setDate(start.getDate() - (safeCount * 7 - 1));
    } else if (unit === "month") {
      start.setDate(1);
      start.setMonth(start.getMonth() - (safeCount - 1));
    } else {
      start.setMonth(0, 1);
      start.setFullYear(start.getFullYear() - (safeCount - 1));
    }

    const startIso = formatIsoLocal(start);
    const endIso = formatIsoLocal(end);

    const rows = validBookings.filter((b) => b.date >= startIso && b.date <= endIso);

    // Bangun bucket waktu berurutan agar grafik rapi walau ada periode kosong
    const bucketMap = new Map<string, ChartBucket>();

    if (unit === "day") {
      const steps = Math.min(safeCount, 31);
      const bucketStart = new Date(end);
      bucketStart.setHours(0, 0, 0, 0);
      bucketStart.setDate(bucketStart.getDate() - (steps - 1));

      for (let i = 0; i < steps; i++) {
        const cur = new Date(bucketStart);
        cur.setDate(bucketStart.getDate() + i);
        const iso = formatIsoLocal(cur);
        const label = `${String(cur.getDate()).padStart(2, "0")}/${String(cur.getMonth() + 1).padStart(2, "0")}`;
        bucketMap.set(iso, { key: iso, label, gross: 0, primaryMetric: 0, sessions: 0 });
      }
      for (const r of rows) {
        const b = bucketMap.get(r.date);
        if (b) {
          b.gross += r.totalPrice;
          b.primaryMetric += mode === "admin" ? r.vendorNet : r.platformFee;
          b.sessions += 1;
        }
      }
    } else if (unit === "week") {
      const weeksCount = Math.min(safeCount, 24);
      const cursorEnd = new Date(end);
      cursorEnd.setHours(0, 0, 0, 0);

      const weekBins: { key: string; startIso: string; endIso: string; label: string }[] = [];
      for (let i = weeksCount - 1; i >= 0; i--) {
        const wEnd = new Date(cursorEnd);
        wEnd.setDate(cursorEnd.getDate() - i * 7);
        const wStart = new Date(wEnd);
        wStart.setDate(wEnd.getDate() - 6);
        const label = `${String(wStart.getDate()).padStart(2, "0")}/${String(wStart.getMonth() + 1).padStart(2, "0")}`;
        const key = `${formatIsoLocal(wStart)}_${formatIsoLocal(wEnd)}`;
        weekBins.push({
          key,
          startIso: formatIsoLocal(wStart),
          endIso: formatIsoLocal(wEnd),
          label,
        });
        bucketMap.set(key, { key, label, gross: 0, primaryMetric: 0, sessions: 0 });
      }
      for (const r of rows) {
        const bin = weekBins.find((w) => r.date >= w.startIso && r.date <= w.endIso);
        if (bin) {
          const b = bucketMap.get(bin.key);
          if (b) {
            b.gross += r.totalPrice;
            b.primaryMetric += mode === "admin" ? r.vendorNet : r.platformFee;
            b.sessions += 1;
          }
        }
      }
    } else if (unit === "month") {
      const monthsCount = Math.min(safeCount, 24);
      const monthStart = new Date(end.getFullYear(), end.getMonth() - (monthsCount - 1), 1);
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
      for (let i = 0; i < monthsCount; i++) {
        const mDate = new Date(monthStart.getFullYear(), monthStart.getMonth() + i, 1);
        const key = `${mDate.getFullYear()}-${String(mDate.getMonth() + 1).padStart(2, "0")}`;
        const label = `${monthNames[mDate.getMonth()]} ${String(mDate.getFullYear()).slice(-2)}`;
        bucketMap.set(key, { key, label, gross: 0, primaryMetric: 0, sessions: 0 });
      }
      for (const r of rows) {
        const ym = r.date.slice(0, 7);
        const b = bucketMap.get(ym);
        if (b) {
          b.gross += r.totalPrice;
          b.primaryMetric += mode === "admin" ? r.vendorNet : r.platformFee;
          b.sessions += 1;
        }
      }
    } else {
      const yearsCount = Math.min(safeCount, 10);
      const startYear = end.getFullYear() - (yearsCount - 1);
      for (let i = 0; i < yearsCount; i++) {
        const yr = String(startYear + i);
        bucketMap.set(yr, { key: yr, label: yr, gross: 0, primaryMetric: 0, sessions: 0 });
      }
      for (const r of rows) {
        const yr = r.date.slice(0, 4);
        const b = bucketMap.get(yr);
        if (b) {
          b.gross += r.totalPrice;
          b.primaryMetric += mode === "admin" ? r.vendorNet : r.platformFee;
          b.sessions += 1;
        }
      }
    }

    return {
      buckets: Array.from(bucketMap.values()),
      filteredRows: rows,
      rangeStartIso: startIso,
      rangeEndIso: endIso,
    };
  }, [validBookings, anchorDate, unit, safeCount, mode]);

  const summary = useMemo(() => {
    const gross = filteredRows.reduce((s, r) => s + r.totalPrice, 0);
    const fee = filteredRows.reduce((s, r) => s + r.platformFee, 0);
    const net = filteredRows.reduce((s, r) => s + r.vendorNet, 0);
    return { gross, fee, net, count: filteredRows.length };
  }, [filteredRows]);

  const maxBucketValue = Math.max(10000, ...buckets.map((b) => b.gross));
  const horizonTitle = `${safeCount} ${UNIT_LABEL[unit]} Terakhir (${rangeStartIso} s.d. ${rangeEndIso})`;

  function buildPrintableHtmlDocument(forAutoPrint: boolean): string {
    const rawSvg = svgRef.current?.outerHTML ?? "<p>Grafik tidak tersedia.</p>";
    // Pastikan SVG memiliki background terang & teks terbaca saat dicetak/dibuka di file HTML terpisah
    const printableSvg = rawSvg
      .replace(/class="[^"]*"/g, "")
      .replace(/currentColor/g, "#334155");

    const rowsHtml = filteredRows
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(r.date)}</td>
          <td>${escapeHtml(r.workspaceName)}</td>
          <td>${escapeHtml(r.roomName)}</td>
          <td>${escapeHtml(r.title)}</td>
          <td class="num">Rp ${r.totalPrice.toLocaleString("id-ID")}</td>
          <td class="num">Rp ${(mode === "admin" ? r.vendorNet : r.platformFee).toLocaleString("id-ID")}</td>
        </tr>`,
      )
      .join("");

    return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Penghasilan — ${escapeHtml(entityName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 32px; line-height: 1.5; }
    .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #b45309; }
    h1 { font-size: 22px; margin: 4px 0 2px; }
    .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; background: #f8fafc; }
    .kpi-label { font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 18px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .chart-box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin-bottom: 24px; background: #ffffff; }
    .chart-box svg { width: 100%; height: auto; display: block; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; }
    @media print { body { margin: 14px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">VeteranSpace · Laporan Finansial Resmi</div>
      <h1>${escapeHtml(entityName)}</h1>
      <div class="meta">Periode Laporan: ${escapeHtml(horizonTitle)}</div>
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
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Grafik Pendapatan — ${escapeHtml(horizonTitle)}</div>
    ${printableSvg}
  </div>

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
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Tidak ada transaksi pada periode ini.</td></tr>'}
    </tbody>
  </table>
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
              r.date,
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
              "Tidak ada transaksi pada periode ini.",
              "-",
              0,
              0,
              0,
            ]),
          ];

    const lines: string[] = [
      // Blok 1: Kop Laporan
      csvRow(["VETERANSPACE - LAPORAN FINANSIAL RESMI"]),
      csvRow(["Entitas / Cakupan", entityName]),
      csvRow(["Peran Laporan", mode === "admin" ? "Panel Admin Mitra" : "Panel Super Admin"]),
      csvRow(["Periode Laporan", horizonTitle]),
      csvRow(["Dicetak Pada", new Date().toLocaleString("id-ID")]),
      "",
      // Blok 2: Ringkasan Eksekutif (KPI)
      csvRow(["RINGKASAN EKSEKUTIF", "Nilai", "Keterangan"]),
      csvRow(["Total Omzet Kotor (Rp)", summary.gross, "Akumulasi transaksi terkonfirmasi"]),
      csvRow(["Komisi Platform 10% (Rp)", summary.fee, "Hak pengelola platform VeteranSpace"]),
      csvRow(["Hak Bersih Mitra 90% (Rp)", summary.net, "Pendapatan bersih untuk mitra"]),
      csvRow(["Transaksi Terkonfirmasi (Sesi)", summary.count, "Tidak termasuk pesanan dibatalkan"]),
      "",
      // Blok 3: Rekap Tren per Periode (Data Grafik)
      csvRow(["REKAP TREN PENDAPATAN PER PERIODE"]),
      csvRow(["Periode", "Jumlah Sesi", "Omzet Kotor (Rp)", primaryLabel]),
      ...buckets.map((b) => csvRow([b.label, b.sessions, b.gross, b.primaryMetric])),
      csvRow(["TOTAL PERIODE", summary.count, summary.gross, primarySummary]),
      "",
      // Blok 4: Rincian Transaksi + Total
      csvRow(["RINCIAN TRANSAKSI"]),
      csvRow([
        "No",
        "Tanggal",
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
    a.download = `Laporan-Penghasilan-${safeSlug}-${safeCount}${unit}-${rangeEndIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(
      `Laporan CSV terstruktur (${safeCount} ${UNIT_LABEL[unit]}) berhasil diunduh.`,
    );
  }

  const chartWidth = Math.max(760, buckets.length * 70);
  const chartHeight = 340;
  const padLeft = 56;
  const padRight = 20;
  const padTop = 42;
  const padBottom = 38;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const slotW = plotW / Math.max(1, buckets.length);
  const barW = Math.min(28, Math.max(14, slotW * 0.34));

  return (
    <section className="rounded-panel border border-line bg-surface p-5 sm:p-6 space-y-5">
      {/* Header & Kontrol Periode */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-end gap-6 pb-4 border-b border-line">
              <div className="min-w-0">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                                  Analitik Pendapatan
                                </h2>
                          <p className="text-base sm:text-lg font-bold text-muted mt-1">
                            {entityName}
                          </p>
                          <p className="text-sm text-muted mt-2 leading-relaxed">
                            Atur rentang waktu (hari, minggu, bulan, atau tahun), pantau grafik tren, dan unduh laporan resmi beserta grafiknya.
                          </p>
        </div>

        {/* Pengaturan Durasi Laporan */}
        <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label htmlFor={`rep-count-${mode}`} className="block text-[11px] font-semibold text-muted mb-1">
              Rentang Angka
            </label>
            <input
              id={`rep-count-${mode}`}
              type="number"
              min={1}
              max={365}
              value={count}
              onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-mono text-foreground"
            />
          </div>

          <div>
            <label htmlFor={`rep-unit-${mode}`} className="block text-[11px] font-semibold text-muted mb-1">
              Satuan Periode
            </label>
            <select
              id={`rep-unit-${mode}`}
              value={unit}
              onChange={(e) => {
                const next = e.target.value as ReportPeriodUnit;
                setUnit(next);
                if (next === "day") setCount(14);
                else if (next === "week") setCount(4);
                else if (next === "month") setCount(6);
                else setCount(1);
              }}
              className="w-full px-3 py-2 rounded-control border border-line bg-background text-sm font-semibold text-foreground"
            >
              <option value="day">Hari</option>
              <option value="week">Minggu</option>
              <option value="month">Bulan</option>
              <option value="year">Tahun</option>
            </select>
          </div>

          <label className="col-span-1 sm:col-span-2 flex w-full items-center justify-start gap-2.5 px-3.5 py-2.5 rounded-control border border-line bg-background text-sm font-medium text-foreground/90 hover:border-foreground/25 transition-colors cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeUpcoming}
              onChange={(e) => setIncludeUpcoming(e.target.checked)}
              className="h-4 w-4 shrink-0 rounded accent-accent cursor-pointer"
            />
            <span>Sertakan booking lunas mendatang</span>
          </label>
        </div>
      </div>

      {/* Ringkasan Cepat Periode Terpilih */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums text-center">
        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            Omzet Kotor ({safeCount} {UNIT_LABEL[unit]})
          </span>
          <span className="text-lg font-bold font-mono text-foreground mt-1 block">
            Rp {summary.gross.toLocaleString("id-ID")}
          </span>
        </div>

        <div className="p-3.5 rounded-control bg-background border border-line">
          <span className="text-[11px] font-semibold text-muted uppercase block">
            {mode === "admin" ? "Hak Bersih Mitra (90%)" : "Komisi Platform (10%)"}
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
      </div>

      {/* Grafik SVG Pendapatan */}
      <div className="-mx-5 sm:-mx-6 rounded-panel border-y border-line bg-transparent px-0 py-4 overflow-x-auto no-scrollbar">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-5 sm:px-6 text-xs">
          <span className="font-semibold text-foreground">{horizonTitle}</span>
          <div className="flex items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block"
                style={{ backgroundColor: "#FFBA00" }}
              />
                            Omzet Kotor
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block bg-[#1C1C1C] dark:bg-white"
              />
                            {mode === "admin" ? "Hak Bersih (90%)" : "Komisi (10%)"}
            </span>
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full min-w-[760px] h-[340px]"
          role="img"
          aria-label={`Grafik pendapatan ${horizonTitle}`}
        >
          {/* Garis bantu horizontal Y */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            const val = Math.round(maxBucketValue * ratio);
            return (
              <g key={`grid-${ratio}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#D0D0D0"
                  strokeOpacity={0.28}
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6B6B6B"
                  fontFamily="ui-monospace, monospace"
                >
                  {formatCompactRp(val)}
                </text>
              </g>
            );
          })}

          {/* Batang Omzet & Metrik Utama */}
          {buckets.map((b, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const grossH = b.gross > 0 ? Math.max(4, (b.gross / maxBucketValue) * plotH) : 0;
            const primaryH =
              b.primaryMetric > 0 ? Math.max(4, (b.primaryMetric / maxBucketValue) * plotH) : 0;
            const grossY = padTop + plotH - grossH;
            const primaryY = padTop + plotH - primaryH;

            return (
              <g key={b.key}>
                <title>
                  {`${b.label}: Omzet Rp ${b.gross.toLocaleString("id-ID")} | ${
                    mode === "admin" ? "Bersih" : "Komisi"
                  } Rp ${b.primaryMetric.toLocaleString("id-ID")} (${b.sessions} sesi)`}
                </title>
                <rect
                  x={cx - barW - 5}
                  y={grossY}
                  width={barW}
                  height={grossH}
                  rx={4}
                  fill="#FFBA00"
                />
                {primaryH > 0 && (
                  <rect
                    x={cx + 5}
                    y={primaryY}
                    width={barW}
                    height={primaryH}
                    rx={4}
                    fill="#1C1C1C"
                    className="fill-[#1C1C1C] dark:fill-white"
                  />
                )}
                {b.gross > 0 && (
                  <text
                    x={cx - barW - 5 + barW / 2}
                                        y={Math.max(14, grossY - 5)}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="#1C1C1C"
                    className="fill-[#1C1C1C] dark:fill-[#F5F5F5]"
                    fontFamily="ui-monospace, monospace"
                  >
                    {formatCompactRp(b.gross)}
                  </text>
                )}
                <text
                  x={cx}
                  y={chartHeight - 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#6B6B6B"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Aksi laporan */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-muted">{exportNotice || "Grafik siap dicetak atau diekspor ke CSV."}</span>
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
