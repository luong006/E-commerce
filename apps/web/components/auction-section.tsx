"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AnimatedModal,
  BidHighlightPulse,
  CollectibleCardMotion,
  EditorialReveal,
  HeroLineReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { formatVnd, placeAuctionBid, settleAuction } from "@/lib/api";
import { resolveAuctionMedia, SITE_MEDIA } from "@/lib/catalog-media";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";
import type {
  AuctionBidHistoryItem,
  AuctionStatus,
  AuctionSummary,
} from "@/lib/types";
import { AuctionRoomSection } from "@/components/auction-room-section";

type LotFilter = "all" | "live" | "scheduled" | "ended";
type LotSort = "ending_soon" | "price_asc" | "price_desc" | "most_bids";

interface UserBidRecord {
  bidId: string;
  amountMinor: number;
  userId: string;
}

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  hasTarget: boolean;
  expired: boolean;
}

function isEndedStatus(status: AuctionStatus): boolean {
  return (
    status === "ended" ||
    status === "ended_no_bids" ||
    status === "ended_with_winner" ||
    status.startsWith("ended")
  );
}

function getStatusMeta(status: AuctionStatus): {
  label: string;
  detailLabel: string;
  badgeClass: string;
  isLive: boolean;
} {
  if (status === "live") {
    return {
      label: "Live Auction",
      detailLabel: "Live Auction",
      badgeClass: "h2h-badge h2h-badge-live",
      isLive: true,
    };
  }
  if (status === "scheduled") {
    return {
      label: "Sắp mở",
      detailLabel: "Sắp mở (Scheduled)",
      badgeClass: "h2h-badge h2h-badge-limited",
      isLive: false,
    };
  }
  if (status === "ended_with_winner") {
    return {
      label: "Đã kết thúc",
      detailLabel: "Đã chốt người thắng",
      badgeClass: "h2h-badge h2h-badge-sold",
      isLive: false,
    };
  }
  if (status === "ended_no_bids") {
    return {
      label: "Đã kết thúc",
      detailLabel: "Đã kết thúc (Chưa có bid)",
      badgeClass: "h2h-badge h2h-badge-sold",
      isLive: false,
    };
  }
  return {
    label: "Đã kết thúc",
    detailLabel: "Đã kết thúc",
    badgeClass: "h2h-badge h2h-badge-sold",
    isLive: false,
  };
}

function formatDateTimeVi(iso: string, mounted: boolean): string {
  if (!mounted) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function parseTimestampMs(iso: string | null | undefined): number {
  if (!iso) return Number.MAX_SAFE_INTEGER;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}

function computeCountdown(
  targetIso: string | null | undefined,
  nowMs: number | null
): CountdownParts {
  if (nowMs === null) {
    return {
      days: "--",
      hours: "--",
      minutes: "--",
      seconds: "--",
      hasTarget: Boolean(targetIso),
      expired: false,
    };
  }
  if (!targetIso) {
    return {
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
      hasTarget: false,
      expired: true,
    };
  }
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return {
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
      hasTarget: false,
      expired: true,
    };
  }
  const diffMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
    hasTarget: true,
    expired: diffMs <= 0,
  };
}

function pickFeaturedAuction(auctions: AuctionSummary[]): AuctionSummary | null {
  if (auctions.length === 0) return null;
  const liveLots = auctions
    .filter((item) => item.status === "live")
    .sort((a, b) => parseTimestampMs(a.ends_at) - parseTimestampMs(b.ends_at));
  if (liveLots.length > 0) return liveLots[0];

  const scheduledLots = auctions
    .filter((item) => item.status === "scheduled")
    .sort(
      (a, b) => parseTimestampMs(a.starts_at) - parseTimestampMs(b.starts_at)
    );
  if (scheduledLots.length > 0) return scheduledLots[0];

  return auctions[0];
}

function getEffectivePriceMinor(lot: AuctionSummary): number {
  return lot.current_bid_minor ?? lot.starting_bid_minor;
}

function compareEndingSoon(a: AuctionSummary, b: AuctionSummary): number {
  const rank = (status: AuctionStatus): number => {
    if (status === "live") return 0;
    if (status === "scheduled") return 1;
    return 2;
  };
  const rankDiff = rank(a.status) - rank(b.status);
  if (rankDiff !== 0) return rankDiff;

  if (a.status === "live") {
    return parseTimestampMs(a.ends_at) - parseTimestampMs(b.ends_at);
  }
  if (a.status === "scheduled") {
    return parseTimestampMs(a.starts_at) - parseTimestampMs(b.starts_at);
  }
  return parseTimestampMs(b.ends_at) - parseTimestampMs(a.ends_at);
}

function useSecondTicker(): { mounted: boolean; nowMs: number | null } {
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const initialTick = window.setTimeout(() => {
      setMounted(true);
      setNowMs(Date.now());
    }, 0);
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(interval);
    };
  }, []);

  return { mounted, nowMs };
}

