import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Sora } from "next/font/google";
import "./globals.css";
import PwaRegister from "./pwa-register";
import PushRegister from "./push-register";
import FeedbackPrompt from "./feedback-prompt";
import { PinGate } from "./pin-gate";

const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Sora({ subsets: ["latin"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "ArewaWear — Shop the North. Your way.",
  description: "Discover Northern Nigerian fashion, trusted tailors and ready-to-wear clothing.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "ArewaWear", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0b5d1e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}<PwaRegister /><PushRegister /><PinGate /><FeedbackPrompt /></body>
    </html>
  );
}
