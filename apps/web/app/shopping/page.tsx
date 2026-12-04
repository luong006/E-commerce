import type { Metadata } from "next";
import { ShoppingSection } from "@/components/shopping-section";

export const metadata: Metadata = {
  title: "Mua sắm đồ tái sử dụng & tái chế",
  description: "Khám phá đồ đã qua sử dụng và sản phẩm tái chế được tuyển chọn tại Hype2Hand.",
};

export default function ShoppingPage() {
  return <ShoppingSection />;
}
