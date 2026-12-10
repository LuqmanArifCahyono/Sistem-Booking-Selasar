"use client";

import React, { useId, useRef, useState } from "react";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
  previewShape?: "cover" | "square";
  uploadContext?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = "https://... atau unggah dari perangkat",
  previewShape = "cover",
  uploadContext,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedPreviewSrc, setFailedPreviewSrc] = useState<string | null>(null);

  async function uploadFile(file: File) {
    setUploadError(null);
    setFailedPreviewSrc(null);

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
      if (uploadContext) {
        formData.append("context", uploadContext);
      }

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

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadFile(file);
  }

  async function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await uploadFile(file);
  }

  const trimmedValue = value.trim();
  const showLivePreview = Boolean(trimmedValue) && failedPreviewSrc !== trimmedValue;

  return (
    <div className="space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <label htmlFor={inputId} className="block text-xs font-bold text-foreground">
            {label}
          </label>
          <p className="mt-0.5 text-[11px] text-muted">
            Seret &amp; lepas foto atau pilih langsung dari perangkat.
          </p>
        </div>
        {uploading && (
          <span className="shrink-0 rounded-full bg-[#FFBA00]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FFBA00]">
            Mengunggah...
          </span>
        )}
      </div>

      {showLivePreview && (
        <div className="rounded-2xl border border-line bg-background p-2.5">
          {previewShape === "square" ? (
            <div className="flex items-center gap-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-muted">
                <img
                  src={trimmedValue}
                  alt={`Preview ${label}`}
                  onError={() => setFailedPreviewSrc(trimmedValue)}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-status-done/15 px-2 py-0.5 text-[10px] font-bold text-status-done">
                  Logo Aktif
                </span>
                <p className="mt-1 truncate text-[11px] text-muted">{trimmedValue}</p>
              </div>
            </div>
          ) : (
            <div className="relative h-36 w-full overflow-hidden rounded-xl bg-surface-muted">
              <img
                src={trimmedValue}
                alt={`Preview ${label}`}
                onError={() => setFailedPreviewSrc(trimmedValue)}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1C1C1C]/80 px-2.5 py-1 text-[10px] font-bold text-[#FFBA00] backdrop-blur-sm">
                Pratinjau Foto
              </span>
            </div>
          )}
        </div>
      )}

      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
        }}
        className="rounded-2xl border-2 border-dashed border-[#FFBA00]/75 bg-surface-muted/60 dark:bg-[#242424] p-4 text-center cursor-pointer hover:bg-surface-muted transition-colors"
      >
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-surface text-muted shadow-xs">
          <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V3m0 0L7.5 7.5M12 3l4.5 4.5M4.5 14.25v2.25A2.25 2.25 0 006.75 18.75h10.5a2.25 2.25 0 002.25-2.25v-2.25" />
          </svg>
        </div>
        <p className="mt-2 text-xs text-muted">
          Seret file ke sini atau{" "}
          <span className="font-semibold text-[#FFBA00] underline">Pilih file dari perangkat</span>
        </p>
      </div>
      <div className="flex justify-between gap-3 text-[11px] text-muted">
        <span>PNG, JPG/JPEG, WEBP, GIF</span>
        <span>Maksimal 10 MB</span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="space-y-1.5 pt-1">
        <label htmlFor={inputId} className="block text-[11px] font-semibold text-muted">Atau Tempel URL Gambar</label>
        <div className="flex items-center gap-2">
          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(e) => {
              setFailedPreviewSrc(null);
              onChange(e.target.value);
            }}
            placeholder={placeholder}
            className="flex-1 px-3 py-2 rounded-control border border-line bg-background text-xs text-foreground placeholder:text-muted/70 focus:outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            disabled={!value}
            className="px-3 py-2 rounded-control border border-status-cancelled/40 bg-status-cancelled/10 text-xs font-semibold text-status-cancelled hover:bg-status-cancelled/20 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 shrink-0"
          >
            Hapus
          </button>
        </div>
      </div>

      {uploadError && (
        <p className="text-xs text-status-cancelled font-medium">{uploadError}</p>
      )}
    </div>
  );
}
