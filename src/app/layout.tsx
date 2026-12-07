import type { Metadata } from "next";
import Script from "next/script";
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
        {/* Inisialisasi tema terang/gelap sebelum React mount agar tidak berkedip */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`
            try {
              if (localStorage.getItem('veteranspace_theme') === 'dark') {
                document.documentElement.classList.add('dark');
              } else {
                document.documentElement.classList.remove('dark');
              }
            } catch (_) {}
          `}
        </Script>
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
          <div className="theme-reveal-layer">
            <SplashScreen />
            <AuthModalProvider>{children}</AuthModalProvider>
          </div>
        </div>
      </body>
    </html>
  );
}
