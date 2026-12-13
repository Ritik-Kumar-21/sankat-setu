import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SankatSetu — Multimodal Crisis Triage & Verified Resource Bridge",
  description:
    "Transform unstructured text, photos, screenshots, and voice notes in Hindi or English into verified emergency triage reports, step-by-step action plans, and official relief connections.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable} ${notoDevanagari.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-[#b93815]/15 selection:text-[#1f1b16]">
        {children}
      </body>
    </html>
  );
}
