import type { Metadata } from "next";
import "./globals.css";
import "./sidebar.css";
import "./extra.css";

export const metadata: Metadata = {
  title: "Just Marketing",
  description: "Cały lejek marketingowy na jednym canvasie",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
