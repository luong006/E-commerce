"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listAuctionRooms } from "@/lib/api";
import type { AuctionRoom } from "@/lib/types";

export function AuctionRoomSection() {
  const [rooms, setRooms] = useState<AuctionRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      void listAuctionRooms().then((result) => {
        if (active) setRooms(result.items);
      }).catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Không tải được phòng đấu giá.");
      }).finally(() => { if (active) setLoading(false); });
    });
    return () => { active = false; };
  }, []);

  return <section className="auction-room-page">
    <header className="auction-room-hero h2h-container"><div><span className="h2h-eyebrow">H2H AUCTION ROOMS · C2C</span><h1>Phòng đấu giá<br /><em>theo phiên.</em></h1><p>Mỗi phòng mở lần lượt các món hàng. Cọc tham gia và cọc người thắng được ghi nhận rõ ràng theo trạng thái demo.</p></div><div className="auction-room-hero-stat"><strong>03+</strong><span>món trong mỗi phòng</span><small>Call giá theo đồng hồ server</small></div></header>
    <main className="h2h-container auction-room-listing"><div className="shopping-section-heading"><div><span className="h2h-eyebrow">SCHEDULED & LIVE</span><h2>Phòng đang mở</h2></div><Link href="/auctions">Sàn đấu giá đơn lẻ →</Link></div>
      {loading ? <div className="shopping-loading">Đang tải phòng...</div> : error ? <div className="shopping-empty-state">{error}</div> : rooms.length === 0 ? <div className="shopping-empty-state">Chưa có phòng được lên lịch. Các phiên cũ vẫn có thể xem tại Sàn đấu giá.</div> : <div className="auction-room-grid">{rooms.map((room) => <Link className="auction-room-card" href={`/auctions/rooms/${room.room_id}`} key={room.room_id}><div className="auction-room-card-top"><span className={`auction-room-status status-${room.status}`}>{room.status === "live" ? "LIVE" : room.status === "completed" ? "ĐÃ KẾT THÚC" : "SẮP MỞ"}</span><small>{new Date(room.starts_at).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" })}</small></div><h3>{room.title}</h3><p>{room.description ?? "Phiên đấu giá tuyển chọn nhiều món đồ sưu tầm đã qua sử dụng."}</p><div className="auction-room-card-meta"><span>{room.lot_count ?? 0} món</span><span>Cọc phòng {formatVnd(room.entry_deposit_minor)}</span><span>{room.countdown_seconds}s / lot</span></div><div className="auction-room-card-action">Xem phòng <b>→</b></div></Link>)}</div>}
    </main>
  </section>;
}

function formatVnd(value: number) { return `${new Intl.NumberFormat("vi-VN").format(value)} đ`; }
