import type { Metadata, Viewport } from "next";
import "@fontsource/belleza/latin-400.css";
import "@fontsource/belleza/latin-ext-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Divae: a little connection, a lighter heart",
  description: "Divae is an AI friend for women. She listens, remembers what matters to you, and never interrupts.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f3f8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
