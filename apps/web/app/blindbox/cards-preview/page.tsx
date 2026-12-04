import type { Metadata } from "next";
import { CollectorCardsPreviewClient } from "@/components/blindbox-section";

export const metadata: Metadata = {
  title: "Bộ sưu tập Lucky 64 · H2H Mall",
  description:
    "Thiết kế 64 thẻ may mắn Hype2Hand theo 5 bậc độ hiếm, đồng bộ từ danh mục thẻ server-side.",
};

export default function BlindboxCardsPreviewPage() {
  return <CollectorCardsPreviewClient />;
}