import type { Metadata } from "next";
import { AuctionSection } from "@/components/auction-section";

export const metadata: Metadata = {
  title: "Sàn Đấu Giá C2C Kiểm Định",
  description:
    "Tham gia đấu giá đồ sưu tầm C2C minh bạch, kiểm định 7 bước và theo dõi bước giá trực tiếp tại Hype2Hand.",
};

export default function AuctionsPage() {
  return <AuctionSection />;
}