function getTopBid(
  bidHistory: AuctionBidHistoryItem[]
): AuctionBidHistoryItem | null {
  if (bidHistory.length === 0) return null;
  return [...bidHistory].sort((a, b) => {
    if (b.sequence_number !== a.sequence_number) {
      return b.sequence_number - a.sequence_number;
    }
    return b.amount_minor - a.amount_minor;
  })[0];
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function AuctionLotCard({
  lot,
  wishlisted,
  onToggleWishlist,
  onOpenDetail,
  nowMs,
}: {
  lot: AuctionSummary;
  wishlisted: boolean;
  onToggleWishlist: () => void;
  onOpenDetail: () => void;
  nowMs: number | null;
}) {
  const [hovered, setHovered] = useState(false);
  const prefersReduced = useReducedMotion();
  const statusMeta = getStatusMeta(lot.status);
  const media = resolveAuctionMedia({
    title: lot.title,
    description: lot.description,
    conditionCode: lot.condition_code,
    includedItems: lot.included_items,
  });
  const hasSecondary = Boolean(media.secondary);
  const displayPrice = getEffectivePriceMinor(lot);
  const targetTime =
    lot.status === "scheduled"
      ? lot.starts_at
      : lot.status === "live"
        ? lot.ends_at
        : null;
  const countdown = computeCountdown(targetTime, nowMs);
  const ended = isEndedStatus(lot.status);

  return (
    <CollectibleCardMotion>
      <article
        className="h2h-card"
        style={{ height: "100%" }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Studio Media Frame */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "4 / 3",
            background: "var(--color-obsidian)",
            overflow: "hidden",
          }}
        >
          <Image
            src={media.primary.src}
            alt={media.primary.alt}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            quality={85}
            style={{
              objectFit: "cover",
              opacity: hovered && hasSecondary ? 0 : 1,
              transform:
                hovered && !prefersReduced ? "scale(1.03)" : "scale(1)",
              transition: "opacity 240ms ease, transform 280ms ease",
            }}
          />
          {media.secondary && (
            <Image
              src={media.secondary.src}
              alt={media.secondary.alt}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
              quality={85}
              style={{
                objectFit: "cover",
                opacity: hovered ? 1 : 0,
                transform:
                  hovered && !prefersReduced ? "scale(1.03)" : "scale(1)",
                transition: "opacity 240ms ease, transform 280ms ease",
              }}
            />
          )}

          {/* Status Badge */}
          <div style={{ position: "absolute", top: 12, left: 12, zIndex: 2 }}>
            <span
              className={statusMeta.badgeClass}
              style={{
                background:
                  lot.status === "live"
                    ? "rgba(250, 247, 242, 0.94)"
                    : lot.status === "scheduled"
                      ? "rgba(243, 237, 226, 0.95)"
                      : "rgba(250, 247, 242, 0.94)",
              }}
            >
              {statusMeta.isLive && (
                <span
                  aria-hidden="true"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "var(--status-success)",
                    display: "inline-block",
                  }}
                />
              )}
              {statusMeta.label}
            </span>
          </div>

          {/* Wishlist Button */}
          <motion.button
            type="button"
            onClick={onToggleWishlist}
            aria-label={
              wishlisted
                ? `Bỏ yêu thích ${lot.title}`
                : `Lưu ${lot.title} vào yêu thích`
            }
            aria-pressed={wishlisted}
            whileTap={prefersReduced ? undefined : { scale: 0.84 }}
            transition={
              prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.buttonHover
            }
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              zIndex: 2,
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: wishlisted
                ? "1px solid var(--status-danger)"
                : "1px solid rgba(215, 200, 180, 0.9)",
              background: "rgba(250, 247, 242, 0.94)",
              color: wishlisted
                ? "var(--status-danger)"
                : "var(--color-obsidian)",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(20, 17, 15, 0.16)",
            }}
          >
            <HeartIcon filled={wishlisted} />
          </motion.button>

          {/* Bottom Condition & Client-Safe Countdown Strip */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              padding: "24px 14px 10px",
              background:
                "linear-gradient(180deg, transparent 0%, rgba(20, 17, 15, 0.86) 100%)",
              color: "var(--color-ivory)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              fontSize: 12,
            }}
          >
            <span
              style={{
                padding: "3px 9px",
                borderRadius: "var(--radius-pill)",
                background: "rgba(182, 152, 115, 0.24)",
                border: "1px solid rgba(182, 152, 115, 0.55)",
                color: "var(--color-warm-cream)",
                fontWeight: 600,
                fontSize: 11,
              }}
            >
              {lot.condition_code}
            </span>
            {targetTime ? (
              <span
                style={{
                  fontVariantNumeric: "tabular-nums",
                  color: "var(--color-sand)",
                  fontWeight: 500,
                }}
              >
                {lot.status === "scheduled" ? "Mở sau " : "Còn "}
                {countdown.days}d {countdown.hours}h {countdown.minutes}m{" "}
                {countdown.seconds}s
              </span>
            ) : (
              <span
                style={{
                  color: "var(--color-sand)",
                  fontWeight: 500,
                }}
              >
                Phiên đã đóng
              </span>
            )}
          </div>
        </div>

        {/* Card Content */}
        <div className="h2h-card-body">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span className="h2h-eyebrow">
              C2C · {lot.seller_name || "Market Creator"}
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--color-taupe)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {lot.bid_count} lượt bid
            </span>
          </div>

          <h3
            className="h2h-serif"
            style={{
              margin: 0,
              fontSize: 22,
              lineHeight: 1.25,
              color: "var(--color-obsidian)",
            }}
          >
            {lot.title}
          </h3>

          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: "var(--color-taupe)",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {lot.description}
          </p>

          {/* Summary Defects Disclosure (C2C Transparency) */}
          <div
            style={{
              marginTop: 4,
              padding: "8px 10px",
              borderRadius: "var(--radius-sm)",
              background: "var(--color-warm-cream)",
              border: "1px solid rgba(215, 200, 180, 0.85)",
              fontSize: 12,
              lineHeight: 1.45,
              color: "var(--color-deep-brown)",
            }}
          >
            <span style={{ fontWeight: 600, color: "var(--color-obsidian)" }}>
              Khuyết điểm:{" "}
            </span>
            <span
              style={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {lot.defects_disclosure?.trim() ||
                "Không ghi nhận khuyết điểm đáng kể"}
            </span>
          </div>

          <div
            style={{
              marginTop: "auto",
              paddingTop: 14,
              borderTop: "1px solid var(--color-sand)",
              display: "grid",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--color-taupe)",
                  }}
                >
                  {lot.current_bid_minor !== null
                    ? "Giá hiện tại"
                    : "Giá khởi điểm"}
                </div>
                <div
                  className="h2h-serif"
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    color: "var(--color-obsidian)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatVnd(displayPrice)}
                </div>
              </div>

              <div style={{ textAlign: "right" }}>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--color-taupe)",
                  }}
                >
                  Bước giá tối thiểu
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--color-deep-brown)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  +{formatVnd(lot.minimum_increment_minor)}
                </div>
              </div>
            </div>

            <LuxuryButtonMotion>
              <button
                type="button"
                className={
                  ended
                    ? "h2h-btn h2h-btn-outline h2h-btn-full"
                    : "h2h-btn h2h-btn-obsidian h2h-btn-full"
                }
                onClick={onOpenDetail}
              >
                {ended
                  ? "Xem kết quả phiên →"
                  : "Vào Phòng Đấu Giá / Đặt giá →"}
              </button>
            </LuxuryButtonMotion>
          </div>
        </div>
      </article>
    </CollectibleCardMotion>
  );
}

