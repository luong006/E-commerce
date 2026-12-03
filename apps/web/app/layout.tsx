import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { MotionProvider } from "@/components/motion-primitives";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800", "900"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Hype2Hand | Blindbox & Đấu Giá Đồ Sưu Tầm Cao Cấp",
    template: "%s | Hype2Hand",
  },
  description:
    "Điểm đến tuyển chọn cho văn hóa sưu tầm đương đại: Blindbox nguyên seal, designer collectibles, streetwear và các phiên đấu giá minh bạch trên Hype2Hand.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="vi"
      className={`${playfairDisplay.variable} ${inter.variable}`}
    >
      <body className={inter.className}>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
