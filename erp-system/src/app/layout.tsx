import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seat ERP · MES · Finance",
  description:
    "Integrated ERP, MES and Finance system for an automotive seat manufacturer",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
