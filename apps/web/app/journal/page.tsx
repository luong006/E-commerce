import type { Metadata } from "next";
import { JournalPageView } from "@/components/journal-policies-section";

export const metadata: Metadata = {
  title: "Hype2Hand Journal",
  description:
    "5 chuyên đề sưu tầm Sneakers, Streetwear Archive, Blindbox nguyên seal, Đấu giá C2C ký quỹ và thanh toán số tại Việt Nam.",
};

export default function JournalPage() {
  return <JournalPageView />;
}
