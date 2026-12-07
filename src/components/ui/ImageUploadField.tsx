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
      <label htmlFor={inputId} className="block text-xs font-semibold text-muted">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Preview Thumbnail */}
        <div className="w-20 h-14 rounded-control border border-line bg-background overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img
              src={value}
              alt="Pratinjau foto"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-[11px] text-muted px-2 text-center">Belum ada</span>
          )}
        </div>

        {/* Input URL + Tombol Upload */}
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-accent hover:bg-accent-hover text-accent-foreground text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg
                aria-hidden="true"
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
              <span>{uploading ? "Mengunggah..." : "Upload Foto dari Perangkat"}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="px-2.5 py-1.5 rounded-control border border-line bg-background hover:bg-surface-muted text-xs font-medium text-muted hover:text-foreground cursor-pointer"
              >
                Hapus Foto
              </button>
            )}
          </div>

          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-1.5 rounded-control border border-line bg-background text-xs text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {uploadError && (
        <p className="text-xs text-status-cancelled font-medium">{uploadError}</p>
      )}
    </div>
  );
}
