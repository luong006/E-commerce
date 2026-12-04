import type { Metadata } from "next";
import { BlindboxSection } from "@/components/blindbox-section";

export const metadata: Metadata = {
  title: "H2H Mall · Sàn Blindbox B2C Nguyên Seal",
  description:
    "Mua sắm Blindbox nguyên seal B2C chính hãng tại H2H Mall: tìm kiếm theo series, mã SKU, lọc khoảng giá, công khai tỷ lệ ngẫu nhiên và mở hộp 6 giai đoạn.",
};

export default function BlindboxPage() {
  return <BlindboxSection />;
}
