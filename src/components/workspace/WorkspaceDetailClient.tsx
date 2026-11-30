"use client";

import React, { useState } from "react";
import Link from "next/link";
import { WorkspaceBookingModal } from "./WorkspaceBookingModal";

interface RoomItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  capacity: number;
  type: string;
  pricePerHour: number;
  imageUrl?: string | null;
  openTime: string;
  closeTime: string;
}

interface FacilityItem {
  id: string;
  name: string;
  category: string;
  price: number;
  icon?: string | null;
}

interface BookingItem {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  roomName: string;
  roomId: string;
  durationHours?: number;
  totalPrice?: number;
}

interface WorkspaceDetailClientProps {
  workspace: {
    id: string;
    name: string;
    slug: string;
    shortName: string;
    faculty: string;
    description?: string | null;
    address?: string | null;
    city?: string;
    rating: number;
    imageUrl?: string | null;
    colorHex: string;
    rooms: RoomItem[];
    facilities: FacilityItem[];
  };
  bookings: BookingItem[];
  currentUser?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export function WorkspaceDetailClient({
  workspace,
  bookings,
  currentUser,
}: WorkspaceDetailClientProps) {
  const [activeTab, setActiveTab] = useState<"rooms" | "calendar" | "facilities">("rooms");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(workspace.rooms[0]?.id || "");

  function handleOpenBooking(roomId?: string) {
    if (roomId) setSelectedRoomId(roomId);
    setIsModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col">
      {/* Workspace Banner */}
      <div className="relative h-72 sm:h-96 w-full overflow-hidden bg-slate-950">
        {workspace.imageUrl ? (
          <img
            src={workspace.imageUrl}
            alt={workspace.name}
            className="w-full h-full object-cover opacity-60 filter brightness-90"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#070A13] via-[#070A13]/40 to-transparent" />

        {/* Back navigation */}
        <div className="absolute top-6 left-4 sm:left-8 z-20">
          <Link
            href="/"
            className="px-3.5 py-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-xs font-semibold text-white hover:bg-black/80 transition-all inline-flex items-center gap-1.5 shadow-lg"
          >
            ← Kembali ke Katalog
          </Link>
        </div>

        {/* Workspace Title & Badges in Hero Header */}
        <div className="absolute bottom-6 left-4 sm:left-8 right-4 sm:right-8 z-20 max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
              {workspace.faculty.replace("_", " ")}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-black/60 text-amber-400 border border-white/10">
              ★ {workspace.rating.toFixed(1)} Rating Pelanggan
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
            {workspace.name}
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 mt-2 flex items-center gap-1.5 max-w-2xl">
            <span>📍</span> {workspace.address}, {workspace.city}
          </p>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Workspace Description */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="max-w-3xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">Tentang Workspace</h2>
            <p className="text-sm text-slate-300 mt-1 leading-relaxed">{workspace.description}</p>
          </div>

          <button
            onClick={() => handleOpenBooking()}
            className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-sm shadow-lg shadow-amber-500/20 transition-all shrink-0 cursor-pointer"
          >
            Sewa Ruangan Sekarang →
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3 mb-6">
          <button
            onClick={() => setActiveTab("rooms")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "rooms"
                ? "bg-amber-500 text-black shadow-md shadow-amber-500/10"
                : "text-slate-400 hover:text-white hover:bg-slate-900"
            }`}
          >
            Pilihan Ruangan ({workspace.rooms.length})
          </button>
          <button
            onClick={() => setActiveTab("calendar")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "calendar"
                ? "bg-amber-500 text-black shadow-md shadow-amber-500/10"
                : "text-slate-400 hover:text-white hover:bg-slate-900"
            }`}
          >
            Kalender Ketersediaan Live ({bookings.length})
          </button>
          <button
            onClick={() => setActiveTab("facilities")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "facilities"
                ? "bg-amber-500 text-black shadow-md shadow-amber-500/10"
                : "text-slate-400 hover:text-white hover:bg-slate-900"
            }`}
          >
            Fasilitas Tambahan ({workspace.facilities.length})
          </button>
        </div>

        {/* TAB 1: DAFTAR RUANGAN */}
        {activeTab === "rooms" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workspace.rooms.map((room) => (
              <div
                key={room.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden flex flex-col justify-between hover:border-slate-700 transition-all shadow-md group"
              >
                <div className="relative h-44 w-full bg-slate-950 overflow-hidden">
                  {room.imageUrl ? (
                    <img
                      src={room.imageUrl}
                      alt={room.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-700 font-bold">
                      CampusSpace
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-bold text-slate-300 uppercase">
                    {room.type}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-white text-base group-hover:text-amber-400 transition-colors">
                      {room.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{room.description}</p>

                    <div className="flex items-center gap-3 mt-4 text-xs text-slate-400">
                      <span>👥 Kapasitas: {room.capacity} org</span>
                      <span>⏰ {room.openTime} – {room.closeTime}</span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">Tarif Sewa</span>
                      <span className="text-sm font-extrabold text-amber-400">
                        Rp {Number(room.pricePerHour).toLocaleString("id-ID")}/jam
                      </span>
                    </div>

                    <button
                      onClick={() => handleOpenBooking(room.id)}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors shadow-sm cursor-pointer"
                    >
                      Sewa Ruang →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: KALENDER KETERSEDIAAN LIVE */}
        {activeTab === "calendar" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
              <span>
                📅 Menampilkan seluruh jadwal yang sudah dibooking di <strong>{workspace.name}</strong>. Slot yang sudah tertera tidak dapat dipesan lagi.
              </span>
              <button
                onClick={() => handleOpenBooking()}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition-colors"
              >
                + Pesan Jam Kosong
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 text-slate-500 text-xs">
                Belum ada jadwal terisi. Seluruh slot jam masih tersedia untuk dipesan!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {b.roomName}
                        </span>
                        <span className="text-xs font-bold text-white">{b.title}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-2 flex items-center gap-3">
                        <span>🗓️ {b.date}</span>
                        <span>⏰ {b.startTime} – {b.endTime} ({b.durationHours ?? 1} jam)</span>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 shrink-0">
                      Terkonfirmasi
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FASILITAS TAMBAHAN */}
        {activeTab === "facilities" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {workspace.facilities.map((fac) => (
              <div
                key={fac.id}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-sm text-white block">{fac.name}</span>
                  <span className="text-[11px] text-slate-400">{fac.category}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-extrabold text-amber-400 block">
                    +Rp {Number(fac.price).toLocaleString("id-ID")}
                  </span>
                  <span className="text-[10px] text-slate-500">per sesi</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal Booking & Simulasi Pembayaran */}
      <WorkspaceBookingModal
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        workspaceSlug={workspace.slug}
        rooms={workspace.rooms}
        facilities={workspace.facilities}
        initialRoomId={selectedRoomId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
