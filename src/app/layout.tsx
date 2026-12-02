import type { Metadata } from "next";
import "./globals.css";
import Navbar, { JTaraLogo } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "J-TARA TRAVEL — Platform Iklan Properti & Referral OTA",
  description:
    "Temukan tempat untuk singgah, menjelajah, dan kembali membawa cerita. Platform pengiklanan properti dengan sistem kode referral OTA otomatis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased bg-[#F7F9FC] text-slate-900">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="bg-[#0F2A47] text-blue-100/80 border-t border-white/10 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <JTaraLogo inverted />
              <p className="text-sm text-blue-100/75 leading-relaxed mt-3">
                Temukan tempat untuk singgah, menjelajah, dan kembali membawa cerita.
                Platform iklan properti dengan pelacakan kode referral OTA otomatis
                dalam ekosistem TERRA.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
                Navigasi
              </h4>
              <ul className="space-y-2 text-sm text-blue-100/75">
                <li>
                  <a href="/" className="hover:text-white transition-colors">
                    Katalog Properti
                  </a>
                </li>
                <li>
                  <a href="/partner" className="hover:text-white transition-colors">
                    Portal Partner (Pasang Iklan)
                  </a>
                </li>
                <li>
                  <a href="/admin" className="hover:text-white transition-colors">
                    Dashboard Admin J-Tara
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
                Integrasi PMS
              </h4>
              <p className="text-sm text-blue-100/75 leading-relaxed">
                Setiap klik tamu membawa parameter{" "}
                <code className="text-white bg-white/15 px-1.5 py-0.5 rounded text-xs">
                  ?ref=JTARA-XXXXXX
                </code>{" "}
                serta mendukung webhook konfirmasi langsung ke PMS properti Anda.
              </p>
            </div>
          </div>
          <div className="border-t border-white/10 py-4 text-center text-xs text-blue-200/60">
            &copy; {new Date().getFullYear()} J-TARA TRAVEL &middot; Ekosistem TERRA. All rights reserved.
          </div>
        </footer>
      </body>
    </html>
  );
}
