import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const notoThai = Noto_Sans_Thai({
  subsets: ["thai"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Game Voice Studio — Multi-Game Script & Gemini TTS Workspace",
  description:
    "Bilingual (TH/EN) gaming voiceover script studio with live pronunciation glossary, Gemini TTS voice generation, token estimator, and Cardboard AI prompt exporter.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${plusJakarta.variable} ${notoThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#0b0d12] text-[#f2f4f8] antialiased selection:bg-[#e2c275]/25 selection:text-[#f8e7b7]">
        {children}
      </body>
    </html>
  );
}
