import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hype2Hand | Blindbox & đồ sưu tầm",
  description: "Khám phá Blindbox và các phiên đấu giá đồ sưu tầm trên Hype2Hand.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}