export function AuctionSection() {
  const {
    auctions,
    loadingAuctions,
    refreshAuctions,
    openAuctionDetail,
    isWishlisted,
    toggleWishlist,
  } = useStore();
  const [lotFilter, setLotFilter] = useState<LotFilter>("all");
  const [lotSort, setLotSort] = useState<LotSort>("ending_soon");
  const [searchText, setSearchText] = useState("");
  const { mounted, nowMs } = useSecondTicker();
  const effectiveNowMs = mounted ? nowMs : null;

  const featuredAuction = useMemo(
    () => pickFeaturedAuction(auctions),
    [auctions]
  );

  const countdownTarget = useMemo(() => {
    if (!featuredAuction) return null;
    if (featuredAuction.status === "live") return featuredAuction.ends_at;
    if (featuredAuction.status === "scheduled") return featuredAuction.starts_at;
    return null;
  }, [featuredAuction]);

  const countdown = computeCountdown(countdownTarget, effectiveNowMs);

  const filterCounts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let ended = 0;
    for (const lot of auctions) {
      if (lot.status === "live") live += 1;
      else if (lot.status === "scheduled") scheduled += 1;
      else ended += 1;
    }
    return { all: auctions.length, live, scheduled, ended };
  }, [auctions]);

  const filteredLots = useMemo(() => {
    const query = searchText.trim().toLowerCase();

    const matched = auctions.filter((lot) => {
      if (lotFilter === "live" && lot.status !== "live") return false;
      if (lotFilter === "scheduled" && lot.status !== "scheduled") return false;
      if (lotFilter === "ended" && !isEndedStatus(lot.status)) return false;

      if (!query) return true;
      const haystack = [
        lot.title,
        lot.seller_name,
        lot.condition_code,
        lot.description,
        lot.defects_disclosure,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });

    return [...matched].sort((a, b) => {
      if (lotSort === "price_asc") {
        return getEffectivePriceMinor(a) - getEffectivePriceMinor(b);
      }
      if (lotSort === "price_desc") {
        return getEffectivePriceMinor(b) - getEffectivePriceMinor(a);
      }
      if (lotSort === "most_bids") {
        if (b.bid_count !== a.bid_count) {
          return b.bid_count - a.bid_count;
        }
        return getEffectivePriceMinor(b) - getEffectivePriceMinor(a);
      }
      return compareEndingSoon(a, b);
    });
  }, [auctions, lotFilter, lotSort, searchText]);

  const hasActiveCriteria =
    lotFilter !== "all" ||
    lotSort !== "ending_soon" ||
    searchText.trim().length > 0;

  const countdownLabel = !featuredAuction
    ? "Phiên đấu giá di sản sắp mở"
    : featuredAuction.status === "live"
      ? "Phiên đang diễn ra · Kết thúc sau"
      : featuredAuction.status === "scheduled"
        ? "Phiên sắp mở · Bắt đầu sau"
        : "Phiên đấu giá đã hoàn tất";

  return (
    <section id="auctions" aria-label="The Auction House">
      {/* Upper Block: Dark Obsidian Heritage Luxury Hero + 4-Cell Countdown */}
      <div
        style={{
          background:
            "radial-gradient(circle at 78% 20%, rgba(182, 152, 115, 0.2), transparent 52%), linear-gradient(160deg, var(--color-obsidian) 0%, var(--color-deep-brown) 100%)",
          color: "var(--color-ivory)",
          paddingBlock: "clamp(48px, 6.5vw, 88px)",
          borderTop: "1px solid rgba(182, 152, 115, 0.25)",
        }}
      >
        <div className="h2h-container">
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
              gap: "clamp(28px, 4vw, 56px)",
              alignItems: "center",
            }}
          >
            {/* Hero Copy */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "18px",
              }}
            >
              <span
                className="h2h-eyebrow"
                style={{ color: "var(--color-champagne)" }}
              >
                04 · HERITAGE LUXURY · MARKET CREATOR C2C
              </span>

              <h1
                className="h2h-serif"
                style={{
                  margin: 0,
                  fontSize: "clamp(34px, 4.4vw, 56px)",
                  fontWeight: 600,
                  lineHeight: 1.08,
                  letterSpacing: "-0.02em",
                  color: "var(--color-ivory)",
                }}
              >
                <HeroLineReveal index={0}>The Auction House</HeroLineReveal>
                <HeroLineReveal index={1}>
                  <span style={{ color: "var(--color-champagne)", fontStyle: "italic" }}>
                    Đấu giá C2C Kiểm định.
                  </span>
                </HeroLineReveal>
              </h1>

              <p
                style={{
                  margin: 0,
                  maxWidth: "540px",
                  fontSize: "15px",
                  lineHeight: 1.75,
                  color: "var(--color-sand)",
                }}
              >
                Sàn Market Creator C2C dành riêng cho vật phẩm sưu tầm hiếm có.
                Mỗi lô đấu giá đều công khai hồ sơ nguồn gốc, mã tình trạng,
                khuyết điểm thực tế và phụ kiện đi kèm trước khi bước vào phòng
                đấu giá trực tiếp.
              </p>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "12px",
                  marginTop: "6px",
                }}
              >
                <LuxuryButtonMotion>
                  <a
                    href="#auction-lots"
                    className="h2h-btn h2h-btn-champagne"
                  >
                    Khám phá Lô Đấu giá →
                  </a>
                </LuxuryButtonMotion>

                {featuredAuction && (
                  <LuxuryButtonMotion>
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-outline"
                      style={{
                        borderColor: "rgba(182, 152, 115, 0.55)",
                        color: "var(--color-ivory)",
                      }}
                      onClick={() =>
                        void openAuctionDetail(
                          featuredAuction.auction_session_id
                        )
                      }
                    >
                      Vào Phòng Đấu Giá Nổi Bật
                    </button>
                  </LuxuryButtonMotion>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "16px",
                  paddingTop: "8px",
                  fontSize: "12px",
                  color: "var(--color-champagne)",
                  letterSpacing: "0.04em",
                }}
              >
                <span>✦ Kiểm định C2C minh bạch</span>
                <span>✦ Công khai khuyết điểm & phụ kiện</span>
                <span>✦ Đặt giá thời gian thực</span>
              </div>
            </div>

            {/* Hero Visual */}
            <EditorialReveal delay={0.08}>
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "4 / 3",
                  borderRadius: "var(--radius-lg)",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.38)",
                  boxShadow: "0 28px 68px rgba(0, 0, 0, 0.48)",
                  background: "var(--color-obsidian)",
                }}
              >
                <Image
                  src={SITE_MEDIA.auctions.heroLot.src}
                  alt={SITE_MEDIA.auctions.heroLot.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(180deg, transparent 52%, rgba(20, 17, 15, 0.9) 100%)",
                    pointerEvents: "none",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: 18,
                    right: 18,
                    bottom: 16,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.16em",
                        textTransform: "uppercase",
                        color: "var(--color-champagne)",
                      }}
                    >
                      HERITAGE CURATION
                    </div>
                    <div
                      className="h2h-serif"
                      style={{
                        fontSize: 18,
                        fontWeight: 600,
                        color: "var(--color-ivory)",
                      }}
                    >
                      Sàn Đấu Giá Vật Phẩm Độc Bản
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "var(--radius-pill)",
                      background: "rgba(182, 152, 115, 0.2)",
                      border: "1px solid rgba(182, 152, 115, 0.45)",
                      color: "var(--color-warm-cream)",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {filterCounts.live > 0
                      ? `${filterCounts.live} phiên đang Live`
                      : `${auctions.length} lô trong danh mục`}
                  </span>
                </div>
              </div>
            </EditorialReveal>
          </div>

          {/* Featured Auction Live 4-Cell Countdown Bar */}
          <EditorialReveal delay={0.14}>
            <div
              style={{
                marginTop: "clamp(28px, 4vw, 44px)",
                padding: "clamp(20px, 3vw, 32px)",
                borderRadius: "var(--radius-lg)",
                background:
                  "linear-gradient(135deg, rgba(20, 17, 15, 0.84) 0%, rgba(44, 35, 28, 0.76) 100%)",
                border: "1px solid rgba(182, 152, 115, 0.35)",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: "24px",
                alignItems: "center",
              }}
            >
              {/* Featured Lot Info */}
              <div style={{ display: "grid", gap: 8 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    className="h2h-eyebrow"
                    style={{ color: "var(--color-champagne)" }}
                  >
                    PHIÊN ĐẤU GIÁ NỔI BẬT
                  </span>
                  {featuredAuction && (
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: "var(--radius-pill)",
                        fontSize: 11,
                        fontWeight: 600,
                        background:
                          featuredAuction.status === "live"
                            ? "rgba(47, 107, 85, 0.28)"
                            : "rgba(182, 152, 115, 0.2)",
                        border:
                          featuredAuction.status === "live"
                            ? "1px solid rgba(114, 198, 166, 0.45)"
                            : "1px solid rgba(182, 152, 115, 0.45)",
                        color: "var(--color-ivory)",
                      }}
                    >
                      {countdownLabel}
                    </span>
                  )}
                </div>

                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(22px, 2.5vw, 28px)",
                    fontWeight: 600,
                    color: "var(--color-ivory)",
                    lineHeight: 1.2,
                  }}
                >
                  {featuredAuction
                    ? featuredAuction.title
                    : loadingAuctions
                      ? "Đang đồng bộ phiên đấu giá nổi bật..."
                      : "Chưa có phiên đấu giá đang mở"}
                </h2>

                {featuredAuction && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "14px",
                      fontSize: 13,
                      color: "var(--color-sand)",
                    }}
                  >
                    <span>
                      {featuredAuction.current_bid_minor !== null
                        ? "Giá hiện tại: "
                        : "Giá khởi điểm: "}
                      <strong style={{ color: "var(--color-ivory)" }}>
                        {formatVnd(getEffectivePriceMinor(featuredAuction))}
                      </strong>
                    </span>
                    <span>
                      Lượt bid:{" "}
                      <strong style={{ color: "var(--color-champagne)" }}>
                        {featuredAuction.bid_count}
                      </strong>
                    </span>
                    <span>
                      Người bán:{" "}
                      <strong style={{ color: "var(--color-ivory)" }}>
                        {featuredAuction.seller_name || "Market Creator C2C"}
                      </strong>
                    </span>
                    <span>
                      Tình trạng:{" "}
                      <strong style={{ color: "var(--color-ivory)" }}>
                        {featuredAuction.condition_code}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {/* 4-Cell Countdown: Ngày | Giờ | Phút | Giây */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: "10px",
                }}
                aria-label="Đồng hồ đếm ngược phiên đấu giá"
              >
                {[
                  { label: "Ngày", value: countdown.days },
                  { label: "Giờ", value: countdown.hours },
                  { label: "Phút", value: countdown.minutes },
                  { label: "Giây", value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    style={{
                      padding: "14px 6px",
                      borderRadius: "var(--radius-md)",
                      background: "rgba(250, 247, 242, 0.05)",
                      border: "1px solid rgba(182, 152, 115, 0.3)",
                      textAlign: "center",
                    }}
                  >
                    <div
                      className="h2h-serif"
                      style={{
                        fontSize: "clamp(24px, 3vw, 34px)",
                        fontWeight: 600,
                        lineHeight: 1.05,
                        color: "var(--color-ivory)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {unit.value}
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 10,
                        fontWeight: 600,
                        letterSpacing: "0.14em",
                        textTransform: "uppercase",
                        color: "var(--color-champagne)",
                      }}
                    >
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* CTA */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  alignItems: "center",
                }}
              >
                {featuredAuction ? (
                  <LuxuryButtonMotion>
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-champagne"
                      onClick={() =>
                        void openAuctionDetail(
                          featuredAuction.auction_session_id
                        )
                      }
                    >
                      Vào Phòng Đấu Giá →
                    </button>
                  </LuxuryButtonMotion>
                ) : (
                  <a href="#auction-lots" className="h2h-btn h2h-btn-outline">
                    Xem danh sách lô →
                  </a>
                )}
              </div>
            </div>
          </EditorialReveal>
        </div>
      </div>

      {/* Lower Block: Search, Filter, Sort & C2C Lots Grid */}
      <div
        id="auction-lots"
        className="h2h-section h2h-section-cream"
        style={{ borderBottom: "1px solid rgba(215, 200, 180, 0.85)" }}
      >
        <div className="h2h-container">
          <div className="h2h-section-header">
            <div>
              <span className="h2h-eyebrow">
                C2C MARKET CREATOR · LÔ ĐẤU GIÁ KIỂM ĐỊNH
              </span>
              <h2 className="h2h-section-title">Các Lô Đấu Giá Tuyển Chọn</h2>
              <p className="h2h-section-subtitle">
                Tìm kiếm vật phẩm hoặc người bán C2C, đối chiếu khuyết điểm công
                khai và tham gia đặt giá trực tiếp theo bước giá tối thiểu.
              </p>
            </div>

            <button
              type="button"
              className="h2h-btn h2h-btn-outline"
              onClick={() => void refreshAuctions()}
              disabled={loadingAuctions}
            >
              {loadingAuctions ? "Đang đồng bộ..." : "Làm mới phiên"}
            </button>
          </div>

          {/* Search, Status Filter Tabs & Sort Bar */}
          <div
            style={{
              marginBottom: "var(--space-32)",
              padding: "var(--space-24)",
              borderRadius: "var(--radius-md)",
              background: "var(--color-ivory)",
              border: "1px solid var(--color-sand)",
              display: "grid",
              gap: "var(--space-16)",
            }}
          >
            {/* Row 1: Search Input + Sort Select */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  position: "relative",
                  flex: "1 1 280px",
                  minWidth: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 13,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--color-taupe)",
                    display: "inline-flex",
                    pointerEvents: "none",
                  }}
                >
                  <SearchIcon />
                </span>
                <input
                  type="search"
                  className="h2h-input"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Tìm theo tên vật phẩm, người bán C2C (seller)..."
                  aria-label="Tìm kiếm lô đấu giá theo tên vật phẩm hoặc người bán"
                  style={{
                    paddingLeft: 38,
                    paddingRight: searchText ? 68 : 14,
                  }}
                />
                {searchText && (
                  <button
                    type="button"
                    className="h2h-text-action"
                    onClick={() => setSearchText("")}
                    style={{
                      position: "absolute",
                      right: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                    }}
                  >
                    Xóa
                  </button>
                )}
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flex: "0 1 260px",
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--color-taupe)",
                    whiteSpace: "nowrap",
                  }}
                >
                  Sắp xếp:
                </span>
                <select
                  className="h2h-select"
                  value={lotSort}
                  onChange={(event) =>
                    setLotSort(event.target.value as LotSort)
                  }
                  aria-label="Sắp xếp phiên đấu giá"
                >
                  <option value="ending_soon">Sắp kết thúc</option>
                  <option value="price_asc">Giá thấp → cao</option>
                  <option value="price_desc">Giá cao → thấp</option>
                  <option value="most_bids">Nhiều lượt bid nhất</option>
                </select>
              </label>
            </div>

            {/* Row 2: Status Filter Tabs + Result Count */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <div
                className="h2h-pill-row"
                role="tablist"
                aria-label="Lọc trạng thái đấu giá"
              >
                {(
                  [
                    {
                      id: "all",
                      label: `Tất cả phiên (${filterCounts.all})`,
                    },
                    {
                      id: "live",
                      label: `Đang diễn ra (Live) (${filterCounts.live})`,
                    },
                    {
                      id: "scheduled",
                      label: `Sắp mở (Scheduled) (${filterCounts.scheduled})`,
                    },
                    {
                      id: "ended",
                      label: `Đã kết thúc (${filterCounts.ended})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={lotFilter === tab.id}
                    className={`h2h-pill ${
                      lotFilter === tab.id ? "h2h-pill-active" : ""
                    }`}
                    onClick={() => setLotFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  fontSize: 12,
                  color: "var(--color-taupe)",
                }}
              >
                <span>
                  Hiển thị{" "}
                  <strong style={{ color: "var(--color-obsidian)" }}>
                    {filteredLots.length}
                  </strong>{" "}
                  / {auctions.length} phiên
                </span>
                {hasActiveCriteria && (
                  <button
                    type="button"
                    className="h2h-text-action"
                    onClick={() => {
                      setLotFilter("all");
                      setLotSort("ending_soon");
                      setSearchText("");
                    }}
                  >
                    Đặt lại bộ lọc
                  </button>
                )}
              </div>
            </div>
          </div>

          {loadingAuctions && auctions.length === 0 ? (
            <div className="h2h-grid-3">
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="h2h-card"
                  style={{ minHeight: 380, opacity: 0.6 }}
                >
                  <div
                    style={{
                      aspectRatio: "4 / 3",
                      background: "var(--color-sand)",
                    }}
                  />
                  <div className="h2h-card-body">
                    <span className="h2h-eyebrow">Đang tải lô đấu giá...</span>
                    <div
                      style={{
                        height: 22,
                        width: "75%",
                        borderRadius: 6,
                        background: "var(--color-sand)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredLots.length === 0 ? (
            <div className="h2h-empty-state">
              <p style={{ margin: "0 0 12px" }}>
                {auctions.length === 0
                  ? "Hiện chưa có phiên đấu giá nào trong danh mục."
                  : "Không tìm thấy lô đấu giá nào khớp với từ khóa hoặc bộ lọc hiện tại."}
              </p>
              {auctions.length > 0 && hasActiveCriteria && (
                <button
                  type="button"
                  className="h2h-btn h2h-btn-outline"
                  onClick={() => {
                    setLotFilter("all");
                    setLotSort("ending_soon");
                    setSearchText("");
                  }}
                >
                  Hiển thị tất cả phiên
                </button>
              )}
            </div>
          ) : (
            <div className="h2h-grid-3">
              {filteredLots.map((lot) => (
                <AuctionLotCard
                  key={lot.auction_session_id}
                  lot={lot}
                  wishlisted={isWishlisted(lot.auction_session_id)}
                  onToggleWishlist={() =>
                    toggleWishlist(lot.auction_session_id, lot.title)
                  }
                  onOpenDetail={() =>
                    void openAuctionDetail(lot.auction_session_id)
                  }
                  nowMs={effectiveNowMs}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <AuctionRoomSection />

    </section>
  );
}

export function AuctionDetailModal() {
  const {
    selectedAuctionId,
    auctionDetail,
    loadingAuctionDetail,
    openAuctionDetail,
    closeAuctionDetail,
    refreshAuctions,
    token,
    user,
    setAuthModalOpen,
    notify,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const [bidAmountInput, setBidAmountInput] = useState<string | null>(null);
  const [bidBusy, setBidBusy] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);
  const [settleBusy, setSettleBusy] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [lastUserBidBySession, setLastUserBidBySession] = useState<
    Record<string, UserBidRecord>
  >({});

  const { mounted, nowMs } = useSecondTicker();
  const effectiveNowMs = mounted ? nowMs : null;
  const prefersReduced = useReducedMotion();

  const isModeratorOrAdmin = Boolean(
    user?.roles?.some((role) => role === "MODERATOR" || role === "ADMIN")
  );

  const effectiveBidAmount =
    bidAmountInput ?? String(auctionDetail?.minimum_bid_minor ?? "");

  const media = useMemo(() => {
    if (!auctionDetail) return null;
    return resolveAuctionMedia({
      title: auctionDetail.title,
      description: auctionDetail.description,
      conditionCode: auctionDetail.condition_code,
      includedItems: auctionDetail.included_items,
    });
  }, [auctionDetail]);

  const sortedHistory = useMemo(() => {
    if (!auctionDetail) return [];
    return [...auctionDetail.bid_history].sort((a, b) => {
      if (b.sequence_number !== a.sequence_number) {
        return b.sequence_number - a.sequence_number;
      }
      return b.amount_minor - a.amount_minor;
    });
  }, [auctionDetail]);

  const topBid = useMemo(
    () => (auctionDetail ? getTopBid(auctionDetail.bid_history) : null),
    [auctionDetail]
  );

  const userBidRecord =
    auctionDetail && user
      ? lastUserBidBySession[auctionDetail.auction_session_id]
      : undefined;

  const hasMatchingUserBid =
    Boolean(userBidRecord) &&
    Boolean(user) &&
    userBidRecord?.userId === user?.user_id;

  const userBidState: "winning" | "outbid" | "open" | "closed" = useMemo(() => {
    if (!auctionDetail) return "open";
    if (hasMatchingUserBid && userBidRecord && topBid) {
      if (topBid.bid_id === userBidRecord.bidId) {
        return "winning";
      }
      return "outbid";
    }
    if (auctionDetail.status === "live") return "open";
    return "closed";
  }, [auctionDetail, hasMatchingUserBid, topBid, userBidRecord]);

  const countdownTarget =
    auctionDetail?.status === "live"
      ? auctionDetail.ends_at
      : auctionDetail?.status === "scheduled"
        ? auctionDetail.starts_at
        : null;
  const countdown = computeCountdown(countdownTarget, effectiveNowMs);

  function handleClose() {
    setBidAmountInput(null);
    setBidError(null);
    setSelectedImageIdx(0);
    closeAuctionDetail();
  }

  function bumpBidAmount(multiplier: number) {
    if (!auctionDetail) return;
    const minBid = auctionDetail.minimum_bid_minor;
    const increment = Math.max(
      auctionDetail.minimum_increment_minor || 10000,
      1000
    );
    const parsed = Number(effectiveBidAmount);
    const base =
      Number.isFinite(parsed) && parsed >= minBid ? parsed : minBid;
    setBidAmountInput(String(base + increment * multiplier));
    setBidError(null);
  }

  async function handlePlaceBid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAuctionId || !auctionDetail) return;

    if (!user || !token) {
      setAuthModalOpen(true);
      notify("info", "Đăng nhập / Đăng ký để gửi lệnh đặt giá trực tiếp.");
      return;
    }

    const numericAmount = Number(effectiveBidAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      const msg = "Vui lòng nhập số tiền đặt giá hợp lệ.";
      setBidError(msg);
      notify("error", msg);
      return;
    }

    if (numericAmount < auctionDetail.minimum_bid_minor) {
      const msg = `Giá đặt tối thiểu tiếp theo là ${formatVnd(
        auctionDetail.minimum_bid_minor
      )}.`;
      setBidError(msg);
      notify("error", msg);
      return;
    }

    setBidError(null);
    setBidBusy(true);
    try {
      const res = await placeAuctionBid(token, selectedAuctionId, {
        amount_minor: numericAmount,
        idempotency_key: crypto.randomUUID(),
      });

      setLastUserBidBySession((prev) => ({
        ...prev,
        [selectedAuctionId]: {
          bidId: res.bid_id,
          amountMinor: res.amount_minor,
          userId: user.user_id,
        },
      }));
      setBidAmountInput(null);
      notify(
        "success",
        `Đã ghi nhận mức giá ${formatVnd(res.amount_minor)} thành công.`
      );
      await Promise.all([
        openAuctionDetail(selectedAuctionId),
        refreshAuctions(),
      ]);
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Đặt giá thất bại";
      setBidError(message);
      notify("error", message);
    } finally {
      setBidBusy(false);
    }
  }

  async function handleSettleSession() {
    if (!token || !auctionDetail) return;
    setSettleBusy(true);
    try {
      const res = await settleAuction(token, auctionDetail.auction_session_id);
      if (res.winner_user_id || res.auction_order_id) {
        notify(
          "success",
          `Đã chốt phiên đấu giá thành công (Đơn ${res.auction_order_id || "đã tạo"}).`
        );
      } else {
        notify(
          "info",
          `Đã chốt phiên đấu giá (${res.status || "ended_no_bids"}).`
        );
      }
      await Promise.all([
        openAuctionDetail(auctionDetail.auction_session_id),
        refreshAuctions(),
      ]);
    } catch (reason) {
      notify(
        "error",
        reason instanceof Error
          ? reason.message
          : "Không thể chốt phiên đấu giá"
      );
    } finally {
      setSettleBusy(false);
    }
  }

  const activeMedia =
    media?.gallery[selectedImageIdx] ?? media?.primary ?? null;

  const displayCurrentBid = auctionDetail
    ? auctionDetail.current_bid_minor ?? auctionDetail.starting_bid_minor
    : 0;

  const pulseKey = auctionDetail
    ? `${auctionDetail.auction_session_id}:${displayCurrentBid}:${auctionDetail.bid_history.length}:${topBid?.bid_id ?? "none"}`
    : "empty";

  const statusMeta = auctionDetail
    ? getStatusMeta(auctionDetail.status)
    : null;

  const parsedPreviewAmount = Number(effectiveBidAmount);

  return (
    <AnimatedModal
      open={Boolean(selectedAuctionId)}
      onClose={handleClose}
      className="h2h-modal-card h2h-modal-card-wide"
      ariaLabel="Chi tiết phiên đấu giá C2C"
    >
      <div className="h2h-modal-header">
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <span className="h2h-eyebrow">THE AUCTION HOUSE · KIỂM ĐỊNH C2C</span>
            {statusMeta && (
              <span className={statusMeta.badgeClass}>
                {statusMeta.detailLabel}
              </span>
            )}
          </div>
          <h2 className="h2h-modal-title">
            {auctionDetail?.title || "Đang tải chi tiết phiên đấu giá..."}
          </h2>
        </div>

        <button
          type="button"
          className="h2h-close-btn"
          onClick={handleClose}
          aria-label="Đóng chi tiết đấu giá"
        >
          ×
        </button>
      </div>

      {loadingAuctionDetail && !auctionDetail ? (
        <div className="h2h-empty-state" style={{ marginTop: "var(--space-24)" }}>
          Đang tải hồ sơ kiểm định và lịch sử đặt giá...
        </div>
      ) : auctionDetail ? (
        <div
          style={{
            marginTop: "var(--space-24)",
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
            gap: "var(--space-24)",
            alignItems: "start",
          }}
        >
          {/* Left Column: Media + C2C Inspection Dossier */}
          <div style={{ display: "grid", gap: "var(--space-16)" }}>
            <div
              style={{
                position: "relative",
                width: "100%",
                aspectRatio: "4 / 3",
                borderRadius: "var(--radius-md)",
                overflow: "hidden",
                border: "1px solid var(--color-sand)",
                background: "var(--color-obsidian)",
              }}
            >
              {activeMedia && (
                <Image
                  src={activeMedia.src}
                  alt={activeMedia.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 420px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              )}

              <button
                type="button"
                onClick={() =>
                  toggleWishlist(
                    auctionDetail.auction_session_id,
                    auctionDetail.title
                  )
                }
                aria-label={
                  isWishlisted(auctionDetail.auction_session_id)
                    ? `Bỏ yêu thích ${auctionDetail.title}`
                    : `Lưu ${auctionDetail.title} vào yêu thích`
                }
                aria-pressed={isWishlisted(auctionDetail.auction_session_id)}
                style={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  zIndex: 2,
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "1px solid rgba(215, 200, 180, 0.9)",
                  background: "rgba(250, 247, 242, 0.94)",
                  color: isWishlisted(auctionDetail.auction_session_id)
                    ? "var(--status-danger)"
                    : "var(--color-obsidian)",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <HeartIcon
                  filled={isWishlisted(auctionDetail.auction_session_id)}
                />
              </button>
            </div>

            {media && media.gallery.length > 1 && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {media.gallery.map((asset, idx) => (
                  <button
                    key={`${asset.src}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    aria-label={`Xem ảnh ${idx + 1}`}
                    style={{
                      position: "relative",
                      width: 68,
                      height: 52,
                      borderRadius: "var(--radius-sm)",
                      overflow: "hidden",
                      padding: 0,
                      border:
                        selectedImageIdx === idx
                          ? "2px solid var(--color-champagne)"
                          : "1px solid var(--color-sand)",
                      cursor: "pointer",
                      background: "var(--color-obsidian)",
                    }}
                  >
                    <Image
                      src={asset.src}
                      alt={asset.alt}
                      fill
                      sizes="80px"
                      quality={75}
                      style={{ objectFit: "cover" }}
                    />
                  </button>
                ))}
              </div>
            )}

            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.7,
                color: "var(--color-deep-brown)",
              }}
            >
              {auctionDetail.description}
            </p>

            {/* C2C Inspection Dossier */}
            <div
              style={{
                padding: "var(--space-16)",
                borderRadius: "var(--radius-md)",
                background: "var(--color-warm-cream)",
                border: "1px solid var(--color-sand)",
                display: "grid",
                gap: 10,
                fontSize: 13,
              }}
            >
              <span className="h2h-eyebrow">HỒ SƠ KIỂM ĐỊNH C2C</span>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(96px, 126px) minmax(0, 1fr)",
                  gap: "8px 12px",
                }}
              >
                <span style={{ color: "var(--color-taupe)" }}>Người bán</span>
                <strong>
                  {auctionDetail.seller_name || "Market Creator C2C"}
                </strong>

                <span style={{ color: "var(--color-taupe)" }}>Tình trạng</span>
                <strong>{auctionDetail.condition_code}</strong>

                <span style={{ color: "var(--color-taupe)" }}>Khuyết điểm</span>
                <span>
                  {auctionDetail.defects_disclosure ||
                    "Không ghi nhận khuyết điểm đáng kể"}
                </span>

                <span style={{ color: "var(--color-taupe)" }}>Phụ kiện</span>
                <span>
                  {auctionDetail.included_items || "Theo mô tả lô đấu giá"}
                </span>

                <span style={{ color: "var(--color-taupe)" }}>Nguồn gốc</span>
                <span>
                  {auctionDetail.provenance_note ||
                    "Đã qua kiểm duyệt hồ sơ vật phẩm trước khi lên sàn"}
                </span>

                <span style={{ color: "var(--color-taupe)" }}>Mở phiên</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {formatDateTimeVi(auctionDetail.starts_at, mounted)}
                </span>

                <span style={{ color: "var(--color-taupe)" }}>Kết thúc</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>
                  {formatDateTimeVi(auctionDetail.ends_at, mounted)}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Bid Highlight, Winning/Outbid State, Bid Form & History */}
          <div style={{ display: "grid", gap: "var(--space-16)" }}>
            {/* Bid Status Badge (Winning / Outbid / Open / Closed) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              {userBidState === "winning" ? (
                <span
                  className="h2h-badge"
                  style={{
                    background: "rgba(47, 107, 85, 0.14)",
                    borderColor: "rgba(47, 107, 85, 0.55)",
                    color: "var(--status-success)",
                  }}
                >
                  ● Đang dẫn đầu (Winning)
                </span>
              ) : userBidState === "outbid" ? (
                <span
                  className="h2h-badge"
                  style={{
                    background: "rgba(158, 62, 44, 0.14)",
                    borderColor: "rgba(158, 62, 44, 0.5)",
                    color: "var(--status-danger)",
                  }}
                >
                  ▲ Bị vượt giá (Outbid)
                </span>
              ) : userBidState === "open" ? (
                <span
                  className="h2h-badge"
                  style={{
                    background: "rgba(182, 152, 115, 0.18)",
                    borderColor: "rgba(182, 152, 115, 0.55)",
                    color: "var(--color-deep-brown)",
                  }}
                >
                  ◆ Đang mở đặt giá
                </span>
              ) : (
                <span className="h2h-badge h2h-badge-new">
                  {auctionDetail.status === "scheduled"
                    ? "Sắp mở đặt giá"
                    : "Phiên đã kết thúc"}
                </span>
              )}

              {countdownTarget && (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--color-taupe)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {auctionDetail.status === "scheduled" ? "Mở sau: " : "Còn: "}
                  {countdown.days}d {countdown.hours}h {countdown.minutes}m{" "}
                  {countdown.seconds}s
                </span>
              )}
            </div>

            {userBidState === "outbid" && userBidRecord && (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(158, 62, 44, 0.08)",
                  border: "1px solid rgba(158, 62, 44, 0.3)",
                  color: "var(--status-danger)",
                  fontSize: 13,
                }}
              >
                Mức giá trước đó của bạn (
                <strong>{formatVnd(userBidRecord.amountMinor)}</strong>) đã bị
                vượt qua. Đặt mức tối thiểu{" "}
                <strong>{formatVnd(auctionDetail.minimum_bid_minor)}</strong> để
                lấy lại vị trí dẫn đầu.
              </div>
            )}

            {/* Current Price Box with BidHighlightPulse (~240-300ms highlight) */}
            <BidHighlightPulse pulseKey={pulseKey}>
              <div
                style={{
                  padding: "20px 22px",
                  borderRadius: "var(--radius-md)",
                  background:
                    "linear-gradient(150deg, var(--color-obsidian) 0%, var(--color-deep-brown) 100%)",
                  color: "var(--color-ivory)",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  boxShadow: "0 14px 32px rgba(20, 17, 15, 0.22)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: "var(--color-champagne)",
                    }}
                  >
                    {auctionDetail.current_bid_minor !== null
                      ? "GIÁ ĐẶT CAO NHẤT HIỆN TẠI"
                      : "GIÁ KHỞI ĐIỂM"}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      color: "var(--color-sand)",
                    }}
                  >
                    {auctionDetail.bid_history.length} lượt đặt giá
                  </span>
                </div>

                <div
                  className="h2h-serif"
                  style={{
                    fontSize: "clamp(26px, 3vw, 34px)",
                    fontWeight: 700,
                    lineHeight: 1.1,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatVnd(displayCurrentBid)}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    paddingTop: 10,
                    borderTop: "1px solid rgba(182, 152, 115, 0.25)",
                    fontSize: 12,
                    color: "var(--color-sand)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <span>
                    Bước giá:{" "}
                    <strong style={{ color: "var(--color-champagne)" }}>
                      +{formatVnd(auctionDetail.minimum_increment_minor)}
                    </strong>
                  </span>
                  <span>
                    Tối thiểu kế tiếp:{" "}
                    <strong style={{ color: "var(--color-ivory)" }}>
                      {formatVnd(auctionDetail.minimum_bid_minor)}
                    </strong>
                  </span>
                </div>
              </div>
            </BidHighlightPulse>

            {/* Bid Form with Direction 2 Auth Gate */}
            {!user || !token ? (
              <div
                style={{
                  padding: "var(--space-16)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--color-sand)",
                  background: "var(--color-warm-cream)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <div style={{ fontSize: 14, color: "var(--color-deep-brown)" }}>
                  Đăng nhập / Đăng ký để gửi lệnh đặt giá trực tiếp
                </div>
                <button
                  type="button"
                  className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                  onClick={() => setAuthModalOpen(true)}
                >
                  Đăng nhập / Đăng ký để đặt giá
                </button>
              </div>
            ) : (
              <form
                onSubmit={(event) => void handlePlaceBid(event)}
                style={{
                  padding: "var(--space-16)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--color-sand)",
                  background: "#ffffff",
                  display: "grid",
                  gap: 12,
                }}
              >
                <label className="h2h-field">
                  <span className="h2h-field-label">
                    Số tiền đặt giá (VND · Tối thiểu{" "}
                    {formatVnd(auctionDetail.minimum_bid_minor)})
                  </span>
                  <input
                    className="h2h-input"
                    type="number"
                    inputMode="numeric"
                    min={auctionDetail.minimum_bid_minor}
                    step={auctionDetail.minimum_increment_minor || 10000}
                    value={effectiveBidAmount}
                    onChange={(event) => {
                      setBidAmountInput(event.target.value);
                      setBidError(null);
                    }}
                    disabled={auctionDetail.status !== "live" || bidBusy}
                    required
                  />
                </label>

                {Number.isFinite(parsedPreviewAmount) &&
                  parsedPreviewAmount > 0 && (
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--color-taupe)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      Mức đặt dự kiến:{" "}
                      <strong style={{ color: "var(--color-obsidian)" }}>
                        {formatVnd(parsedPreviewAmount)}
                      </strong>
                    </div>
                  )}

                {/* Quick Increment Buttons */}
                <div className="h2h-pill-row">
                  <button
                    type="button"
                    className="h2h-pill"
                    onClick={() => bumpBidAmount(1)}
                    disabled={auctionDetail.status !== "live" || bidBusy}
                  >
                    +1x bước giá
                  </button>
                  <button
                    type="button"
                    className="h2h-pill"
                    onClick={() => bumpBidAmount(2)}
                    disabled={auctionDetail.status !== "live" || bidBusy}
                  >
                    +2x bước giá
                  </button>
                  {bidAmountInput !== null && (
                    <button
                      type="button"
                      className="h2h-pill"
                      onClick={() => {
                        setBidAmountInput(null);
                        setBidError(null);
                      }}
                      disabled={auctionDetail.status !== "live" || bidBusy}
                    >
                      Mức tối thiểu
                    </button>
                  )}
                </div>

                {bidError && (
                  <div
                    role="alert"
                    style={{
                      fontSize: 13,
                      color: "var(--status-danger)",
                      fontWeight: 500,
                    }}
                  >
                    {bidError}
                  </div>
                )}

                <button
                  type="submit"
                  className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                  disabled={bidBusy || auctionDetail.status !== "live"}
                >
                  {bidBusy
                    ? "Đang gửi lệnh đặt giá..."
                    : auctionDetail.status === "live"
                      ? "Xác nhận đặt giá ngay"
                      : auctionDetail.status === "scheduled"
                        ? "Phiên chưa mở đặt giá"
                        : "Phiên đấu giá đã kết thúc"}
                </button>
              </form>
            )}

            {/* Moderator / Admin Settle Control */}
            {isModeratorOrAdmin && !isEndedStatus(auctionDetail.status) && (
              <div
                style={{
                  padding: "12px 16px",
                  borderRadius: "var(--radius-md)",
                  border: "1px dashed var(--color-champagne)",
                  background: "rgba(182, 152, 115, 0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: 12, color: "var(--color-deep-brown)" }}>
                  <strong>Quyền điều phối (Moderator/Admin)</strong>
                  <div>Chốt phiên và xác định người thắng cuộc.</div>
                </div>
                <button
                  type="button"
                  className="h2h-btn h2h-btn-champagne"
                  onClick={() => void handleSettleSession()}
                  disabled={settleBusy}
                >
                  {settleBusy ? "Đang chốt phiên..." : "Chốt phiên đấu giá"}
                </button>
              </div>
            )}

            {/* Bid History */}
            <div
              style={{
                padding: "var(--space-16)",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--color-sand)",
                background: "var(--color-warm-cream)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <span className="h2h-eyebrow">LỊCH SỬ ĐẶT GIÁ</span>
                <span style={{ fontSize: 12, color: "var(--color-taupe)" }}>
                  {sortedHistory.length} lệnh hợp lệ
                </span>
              </div>

              {sortedHistory.length === 0 ? (
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "var(--color-taupe)",
                  }}
                >
                  Chưa có lượt đặt giá nào. Hãy là người mở giá đầu tiên.
                </p>
              ) : (
                <div
                  style={{
                    maxHeight: 240,
                    overflowY: "auto",
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <AnimatePresence initial={false}>
                    {sortedHistory.map((bid, index) => {
                      const isTop = index === 0;
                      const isMine =
                        hasMatchingUserBid &&
                        userBidRecord?.bidId === bid.bid_id;
                      return (
                        <motion.div
                          key={bid.bid_id}
                          initial={
                            prefersReduced
                              ? { opacity: 1, y: 0 }
                              : { opacity: 0, y: 6 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          transition={
                            prefersReduced
                              ? REDUCED_TRANSITION
                              : MOTION_TRANSITION.productCardHover
                          }
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            padding: "10px 12px",
                            borderRadius: "var(--radius-sm)",
                            background: isTop
                              ? "#ffffff"
                              : "rgba(250, 247, 242, 0.72)",
                            border: isTop
                              ? "1px solid var(--color-champagne)"
                              : "1px solid rgba(215, 200, 180, 0.65)",
                            fontSize: 13,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 700,
                                color: "var(--color-taupe)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              #{bid.sequence_number}
                            </span>
                            <strong
                              style={{
                                color: "var(--color-obsidian)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {formatVnd(bid.amount_minor)}
                            </strong>
                            {isTop && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.06em",
                                  padding: "2px 7px",
                                  borderRadius: "var(--radius-pill)",
                                  background: "rgba(182, 152, 115, 0.2)",
                                  color: "var(--color-deep-brown)",
                                }}
                              >
                                Cao nhất
                              </span>
                            )}
                            {isMine && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.06em",
                                  padding: "2px 7px",
                                  borderRadius: "var(--radius-pill)",
                                  background: "rgba(47, 107, 85, 0.14)",
                                  color: "var(--status-success)",
                                }}
                              >
                                Của bạn
                              </span>
                            )}
                          </div>

                          <span
                            style={{
                              fontSize: 11,
                              color: "var(--color-taupe)",
                              fontVariantNumeric: "tabular-nums",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatDateTimeVi(bid.accepted_at, mounted)}
                          </span>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AnimatedModal>
  );
}
