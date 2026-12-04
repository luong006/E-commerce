import type { Metadata } from "next";
import { AuctionRoomDetail } from "@/components/auction-room-detail";

export const metadata: Metadata = {
  title: "Phòng đấu giá nhiều món",
  description: "Theo dõi phiên đấu giá tuần tự nhiều món tại Hype2Hand.",
};

export default async function AuctionRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <AuctionRoomDetail roomId={roomId} />;
}
