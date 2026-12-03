"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AnimatedDrawer,
  AnimatedModal,
  CollectibleCardMotion,
  EditorialReveal,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { formatVnd } from "@/lib/api";
import {
  resolveAuctionMedia,
  resolveBlindboxMedia,
  SITE_MEDIA,
  type ProductMediaSet,
} from "@/lib/catalog-media";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";
import type {
  AuctionSummary,
  BlindboxProduct,
  BlindboxSku,
  CategoryItem,
} from "@/lib/types";

type MarketplaceStatusKind = "limited" | "live" | "sold" | "new";

type MarketplaceItem =
  | {
      id: string;
      wishlistId: string;
      kind: "blindbox";
      title: string;
      subtitle: string;
      description: string;
      priceMinor: number;
      inStock: boolean;
      stockCount: number;
      badgeKind: MarketplaceStatusKind;
      badgeLabel: string;
      eyebrow: string;
      media: ProductMediaSet;
      product: BlindboxProduct;
      sku: BlindboxSku;
      searchableText: string;
    }
  | {
      id: string;
      wishlistId: string;
      kind: "auction";
      title: string;
      subtitle: string;
      description: string;
      priceMinor: number;
      inStock: boolean;
      stockCount: number;
      badgeKind: MarketplaceStatusKind;
      badgeLabel: string;
      eyebrow: string;
      media: ProductMediaSet;
      auction: AuctionSummary;
      searchableText: string;
    };

type PriceRangeFilter = "all" | "under_250" | "250_to_500" | "over_500";
type ChannelFilter = "all" | "blindbox" | "auction";
type AvailabilityFilter = "all" | "available" | "sold";
type SortOrder = "featured" | "price_asc" | "price_desc";

function getBadgeClassName(kind: MarketplaceStatusKind): string {
  switch (kind) {
    case "limited":
      return "h2h-badge h2h-badge-limited";
    case "live":
      return "h2h-badge h2h-badge-live";
    case "sold":
      return "h2h-badge h2h-badge-sold";
    case "new":
    default:
      return "h2h-badge h2h-badge-new";
  }
}

function matchesCategoryFilter(
  item: MarketplaceItem,
  category: CategoryItem
): boolean {
  const slug = category.slug.toLowerCase();
  const name = category.name.toLowerCase();

  if (slug.includes("blindbox") || name.includes("blindbox")) {
    return (
      item.kind === "blindbox" ||
      item.searchableText.includes("blindbox")
    );
  }
  if (
    slug.includes("collectible") ||
    slug.includes("pre-loved") ||
    name.includes("sưu tầm")
  ) {
    return (
      item.kind === "auction" ||
      item.searchableText.includes("collectible") ||
      item.searchableText.includes("sưu tầm")
    );
  }
  return (
    item.searchableText.includes(name) ||
    item.searchableText.includes(slug)
  );
}

function formatDisclosureEntries(
  disclosure: Record<string, unknown> | null
): Array<{ label: string; value: string }> {
  if (!disclosure) return [];
  return Object.entries(disclosure).map(([key, val]) => ({
    label: key.replace(/_/g, " "),
    value:
      typeof val === "string" || typeof val === "number" || typeof val === "boolean"
        ? String(val)
        : JSON.stringify(val),
  }));
}

