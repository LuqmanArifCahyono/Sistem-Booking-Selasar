"use client";

import React, { useId, useRef, useState } from "react";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = "https://... atau unggah dari perangkat",
}: ImageUploadFieldProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      setUploadError("Format foto harus PNG, JPG/JPEG, WEBP, atau GIF.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Ukuran foto maksimal 10 MB.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        setUploadError(json?.error ?? "Gagal mengunggah foto.");
        return;
      }

      if (json?.data?.url) {
        onChange(json.data.url);
      }
    } catch {
      setUploadError("Gagal menghubungi server saat mengunggah foto.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <label htmlFor={inputId} className="block text-sm font-bold text-foreground">
            {label}
          </label>
          <p className="mt-0.5 text-xs text-muted">Drag and drop untuk mengunggah foto atau pilih file dari perangkat.</p>
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
        }}
        className="rounded-2xl border-2 border-dashed border-[#B0E454] bg-[#F7FAF3] p-5 text-center cursor-pointer hover:bg-[#F0F5EA] transition-colors"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#3F6B0F] shadow-sm">
          <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V3m0 0L7.5 7.5M12 3l4.5 4.5M4.5 14.25v2.25A2.25 2.25 0 006.75 18.75h10.5a2.25 2.25 0 002.25-2.25v-2.25" />
          </svg>
        </div>
        <p className="mt-3 text-sm text-muted">Drag and drop file di sini atau <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-[#3F6B0F] underline cursor-pointer">Pilih file</button></p>
      </div>
      <div className="flex justify-between gap-3 text-[11px] text-muted">
        <span>Format foto: PNG, JPG/JPEG, WEBP, GIF</span>
        <span>Maksimal ukuran: 10 MB</span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="mt-5 space-y-2">
        <label htmlFor={inputId} className="block text-xs font-semibold text-muted">URL</label>
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-control border border-line bg-background text-xs text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent"
        />
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={() => onChange("")}
          disabled={!value}
          className="px-3 py-1.5 rounded-control border border-red-500 bg-red-600 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          Hapus Foto
        </button>
      </div>

      {uploadError && (
        <p className="text-xs text-status-cancelled font-medium">{uploadError}</p>
      )}
    </div>
  );
}
