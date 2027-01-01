import type { Metadata } from "next";
import "./globals.css";
import "./view.css";

export const metadata: Metadata = { title: "Przegląd lejków", description: "Cały lejek klienta na jednym canvasie", robots: { index: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