function MarketplaceCard({
  item,
  wishlisted,
  addingSkuId,
  onToggleWishlist,
  onQuickView,
  onAddToCart,
  onOpenAuction,
}: {
  item: MarketplaceItem;
  wishlisted: boolean;
  addingSkuId: string | null;
  onToggleWishlist: () => void;
  onQuickView: () => void;
  onAddToCart: (product: BlindboxProduct, sku: BlindboxSku) => void;
  onOpenAuction: (sessionId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const prefersReduced = useReducedMotion();
  const hasSecondary = Boolean(item.media.secondary);
  const isAdding =
    item.kind === "blindbox" && addingSkuId === item.sku.id;

  return (
    <CollectibleCardMotion>
      <article
        className="h2h-card"
        style={{ height: "100%" }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Media Area with Smooth Image Crossfade */}
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "1 / 1",
            background: "var(--color-warm-cream)",
            overflow: "hidden",
          }}
        >
          <Image
            src={item.media.primary.src}
            alt={item.media.primary.alt}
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

          {item.media.secondary && (
            <Image
              src={item.media.secondary.src}
              alt={item.media.secondary.alt}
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

          {/* Top Left Status Badge */}
          <div style={{ position: "absolute", top: 12, left: 12, zIndex: 2 }}>
            <span className={getBadgeClassName(item.badgeKind)}>
              {item.badgeLabel}
            </span>
          </div>

          {/* Top Right Wishlist Button */}
          <motion.button
            type="button"
            onClick={onToggleWishlist}
            aria-label={
              wishlisted
                ? `Bỏ yêu thích ${item.title}`
                : `Lưu ${item.title} vào yêu thích`
            }
            aria-pressed={wishlisted}
            whileTap={prefersReduced ? undefined : { scale: 0.82 }}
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
                ? "1px solid #9e3e2c"
                : "1px solid rgba(215, 200, 180, 0.9)",
              background: wishlisted
                ? "#faf7f2"
                : "rgba(250, 247, 242, 0.92)",
              color: wishlisted ? "#9e3e2c" : "var(--color-obsidian)",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(20, 17, 15, 0.12)",
            }}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill={wishlisted ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20.5s-7-4.35-9.2-8.4C1.2 9.15 2.7 5.5 6.3 5.05c2-.25 3.85.75 4.95 2.2.25.32.5.65.75.95.25-.3.5-.63.75-.95 1.1-1.45 2.95-2.45 4.95-2.2 3.6.45 5.1 4.1 3.5 7.05-2.2 4.05-9.2 8.4-9.2 8.4Z" />
            </svg>
          </motion.button>
        </div>

        {/* Card Content */}
        <div className="h2h-card-body">
          <span className="h2h-eyebrow">{item.eyebrow}</span>

          <h3
            className="h2h-serif"
            style={{
              margin: "2px 0 0",
              fontSize: "20px",
              fontWeight: 600,
              lineHeight: 1.25,
              color: "var(--color-obsidian)",
            }}
          >
            {item.title}
          </h3>

          <p
            style={{
              margin: 0,
              fontSize: "13px",
              color: "var(--color-taupe)",
            }}
          >
            {item.subtitle}
          </p>

          <div
            style={{
              marginTop: "auto",
              paddingTop: "12px",
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: "8px",
              borderTop: "1px solid rgba(215, 200, 180, 0.6)",
            }}
          >
            <strong
              style={{
                fontSize: "16px",
                fontWeight: 700,
                color: "var(--color-obsidian)",
              }}
            >
              {formatVnd(item.priceMinor)}
            </strong>
            <span
              style={{
                fontSize: "12px",
                color: item.inStock
                  ? "var(--color-taupe)"
                  : "var(--status-danger)",
                fontWeight: 500,
              }}
            >
              {item.kind === "blindbox"
                ? item.inStock
                  ? `Còn ${item.stockCount}`
                  : "Hết hàng"
                : `${item.auction.bid_count} lượt bid`}
            </span>
          </div>

          <div
            style={{
              marginTop: "8px",
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "8px",
            }}
          >
            <button
              type="button"
              className="h2h-btn h2h-btn-ghost"
              onClick={onQuickView}
              style={{ paddingInline: "14px" }}
            >
              Xem nhanh
            </button>

            {item.kind === "blindbox" ? (
              <button
                type="button"
                className="h2h-btn h2h-btn-champagne"
                disabled={!item.inStock || isAdding}
                onClick={() => onAddToCart(item.product, item.sku)}
              >
                {!item.inStock
                  ? "Hết hàng"
                  : isAdding
                    ? "Đang thêm..."
                    : "Thêm vào giỏ"}
              </button>
            ) : (
              <button
                type="button"
                className="h2h-btn h2h-btn-obsidian"
                onClick={() => onOpenAuction(item.auction.auction_session_id)}
              >
                Đặt giá
              </button>
            )}
          </div>
        </div>
      </article>
    </CollectibleCardMotion>
  );
}

export function MarketplaceSection() {
  const {
    blindboxes,
    auctions,
    categories,
    loadingCatalog,
    loadingAuctions,
    searchQuery,
    setSearchQuery,
    addToCart,
    openAuctionDetail,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const prefersReduced = useReducedMotion();

  const [activePill, setActivePill] = useState<string>("all");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("featured");

  const [addingSkuId, setAddingSkuId] = useState<string | null>(null);
  const [quickViewItem, setQuickViewItem] = useState<MarketplaceItem | null>(
    null
  );
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);

  const allItems = useMemo<MarketplaceItem[]>(() => {
    const blindboxCards: MarketplaceItem[] = blindboxes.flatMap((product) =>
      product.skus.map((sku) => {
        const available = sku.available_quantity ?? 0;
        const inStock = available > 0 && sku.status !== "inactive";
        const badgeKind: MarketplaceStatusKind = !inStock
          ? "sold"
          : available <= 10
            ? "limited"
            : "new";
        const badgeLabel = !inStock
          ? "Sold"
          : available <= 10
            ? "Limited"
            : "New";
        const media = resolveBlindboxMedia({
          slug: product.slug,
          title: product.title,
          seriesName: product.series_name,
          description: product.description,
        });
        const subtitle = [sku.variant_label, sku.sku_code]
          .filter(Boolean)
          .join(" · ");

        return {
          id: `sku:${sku.id}`,
          wishlistId: `blindbox:${sku.id}`,
          kind: "blindbox" as const,
          title: product.title,
          subtitle: subtitle || sku.sku_code,
          description: product.description,
          priceMinor: sku.price_minor,
          inStock,
          stockCount: available,
          badgeKind,
          badgeLabel,
          eyebrow: `BLINDBOX B2C · ${product.seal_condition.toUpperCase()}`,
          media,
          product,
          sku,
          searchableText: [
            product.title,
            product.series_name,
            product.description,
            product.slug,
            sku.sku_code,
            sku.variant_label,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase(),
        };
      })
    );

    const auctionCards: MarketplaceItem[] = auctions.map((auction) => {
      const isEnded =
        auction.status === "ended" ||
        auction.status === "ended_no_bids" ||
        auction.status === "ended_with_winner";
      const isLive = auction.status === "live";
      const badgeKind: MarketplaceStatusKind = isLive
        ? "live"
        : isEnded
          ? "sold"
          : "new";
      const badgeLabel = isLive
        ? "Live Auction"
        : isEnded
          ? "Sold"
          : "New";
      const displayPrice =
        auction.current_bid_minor ?? auction.starting_bid_minor;
      const media = resolveAuctionMedia({
        title: auction.title,
        description: auction.description,
        conditionCode: auction.condition_code,
        includedItems: auction.included_items,
      });

      return {
        id: `auction:${auction.auction_session_id}`,
        wishlistId: `auction:${auction.auction_session_id}`,
        kind: "auction" as const,
        title: auction.title,
        subtitle: auction.seller_name
          ? `Người bán: ${auction.seller_name}`
          : "Sàn đấu giá C2C kiểm định",
        description: auction.description,
        priceMinor: displayPrice,
        inStock: !isEnded,
        stockCount: isEnded ? 0 : 1,
        badgeKind,
        badgeLabel,
        eyebrow: `ĐẤU GIÁ C2C · ${auction.condition_code.toUpperCase()}`,
        media,
        auction,
        searchableText: [
          auction.title,
          auction.description,
          auction.condition_code,
          auction.included_items,
          auction.seller_name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      };
    });

    return [...blindboxCards, ...auctionCards];
  }, [auctions, blindboxes]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = allItems.filter((item) => {
      if (query && !item.searchableText.includes(query)) {
        return false;
      }

      if (activePill === "blindbox" && item.kind !== "blindbox") return false;
      if (activePill === "auction" && item.kind !== "auction") return false;
      if (activePill === "available" && !item.inStock) return false;
      if (activePill.startsWith("cat:")) {
        const catId = activePill.slice(4);
        const category = categories.find((c) => c.id === catId);
        if (category && !matchesCategoryFilter(item, category)) {
          return false;
        }
      }

      if (channelFilter !== "all" && item.kind !== channelFilter) {
        return false;
      }

      if (availabilityFilter === "available" && !item.inStock) return false;
      if (availabilityFilter === "sold" && item.inStock) return false;

      if (priceFilter === "under_250" && item.priceMinor >= 250000) return false;
      if (
        priceFilter === "250_to_500" &&
        (item.priceMinor < 250000 || item.priceMinor > 500000)
      ) {
        return false;
      }
      if (priceFilter === "over_500" && item.priceMinor <= 500000) return false;

      return true;
    });

    if (sortOrder === "price_asc") {
      return [...filtered].sort((a, b) => a.priceMinor - b.priceMinor);
    }
    if (sortOrder === "price_desc") {
      return [...filtered].sort((a, b) => b.priceMinor - a.priceMinor);
    }
    return filtered;
  }, [
    activePill,
    allItems,
    availabilityFilter,
    categories,
    channelFilter,
    priceFilter,
    searchQuery,
    sortOrder,
  ]);

  const activeDrawerFilterCount =
    (channelFilter !== "all" ? 1 : 0) +
    (priceFilter !== "all" ? 1 : 0) +
    (availabilityFilter !== "all" ? 1 : 0) +
    (sortOrder !== "featured" ? 1 : 0);

  function resetAllFilters() {
    setActivePill("all");
    setChannelFilter("all");
    setPriceFilter("all");
    setAvailabilityFilter("all");
    setSortOrder("featured");
    setSearchQuery("");
  }

  function openQuickView(item: MarketplaceItem) {
    setActiveGalleryIdx(0);
    setQuickViewItem(item);
  }

  async function handleAddToCart(product: BlindboxProduct, sku: BlindboxSku) {
    setAddingSkuId(sku.id);
    try {
      await addToCart(product, sku);
    } finally {
      setAddingSkuId((current) => (current === sku.id ? null : current));
    }
  }

  const isLoading = loadingCatalog && loadingAuctions && allItems.length === 0;

  return (
    <section
      id="marketplace"
      className="h2h-section h2h-section-ivory"
      aria-label="Marketplace Hype2Hand"
    >
      <div className="h2h-container">
        {/* Banner "Khám phá Phiên bản Tuyển chọn" + Live Search */}
        <EditorialReveal>
          <div
            style={{
              borderRadius: "18px",
              border: "1px solid var(--color-sand)",
              background:
                "linear-gradient(135deg, var(--color-warm-cream) 0%, #eae0cf 100%)",
              padding: "clamp(24px, 4vw, 44px)",
              marginBottom: "var(--space-24)",
            }}
          >
            <div
              className="h2h-grid-2"
              style={{
                alignItems: "center",
                gap: "clamp(20px, 4vw, 48px)",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <span className="h2h-eyebrow">
                  02. MARKETPLACE · MODERN COMMERCE
                </span>
                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(30px, 4vw, 46px)",
                    fontWeight: 600,
                    lineHeight: 1.08,
                    color: "var(--color-obsidian)",
                  }}
                >
                  Khám phá Phiên bản Tuyển chọn
                </h2>
                <p
                  style={{
                    margin: 0,
                    fontSize: "15px",
                    color: "var(--color-deep-brown)",
                    maxWidth: "480px",
                  }}
                >
                  Tổng hợp Blindbox B2C nguyên seal cùng các lô đấu giá C2C đã
                  qua kiểm định — tìm kiếm trực tiếp và lọc tức thì.
                </p>

                {/* Live Search Bar */}
                <form
                  onSubmit={(event) => event.preventDefault()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginTop: "6px",
                    maxWidth: "480px",
                  }}
                >
                  <div style={{ position: "relative", flex: 1 }}>
                    <input
                      id="marketplace-search"
                      type="search"
                      className="h2h-input"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Tìm kiếm Blindbox, máy ảnh, console..."
                      aria-label="Tìm kiếm sản phẩm trên Marketplace"
                      style={{ paddingRight: searchQuery ? "36px" : "14px" }}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Xóa từ khóa tìm kiếm"
                        style={{
                          position: "absolute",
                          right: 8,
                          top: "50%",
                          transform: "translateY(-50%)",
                          border: 0,
                          background: "transparent",
                          color: "var(--color-taupe)",
                          fontSize: "18px",
                          cursor: "pointer",
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="h2h-btn h2h-btn-obsidian"
                    aria-label="Tìm kiếm"
                    style={{ minWidth: 44, paddingInline: 14 }}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                  </button>
                </form>
              </div>

              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "16 / 10",
                  borderRadius: "14px",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  background: "var(--color-ivory)",
                }}
              >
                <Image
                  src={SITE_MEDIA.collections.sneakers.src}
                  alt={SITE_MEDIA.collections.sneakers.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 45vw"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>
            </div>
          </div>
        </EditorialReveal>

        {/* Filter Pills Strip + Filter Drawer Trigger */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "var(--space-24)",
            paddingBottom: "var(--space-16)",
            borderBottom: "1px solid rgba(215, 200, 180, 0.75)",
          }}
        >
          <div className="h2h-pill-row" role="group" aria-label="Bộ lọc nhanh danh mục">
            <button
              type="button"
              className={`h2h-pill ${activePill === "all" ? "h2h-pill-active" : ""}`}
              onClick={() => setActivePill("all")}
            >
              Tất cả
            </button>

            {categories.map((category) => {
              const key = `cat:${category.id}`;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`h2h-pill ${activePill === key ? "h2h-pill-active" : ""}`}
                  onClick={() => setActivePill(key)}
                >
                  {category.name}
                </button>
              );
            })}

            <button
              type="button"
              className={`h2h-pill ${activePill === "blindbox" ? "h2h-pill-active" : ""}`}
              onClick={() => setActivePill("blindbox")}
            >
              Blindbox B2C
            </button>

            <button
              type="button"
              className={`h2h-pill ${activePill === "auction" ? "h2h-pill-active" : ""}`}
              onClick={() => setActivePill("auction")}
            >
              Đấu giá C2C
            </button>

            <button
              type="button"
              className={`h2h-pill ${activePill === "available" ? "h2h-pill-active" : ""}`}
              onClick={() => setActivePill("available")}
            >
              Còn hàng
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "13px", color: "var(--color-taupe)" }}>
              {filteredItems.length} vật phẩm
            </span>
            <button
              type="button"
              className="h2h-btn h2h-btn-outline"
              onClick={() => setFilterDrawerOpen(true)}
              style={{ minHeight: 38, padding: "7px 14px" }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6h16" />
                <path d="M7 12h10" />
                <path d="M10 18h4" />
              </svg>
              Bộ lọc
              {activeDrawerFilterCount > 0 && (
                <span className="h2h-cart-badge">{activeDrawerFilterCount}</span>
              )}
            </button>
          </div>
        </div>

        {/* 3-Column Product Grid */}
        {isLoading ? (
          <div className="h2h-grid-3" aria-busy="true" aria-label="Đang tải sản phẩm">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h2h-card"
                style={{ minHeight: 420, background: "var(--color-warm-cream)" }}
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h2h-empty-state">
            <p style={{ margin: "0 0 14px", fontSize: "15px" }}>
              Không tìm thấy vật phẩm phù hợp với điều kiện lọc hiện tại.
            </p>
            <button
              type="button"
              className="h2h-btn h2h-btn-obsidian"
              onClick={resetAllFilters}
            >
              Đặt lại bộ lọc
            </button>
          </div>
        ) : (
          <div className="h2h-grid-3">
            {filteredItems.map((item) => (
              <MarketplaceCard
                key={item.id}
                item={item}
                wishlisted={isWishlisted(item.wishlistId)}
                addingSkuId={addingSkuId}
                onToggleWishlist={() =>
                  toggleWishlist(item.wishlistId, item.title)
                }
                onQuickView={() => openQuickView(item)}
                onAddToCart={handleAddToCart}
                onOpenAuction={(sessionId) => void openAuctionDetail(sessionId)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Filter Drawer (AnimatedDrawer) */}
      <AnimatedDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        className="h2h-drawer-panel"
        ariaLabel="Bộ lọc nâng cao Marketplace"
      >
        <div className="h2h-drawer-header">
          <div>
            <span className="h2h-eyebrow">TINH CHỈNH TÌM KIẾM</span>
            <h3 className="h2h-drawer-title">Bộ lọc Marketplace</h3>
          </div>
          <button
            type="button"
            className="h2h-close-btn"
            onClick={() => setFilterDrawerOpen(false)}
            aria-label="Đóng bộ lọc"
          >
            ×
          </button>
        </div>

        <div className="h2h-form-stack">
          <div className="h2h-field">
            <span className="h2h-field-label">Kênh giao dịch</span>
            <div className="h2h-pill-row">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "blindbox", label: "Blindbox B2C" },
                  { id: "auction", label: "Đấu giá C2C" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`h2h-pill ${channelFilter === option.id ? "h2h-pill-active" : ""}`}
                  onClick={() => setChannelFilter(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h2h-field">
            <span className="h2h-field-label">Khoảng giá (VND)</span>
            <div className="h2h-pill-row">
              {(
                [
                  { id: "all", label: "Mọi mức giá" },
                  { id: "under_250", label: "Dưới 250.000đ" },
                  { id: "250_to_500", label: "250.000đ – 500.000đ" },
                  { id: "over_500", label: "Trên 500.000đ" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`h2h-pill ${priceFilter === option.id ? "h2h-pill-active" : ""}`}
                  onClick={() => setPriceFilter(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h2h-field">
            <span className="h2h-field-label">Trạng thái</span>
            <div className="h2h-pill-row">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "available", label: "Còn hàng / Đang diễn ra" },
                  { id: "sold", label: "Hết hàng / Đã kết thúc" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`h2h-pill ${availabilityFilter === option.id ? "h2h-pill-active" : ""}`}
                  onClick={() => setAvailabilityFilter(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <label className="h2h-field">
            <span className="h2h-field-label">Sắp xếp theo</span>
            <select
              className="h2h-select"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            >
              <option value="featured">Tuyển chọn mặc định</option>
              <option value="price_asc">Giá: Thấp đến cao</option>
              <option value="price_desc">Giá: Cao đến thấp</option>
            </select>
          </label>
        </div>

        <div className="h2h-divider" />

        <div style={{ display: "grid", gap: "10px" }}>
          <button
            type="button"
            className="h2h-btn h2h-btn-obsidian h2h-btn-full"
            onClick={() => setFilterDrawerOpen(false)}
          >
            Xem {filteredItems.length} kết quả
          </button>
          <button
            type="button"
            className="h2h-btn h2h-btn-outline h2h-btn-full"
            onClick={resetAllFilters}
          >
            Đặt lại tất cả bộ lọc
          </button>
        </div>
      </AnimatedDrawer>

      {/* Quick View Modal (AnimatedModal centered without translate) */}
      <AnimatedModal
        open={Boolean(quickViewItem)}
        onClose={() => setQuickViewItem(null)}
        className="h2h-modal-card h2h-modal-card-wide"
        ariaLabel={quickViewItem ? `Xem nhanh ${quickViewItem.title}` : "Xem nhanh"}
      >
        {quickViewItem && (
          <div>
            <div className="h2h-modal-header">
              <div>
                <span className="h2h-eyebrow">{quickViewItem.eyebrow}</span>
                <h3 className="h2h-modal-title">{quickViewItem.title}</h3>
                <p className="h2h-modal-subtitle">{quickViewItem.subtitle}</p>
              </div>
              <button
                type="button"
                className="h2h-close-btn"
                onClick={() => setQuickViewItem(null)}
                aria-label="Đóng xem nhanh"
              >
                ×
              </button>
            </div>

            <div
              className="h2h-grid-2"
              style={{ marginTop: "var(--space-24)", alignItems: "start" }}
            >
              {/* Gallery with Smooth Transitions */}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "1 / 1",
                    borderRadius: "12px",
                    overflow: "hidden",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                  }}
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={
                        quickViewItem.media.gallery[activeGalleryIdx]?.src ??
                        quickViewItem.media.primary.src
                      }
                      initial={
                        prefersReduced
                          ? { opacity: 1 }
                          : { opacity: 0, scale: 0.985 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.99 }
                      }
                      transition={
                        prefersReduced
                          ? REDUCED_TRANSITION
                          : MOTION_TRANSITION.productCardHover
                      }
                      style={{ position: "absolute", inset: 0 }}
                    >
                      <Image
                        src={
                          quickViewItem.media.gallery[activeGalleryIdx]?.src ??
                          quickViewItem.media.primary.src
                        }
                        alt={
                          quickViewItem.media.gallery[activeGalleryIdx]?.alt ??
                          quickViewItem.media.primary.alt
                        }
                        fill
                        sizes="(max-width: 768px) 100vw, 400px"
                        quality={85}
                        style={{ objectFit: "cover" }}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                {quickViewItem.media.gallery.length > 1 && (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {quickViewItem.media.gallery.map((asset, idx) => {
                      const active = idx === activeGalleryIdx;
                      return (
                        <button
                          key={`${asset.src}-${idx}`}
                          type="button"
                          onClick={() => setActiveGalleryIdx(idx)}
                          aria-label={`Xem ảnh ${idx + 1}`}
                          aria-pressed={active}
                          style={{
                            position: "relative",
                            width: 64,
                            height: 64,
                            borderRadius: "8px",
                            overflow: "hidden",
                            border: active
                              ? "2px solid var(--color-obsidian)"
                              : "1px solid var(--color-sand)",
                            padding: 0,
                            cursor: "pointer",
                            background: "var(--color-warm-cream)",
                          }}
                        >
                          <Image
                            src={asset.src}
                            alt={asset.alt}
                            fill
                            sizes="64px"
                            quality={75}
                            style={{ objectFit: "cover" }}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail & Disclosure */}
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <span className={getBadgeClassName(quickViewItem.badgeKind)}>
                    {quickViewItem.badgeLabel}
                  </span>
                  <strong
                    className="h2h-serif"
                    style={{ fontSize: "24px", color: "var(--color-obsidian)" }}
                  >
                    {formatVnd(quickViewItem.priceMinor)}
                  </strong>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: "14px",
                    lineHeight: 1.65,
                    color: "var(--color-deep-brown)",
                  }}
                >
                  {quickViewItem.description}
                </p>

                {/* Disclosure / Condition Metadata Box */}
                <div
                  style={{
                    padding: "16px",
                    borderRadius: "12px",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                    display: "grid",
                    gap: "8px",
                    fontSize: "13px",
                  }}
                >
                  <strong
                    style={{
                      fontSize: "11px",
                      letterSpacing: "0.12em",
                      textTransform: "uppercase",
                      color: "var(--color-taupe)",
                    }}
                  >
                    {quickViewItem.kind === "blindbox"
                      ? "Công bố ngẫu nhiên & Seal"
                      : "Hồ sơ tình trạng & Đấu giá"}
                  </strong>

                  {quickViewItem.kind === "blindbox" ? (
                    <>
                      <div>
                        <strong>Tình trạng seal:</strong>{" "}
                        {quickViewItem.product.seal_condition}
                      </div>
                      <div>
                        <strong>Cơ chế:</strong>{" "}
                        {quickViewItem.product.randomness_type}
                      </div>
                      <div>
                        <strong>Trùng lặp:</strong>{" "}
                        {quickViewItem.product.duplicates_possible
                          ? "Có thể trùng mẫu khi mua nhiều hộp"
                          : "Không trùng trong cùng bộ"}
                      </div>
                      <div>
                        <strong>Tồn kho SKU:</strong>{" "}
                        {quickViewItem.stockCount} hộp khả dụng
                      </div>
                      {formatDisclosureEntries(
                        quickViewItem.product.randomness_disclosure
                      ).map((entry) => (
                        <div key={entry.label}>
                          <strong style={{ textTransform: "capitalize" }}>
                            {entry.label}:
                          </strong>{" "}
                          {entry.value}
                        </div>
                      ))}
                    </>
                  ) : (
                    <>
                      <div>
                        <strong>Tình trạng:</strong>{" "}
                        {quickViewItem.auction.condition_code}
                      </div>
                      <div>
                        <strong>Công khai khuyết điểm:</strong>{" "}
                        {quickViewItem.auction.defects_disclosure ||
                          "Không có khuyết điểm đáng kể"}
                      </div>
                      <div>
                        <strong>Phụ kiện đi kèm:</strong>{" "}
                        {quickViewItem.auction.included_items ||
                          "Theo mô tả phiên đấu giá"}
                      </div>
                      <div>
                        <strong>Bid tối thiểu tiếp theo:</strong>{" "}
                        {formatVnd(quickViewItem.auction.minimum_bid_minor)}
                      </div>
                      <div>
                        <strong>Kết thúc:</strong>{" "}
                        {new Date(
                          quickViewItem.auction.ends_at
                        ).toLocaleString("vi-VN")}
                      </div>
                    </>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                    marginTop: "4px",
                  }}
                >
                  <button
                    type="button"
                    className="h2h-btn h2h-btn-outline"
                    onClick={() =>
                      toggleWishlist(
                        quickViewItem.wishlistId,
                        quickViewItem.title
                      )
                    }
                  >
                    {isWishlisted(quickViewItem.wishlistId)
                      ? "♥ Đã yêu thích"
                      : "♡ Lưu yêu thích"}
                  </button>

                  {quickViewItem.kind === "blindbox" ? (
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-champagne"
                      style={{ flex: 1 }}
                      disabled={
                        !quickViewItem.inStock ||
                        addingSkuId === quickViewItem.sku.id
                      }
                      onClick={() => {
                        void handleAddToCart(
                          quickViewItem.product,
                          quickViewItem.sku
                        );
                        setQuickViewItem(null);
                      }}
                    >
                      {quickViewItem.inStock
                        ? "Thêm vào giỏ hàng"
                        : "Hết hàng"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-obsidian"
                      style={{ flex: 1 }}
                      onClick={() => {
                        const sessionId =
                          quickViewItem.auction.auction_session_id;
                        setQuickViewItem(null);
                        void openAuctionDetail(sessionId);
                      }}
                    >
                      Đặt giá ngay →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatedModal>
    </section>
  );
}
