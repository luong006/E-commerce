import type { Metadata } from "next";
import { DashboardPageView } from "@/components/auth-dashboard-modal";

export const metadata: Metadata = {
  title: "Tài khoản & Dashboard",
  description:
    "Quản lý đơn mua Blindbox, kênh bán C2C Seller, hàng chờ kiểm duyệt Moderator và điều phối kho Operator trên Hype2Hand.",
};

export default function DashboardPage() {
  return <DashboardPageView />;
}
