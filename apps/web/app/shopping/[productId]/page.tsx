"use client";

import { useParams } from "next/navigation";
import { ShoppingProductDetail } from "@/components/shopping-product-detail";

export default function ShoppingProductPage() {
  const params = useParams<{ productId: string }>();
  return <ShoppingProductDetail productId={params.productId} />;
}
