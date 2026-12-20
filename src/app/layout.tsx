import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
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
  title: "Game Voice Studio — Multi-Game Script & ElevenLabs Workspace",
  description:
    "Bilingual (TH/EN) gaming voiceover script studio with live ElevenLabs pronunciation glossary, credit estimator, and Cardboard AI prompt exporter.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${inter.variable} ${notoThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#090b10] text-[#f3f5fa] antialiased selection:bg-[#e2c275]/25 selection:text-[#f8e7b7]">
        {children}
      </body>
    </html>
  );
}
