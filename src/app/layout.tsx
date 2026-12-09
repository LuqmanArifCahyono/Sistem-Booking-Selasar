import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SplashScreen } from "@/components/ui/SplashScreen";
import { AuthModalProvider } from "@/components/auth/AuthModalProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VeteranSpace — Sewa Workspace & Venue Surabaya",
  description:
    "Booking ruang kerja, focus pod, meeting room, dan studio kreatif di Surabaya dengan ketersediaan real-time.",
  icons: {
    icon: "/hanni.jpg",
    apple: "/hanni.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased scroll-smooth`}
    >
      <head>
        {/*
          Inisialisasi tema harus berjalan SINKRON saat HTML diparse, sebelum
          paint pertama. `next/script` dengan strategy="beforeInteractive"
          ternyata dieksekusi setelah DOMContentLoaded (terukur ~100 ms setelah
          paint) sehingga mode gelap berkedip putih setiap kali reload.
          Script inline mentah di bawah dijalankan oleh parser.

          Sengaja TANPA fallback prefers-color-scheme: mode terang adalah
          default produk, mode gelap hanya aktif bila pengguna memilihnya.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('veteranspace_theme');document.documentElement.classList.toggle('dark',t==='dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased transition-colors duration-200">
        <SplashScreen />
        <AuthModalProvider>{children}</AuthModalProvider>

        {/* Layer tema baru (radial reveal dari sudut kanan atas).
            Salinan aplikasi lengkap yang diklip oleh clip-path yang meluas,
            sehingga warna tema berganti mengikuti pergerakan gelombang. */}
        <div
          aria-hidden="true"
          className="theme-reveal-container"
          data-theme-reveal="true"
        >
          {/*
            Lapisan reveal hanya berisi warna latar tema tujuan, bukan salinan
            aplikasi. Dulu seluruh children dirender dua kali (401 node, 33
            elemen focusable, ID ganda seperti "katalog") sehingga DOM membengkak
            ~46% dan duplikat modal bisa hidup dengan state berbeda dari yang
            terlihat di layar.
          */}
          <div className="theme-reveal-layer" />
        </div>
      </body>
    </html>
  );
}
