"use client";

/**
 * Generator struk pemesanan klien untuk ekspor langsung ke JPG atau PDF.
 * Merender gambar resi beresolusi tinggi via HTML Canvas lalu membungkusnya
 * menjadi file JPG atau PDF 1.4 valid (/DCTDecode) tanpa dialog print browser.
 */

export interface ReceiptExportData {
  invoiceNumber: string;
  workspaceName: string;
  roomName: string;
  title: string;
  date: string;
  timeRange: string;
  durationLabel: string;
  customerName: string;
  customerPhone?: string;
  paymentMethodLabel: string;
  statusLabel: string;
  basePrice: number;
  items: Array<{ name: string; quantity: number; lineTotal: number }>;
  totalPrice: number;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function renderReceiptCanvas(data: ReceiptExportData): HTMLCanvasElement {
  const width = 1000;
  const itemRowsHeight = Math.max(1, data.items.length) * 44;
  const height = 1040 + itemRowsHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Latar luar lembut
  ctx.fillStyle = "#F5F5F4";
  ctx.fillRect(0, 0, width, height);

  // Kartu struk putih utama
  const pad = 44;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(pad, pad, cardW, cardH, 28);
  ctx.fill();

  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 2;
  ctx.stroke();

  let y = pad + 64;
  const left = pad + 52;
  const right = width - pad - 52;
  const contentW = right - left;

  // Brand header
  ctx.fillStyle = "#1C1C1C";
  ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
  ctx.fillText("Veteran", left, y);
  const vetW = ctx.measureText("Veteran").width;
  ctx.fillStyle = "#FFBA00";
  ctx.fillText("Space", left + vetW, y);

  // Badge status
  const statusText = data.statusLabel.toUpperCase();
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  const badgeW = ctx.measureText(statusText).width + 36;
  ctx.fillStyle = statusText.includes("BATAL") ? "#FEE2E2" : "#DCFCE7";
  ctx.beginPath();
  ctx.roundRect(right - badgeW, y - 30, badgeW, 42, 21);
  ctx.fill();
  ctx.fillStyle = statusText.includes("BATAL") ? "#B91C1C" : "#15803D";
  ctx.fillText(statusText, right - badgeW + 18, y - 2);

  y += 38;
  ctx.fillStyle = "#6B7280";
  ctx.font = "500 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Struk Resmi Peminjaman Workspace", left, y);

  y += 42;
  ctx.fillStyle = "#FFBA00";
  ctx.fillRect(left, y, 72, 6);

  y += 50;
  ctx.fillStyle = "#6B7280";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("NO. INVOICE", left, y);
  y += 34;
  ctx.fillStyle = "#1C1C1C";
  ctx.font = "bold 28px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(data.invoiceNumber, left, y);

  y += 28;
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();

  y += 46;
  const rows: Array<[string, string]> = [
    ["Mitra Workspace", data.workspaceName],
    ["Ruangan", data.roomName],
    ["Nama Event", data.title],
    ["Tanggal Pemakaian", data.date],
    ["Jam Mulai - Selesai", data.timeRange],
    ["Nama Peminjam", data.customerName],
    ...(data.customerPhone ? [["No. WhatsApp", data.customerPhone] as [string, string]] : []),
    ["Metode Pembayaran", data.paymentMethodLabel],
  ];

  for (const [label, value] of rows) {
    ctx.fillStyle = "#6B7280";
    ctx.font = "500 21px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, left, y);

    ctx.fillStyle = "#1C1C1C";
    ctx.font = "bold 21px system-ui, -apple-system, sans-serif";
    const wrapped = wrapText(ctx, value, contentW * 0.56);
    for (let i = 0; i < wrapped.length; i += 1) {
      const tw = ctx.measureText(wrapped[i]).width;
      ctx.fillText(wrapped[i], right - tw, y + i * 28);
    }
    y += Math.max(46, wrapped.length * 30 + 14);
  }

  y += 12;
  ctx.strokeStyle = "#E5E7EB";
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  ctx.setLineDash([]);

  y += 44;
  ctx.fillStyle = "#1C1C1C";
  ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("RINCIAN PEMBAYARAN", left, y);

  y += 42;
  ctx.fillStyle = "#4B5563";
  ctx.font = "500 21px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Sewa Ruangan (${data.durationLabel})`, left, y);
  const baseText = `Rp ${Math.round(data.basePrice).toLocaleString("id-ID")}`;
  ctx.font = "600 21px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(baseText, right - ctx.measureText(baseText).width, y);
  y += 40;

  for (const item of data.items) {
    ctx.fillStyle = "#4B5563";
    ctx.font = "500 21px system-ui, -apple-system, sans-serif";
    const label = `${item.quantity}x ${item.name}`.slice(0, 44);
    ctx.fillText(label, left, y);
    const priceText = `Rp ${Math.round(item.lineTotal).toLocaleString("id-ID")}`;
    ctx.font = "600 21px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(priceText, right - ctx.measureText(priceText).width, y);
    y += 40;
  }

  y += 12;
  ctx.strokeStyle = "#E5E7EB";
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();

  y += 50;
  ctx.fillStyle = "#1C1C1C";
  ctx.font = "bold 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Total Terbayar", left, y);
  const totalText = `Rp ${Math.round(data.totalPrice).toLocaleString("id-ID")}`;
  ctx.fillStyle = "#D97706";
  ctx.font = "bold 32px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(totalText, right - ctx.measureText(totalText).width, y);

  // Footer
  ctx.fillStyle = "#9CA3AF";
  ctx.font = "500 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("Disimpan dari VeteranSpace — Marketplace Workspace & Venue", left, height - pad - 36);

  return canvas;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadReceiptAsJpg(data: ReceiptExportData) {
  const canvas = renderReceiptCanvas(data);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.94),
  );
  if (!blob) return;
  const safeInv = (data.invoiceNumber || "struk-veteranspace").replace(/[^a-zA-Z0-9-_]/g, "_");
  triggerDownload(blob, `${safeInv}.jpg`);
}

function buildPdfFromJpegBytes(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number,
): Blob {
  // Skala ke lebar A4 portrait (595pt) dengan tinggi proporsional
  const pageW = 595;
  const pageH = Math.round((imgHeight / imgWidth) * pageW);

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const bytes = enc.encode(s);
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const startObj = (num: number) => {
    offsets[num] = cursor;
    pushStr(`${num} 0 obj\n`);
  };

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  startObj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefOffset = cursor;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(cursor);
  let pos = 0;
  for (const ch of chunks) {
    merged.set(ch, pos);
    pos += ch.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

export async function downloadReceiptAsPdf(data: ReceiptExportData) {
  const canvas = renderReceiptCanvas(data);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.94),
  );
  if (!blob) return;
  const buffer = await blob.arrayBuffer();
  const pdfBlob = buildPdfFromJpegBytes(new Uint8Array(buffer), canvas.width, canvas.height);
  const safeInv = (data.invoiceNumber || "struk-veteranspace").replace(/[^a-zA-Z0-9-_]/g, "_");
  triggerDownload(pdfBlob, `${safeInv}.pdf`);
}
