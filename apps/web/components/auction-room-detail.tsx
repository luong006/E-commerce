"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/store-context";
import {
  confirmAuctionLotDeposit,
  confirmAuctionRoomEntryDeposit,
  getAuctionRoom,
  getMyAuctionRoomParticipation,
  joinAuctionRoom,
  placeAuctionBid,
} from "@/lib/api";
import type { AuctionRoom } from "@/lib/types";

export function AuctionRoomDetail({ roomId }: { roomId: string }) {
  const { token, user, setAuthModalOpen, notify } = useStore();
  const [room, setRoom] = useState<AuctionRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [participantState, setParticipantState] = useState<{ token: string; status: string } | null>(null);
  const [bidValue, setBidValue] = useState("");
  const [serverEvent, setServerEvent] = useState<Record<string, unknown> | null>(null);
  const [clock, setClock] = useState<number | null>(null);
  const currentParticipantState = token && participantState?.token === token ? participantState.status : null;

  const refresh = useCallback(async () => {
    try {
      const nextRoom = await getAuctionRoom(roomId);
      setRoom(nextRoom);
      setClock(Date.now());
      const activeLot = nextRoom.lots?.find((lot) => lot.position === nextRoom.current_position);
      if (activeLot?.minimum_bid_minor) setBidValue(String(activeLot.minimum_bid_minor));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tải phòng đấu giá.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void refresh(); });
    return () => { active = false; };
  }, [refresh]);

  const activeLot = useMemo(
    () => room?.lots?.find((lot) => lot.position === room.current_position) ?? null,
    [room],
  );
  const countdownMs = activeLot?.ends_at ? Math.max(0, new Date(activeLot.ends_at).getTime() - (clock ?? 0)) : 0;
  const countdownSeconds = Math.ceil(countdownMs / 1000);
  const calloutDueMs = activeLot?.callout_due_at ? Math.max(0, new Date(activeLot.callout_due_at).getTime() - (clock ?? 0)) : 0;
  const calloutSeconds = Math.ceil(calloutDueMs / 1000);
  const activeBidCallouts = activeLot?.callouts?.filter((callout) => callout.bid_id === activeLot.current_bid_id) ?? [];

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!room || room.status === "completed") return;
    const timer = window.setInterval(async () => {
      setClock(Date.now());
      await refresh();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [currentParticipantState, refresh, room, roomId, token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    queueMicrotask(() => {
      void getMyAuctionRoomParticipation(token, roomId).then((result) => {
        if (active) setParticipantState({ token, status: result.status === "active" || result.status === "deposit_pending" ? result.status : "none" });
      }).catch(() => {
        if (active) setParticipantState({ token, status: "none" });
      });
    });
    return () => { active = false; };
  }, [roomId, token]);

  async function handleJoin() {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      const result = await joinAuctionRoom(token, roomId);
      setParticipantState({ token, status: result.status });
      if (result.demo_confirmation_required) notify("info", "Phòng yêu cầu xác nhận cọc tham gia demo trước khi đấu giá.");
      await refresh();
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể tham gia phòng.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmEntryDeposit() {
    if (!token) return;
    setBusy(true);
    try {
      const result = await confirmAuctionRoomEntryDeposit(token, roomId);
      setParticipantState({ token, status: result.status });
      notify("success", "Đã ghi nhận xác nhận cọc demo. Chưa có giao dịch tiền thật.");
      await refresh();
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể xác nhận cọc.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBid(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !activeLot) return;
    setBusy(true);
    try {
      await placeAuctionBid(token, activeLot.auction_session_id, {
        amount_minor: Number(bidValue),
        idempotency_key: crypto.randomUUID(),
      });
      setServerEvent({ type: "bid_accepted", amount_minor: Number(bidValue) });
      notify("success", "Giá đã được server chấp nhận; đồng hồ phiên đã được đặt lại.");
      await refresh();
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể gửi giá.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmLotDeposit(position: number) {
    if (!token) return;
    setBusy(true);
    try {
      await confirmAuctionLotDeposit(token, roomId, position);
      setServerEvent({ type: "lot_deposit_confirmed", position });
      notify("success", "Đã ghi nhận cọc món demo; phòng chuyển sang món tiếp theo.");
      await refresh();
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể xác nhận cọc món.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="auction-room-detail-page"><div className="h2h-container shopping-loading">Đang tải phòng đấu giá...</div></main>;
  if (error || !room) return <main className="auction-room-detail-page"><div className="h2h-container shopping-empty-state">{error ?? "Không tìm thấy phòng."}</div></main>;

  const myLot = room.lots?.find((lot) => lot.status === "awaiting_product_deposit" && lot.winner_user_id === user?.user_id);

  return (
    <main className="auction-room-detail-page">
      <header className="auction-room-detail-hero">
        <div className="h2h-container">
          <Link className="shopping-back-link" href="/auctions">← Tất cả phòng</Link>
          <span className="h2h-eyebrow">H2H AUCTION ROOM · SERVER-TIMED</span>
          <h1>{room.title}</h1>
          <p>{room.description ?? "Các món được đấu giá lần lượt; cọc vào phòng được hoàn khi phòng đóng."}</p>
          <div className="auction-room-detail-facts">
            <span>Cọc phòng <strong>{formatVnd(room.entry_deposit_minor)}{room.entry_deposit_rate_bps ? ` · ${room.entry_deposit_rate_bps / 100}% tổng giá khởi điểm` : ""}</strong></span>
            <span>Đồng hồ <strong>{room.countdown_seconds}s / món</strong></span>
            <span>Call giá <strong>mỗi {room.callout_interval_seconds}s</strong></span>
            <span>Trạng thái <strong>{room.status}</strong></span>
          </div>
        </div>
      </header>

      <section className="h2h-container auction-room-live-layout">
        <div className="auction-room-lot-column">
          {room.status === "completed" ? <div className="shopping-empty-state">Phòng đã kết thúc. Cọc tham gia được ghi vào sổ hoàn cọc demo.</div> : null}
          {activeLot ? (
            <article className="auction-room-live-lot">
              <div className="auction-room-live-kicker"><span>LOT {String(activeLot.position).padStart(2, "0")} / {room.lots?.length ?? 0}</span><b>{activeLot.status}</b></div>
              <h2>{activeLot.title}</h2>
              <p>{activeLot.description}</p>
              <div className="auction-room-clock-grid">
                <div><strong>{String(countdownSeconds).padStart(2, "0")}</strong><span>GIÂY CÒN</span></div>
                <div><strong>{String(activeLot.callout_count).padStart(2, "0")}/03</strong><span>LẦN GỌI</span></div>
                <div><strong>{activeLot.current_bid_minor ? formatVnd(activeLot.current_bid_minor) : formatVnd(activeLot.minimum_bid_minor)}</strong><span>GIÁ CAO NHẤT</span></div>
              </div>
              {activeBidCallouts.map((callout) => <p className="auction-room-callout" key={callout.sequence_number}>{formatVnd(callout.amount_minor)} lần thứ {callout.callout_count}</p>)}
              {serverEvent ? <p className="auction-room-event" role="status">{eventLabel(serverEvent)}</p> : null}

              {activeLot.status === "bidding" && currentParticipantState === "active" ? (
                <form className="auction-room-bid-form" onSubmit={(event) => void handleBid(event)}>
                  <label>Giá đặt <input type="number" min={activeLot.minimum_bid_minor} step="1000" required value={bidValue} onChange={(event) => setBidValue(event.target.value)} /></label>
                  <button className="h2h-btn h2h-btn-obsidian" disabled={busy || countdownSeconds <= 0}>{busy ? "Đang gửi giá..." : `Ra giá tối thiểu ${formatVnd(activeLot.minimum_bid_minor)}`}</button>
                </form>
              ) : null}

              {activeLot.status === "awaiting_product_deposit" && activeLot.winner_user_id === user?.user_id ? (
                <div className="auction-room-deposit-action"><p>Bạn thắng món này. Cọc demo cần xác nhận trước khi mở món kế tiếp: <strong>{formatVnd(activeLot.product_deposit_minor ?? 0)}</strong></p><button className="h2h-btn h2h-btn-champagne" disabled={busy} onClick={() => void handleConfirmLotDeposit(activeLot.position)}>Xác nhận cọc món (demo)</button></div>
              ) : null}
              {activeLot.status === "awaiting_product_deposit" && activeLot.winner_user_id !== user?.user_id ? <div className="auction-room-waiting">Đang chờ người thắng xác nhận cọc món trước khi chuyển lượt.</div> : null}
              {activeLot.status === "bidding" && currentParticipantState !== "active" ? <div className="auction-room-waiting">Hoàn tất cọc tham gia để ra giá trong phòng này.</div> : null}
            </article>
          ) : null}
        </div>

        <aside className="auction-room-participation">
          <span className="h2h-eyebrow">THAM GIA PHÒNG</span>
          <h2>{currentParticipantState === "active" ? "Bạn đã vào phòng" : "Giữ chỗ đấu giá"}</h2>
          <p>Tiền cọc tham gia được theo dõi riêng, không dùng thay cọc món thắng. Hoàn cọc phòng được ghi nhận khi phòng kết thúc.</p>
          {!user ? <button className="h2h-btn h2h-btn-obsidian h2h-btn-full" onClick={() => setAuthModalOpen(true)}>Đăng nhập để tham gia</button> : currentParticipantState === "active" ? <span className="auction-room-member-status">Đã xác nhận cọc tham gia</span> : currentParticipantState === "deposit_pending" ? <button className="h2h-btn h2h-btn-champagne h2h-btn-full" disabled={busy} onClick={() => void handleConfirmEntryDeposit()}>{busy ? "Đang ghi nhận..." : `Xác nhận cọc ${formatVnd(room.entry_deposit_minor)} (demo)`}</button> : <button className="h2h-btn h2h-btn-obsidian h2h-btn-full" disabled={busy} onClick={() => void handleJoin()}>{busy ? "Đang tham gia..." : `Tham gia · cọc ${formatVnd(room.entry_deposit_minor)}`}</button>}
          <small className="auction-room-demo-note">Môi trường demo: nút xác nhận chỉ ghi trạng thái mô phỏng, không thu hoặc hoàn tiền thật.</small>
        </aside>
      </section>

      <section className="h2h-container auction-room-timeline">
        <div className="shopping-section-heading"><div><span className="h2h-eyebrow">ROOM ORDER</span><h2>Danh sách món trong phòng</h2></div></div>
        <ol>{room.lots?.map((lot) => <li className={lot.position === room.current_position ? "is-current" : ""} key={lot.room_lot_id}><span className="auction-room-timeline-position">{String(lot.position).padStart(2, "0")}</span><div><strong>{lot.title}</strong><small>{lot.status}{lot.current_bid_minor ? ` · ${formatVnd(lot.current_bid_minor)}` : ""}</small></div>{lot.status === "sold" ? <b>Đã chốt</b> : null}</li>)}</ol>
      </section>
    </main>
  );
}

function formatVnd(value: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

function eventLabel(event: Record<string, unknown>): string {
  if (event.type === "lot_won") return `Lần gọi thứ ba: chốt ${formatVnd(Number(event.product_deposit_minor ?? 0))} tiền cọc món.`;
  if (event.type === "callout") return `Giá hiện tại được gọi lần thứ ${String(event.callout_count)}.`;
  if (event.type === "lot_deposit_confirmed") return `Cọc món ${String(event.position)} đã xác nhận.`;
  if (event.type === "bid_accepted") return `Đã nhận giá ${formatVnd(Number(event.amount_minor ?? 0))}; đồng hồ reset.`;
  return "Trạng thái phòng đã cập nhật từ máy chủ.";
}
