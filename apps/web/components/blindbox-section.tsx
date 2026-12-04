"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AnimatedDrawer,
  AnimatedModal,
  CollectibleCardMotion,
  EditorialReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { formatVnd } from "@/lib/api";
import { resolveBlindboxMedia, SITE_MEDIA } from "@/lib/catalog-media";
import { MOTION_EASE, MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";
import type {
  BlindboxProduct,
  BlindboxSku,
  BuyerOrderItem,
  CategoryItem,
} from "@/lib/types";

/* -------------------------------------------------------------------------- */
/* Scoped Responsive Styles (Shopee-style B2C + Playful Premium)              */
/* -------------------------------------------------------------------------- */

const BLINDBOX_SHOP_STYLES = `
.h2h-bb-trust-strip {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(182, 152, 115, 0.35);
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.h2h-bb-trust-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: rgba(250, 247, 242, 0.78);
  border: 1px solid rgba(215, 200, 180, 0.8);
}

.h2h-bb-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background: var(--color-ivory);
  border: 1px solid rgba(182, 152, 115, 0.42);
  box-shadow: 0 10px 28px rgba(44, 35, 28, 0.05);
}

.h2h-bb-search-wrap {
  position: relative;
  flex: 1 1 280px;
  min-width: 220px;
  display: flex;
  align-items: center;
}

.h2h-bb-sort-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.h2h-bb-mobile-filter-btn {
  display: none;
}

.h2h-bb-shop-layout {
  margin-top: 20px;
  display: grid;
  grid-template-columns: 268px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.h2h-bb-sidebar {
  position: sticky;
  top: 96px;
  border-radius: var(--radius-md);
  background: var(--color-ivory);
  border: 1px solid rgba(182, 152, 115, 0.4);
  padding: 18px;
  box-shadow: 0 12px 30px rgba(44, 35, 28, 0.05);
}

.h2h-bb-product-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.h2h-bb-card-media-box {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: linear-gradient(145deg, #f8e8e0 0%, #ede6f5 100%);
  cursor: pointer;
}

.h2h-bb-card-secondary-img {
  opacity: 0;
  transition: opacity 260ms ease;
}

.h2h-bb-card-media-box:hover .h2h-bb-card-secondary-img {
  opacity: 1;
}

.h2h-bb-card-actions {
  margin-top: auto;
  padding-top: 10px;
  display: grid;
  gap: 8px;
}

.h2h-bb-card-buy-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.h2h-bb-quickview-grid {
  margin-top: 20px;
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr);
  gap: 24px;
  align-items: start;
}

@media (max-width: 1180px) {
  .h2h-bb-product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .h2h-bb-trust-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .h2h-bb-shop-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .h2h-bb-sidebar {
    display: none;
  }

  .h2h-bb-mobile-filter-btn {
    display: inline-flex;
  }
}

@media (max-width: 720px) {
  .h2h-bb-quickview-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 580px) {
  .h2h-bb-trust-strip {
    grid-template-columns: minmax(0, 1fr);
  }

  .h2h-bb-product-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .h2h-bb-card-secondary-img {
    transition: none;
  }
}
`;

/* -------------------------------------------------------------------------- */
/* Shared Preview State (allows zero-prop <BlindboxRevealModal /> in shell)   */
/* -------------------------------------------------------------------------- */

let activePreviewProduct: BlindboxProduct | null = null;
const previewListeners = new Set<() => void>();

function subscribePreview(listener: () => void): () => void {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

function getPreviewSnapshot(): BlindboxProduct | null {
  return activePreviewProduct;
}

function getServerPreviewSnapshot(): BlindboxProduct | null {
  return null;
}

function setSharedPreviewProduct(product: BlindboxProduct | null): void {
  activePreviewProduct = product;
  previewListeners.forEach((listener) => listener());
}

const COLLECTED_ORDERS_KEY = "h2h_collected_blindbox_orders";

function persistCollectedOrderId(orderId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COLLECTED_ORDERS_KEY);
    const current = raw ? (JSON.parse(raw) as string[]) : [];
    if (current.includes(orderId)) return current;
    const next = [...current, orderId];
    window.localStorage.setItem(COLLECTED_ORDERS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------------- */
/* Formatting, Filtering & Icons                                              */
/* -------------------------------------------------------------------------- */

type PriceRangeFilter = "all" | "under_200" | "200_to_500" | "over_500";
type SortOption = "popular" | "price_asc" | "price_desc" | "stock_desc";

interface BlindboxCatalogEntry {
  key: string;
  product: BlindboxProduct;
  sku: BlindboxSku | null;
  priceMinor: number;
  availableQty: number;
  isOutOfStock: boolean;
  popularityRank: number;
}

const PRICE_RANGE_OPTIONS: ReadonlyArray<{
  value: PriceRangeFilter;
  label: string;
}> = [
  { value: "all", label: "Tất cả mức giá" },
  { value: "under_200", label: "Dưới 200.000 VND" },
  { value: "200_to_500", label: "200.000 – 500.000 VND" },
  { value: "over_500", label: "Trên 500.000 VND" },
];

const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: "popular", label: "Phổ biến" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
  { value: "stock_desc", label: "Tồn kho nhiều" },
];

function formatSealCondition(value: string): string {
  const normalized = value.toLowerCase();
  if (normalized.includes("factory") || normalized.includes("seal")) {
    return `Original Seal (${value})`;
  }
  if (normalized.includes("open")) {
    return `Đã mở kiểm tra (${value})`;
  }
  return value;
}

function formatRandomnessType(value: string): string {
  const normalized = value.toLowerCase();
  if (
    normalized.includes("blind") ||
    normalized.includes("uniform") ||
    normalized.includes("random")
  ) {
    return `Ngẫu nhiên chuẩn Blindbox (${value})`;
  }
  if (normalized.includes("weight") || normalized.includes("tier")) {
    return `Tỷ lệ phân tầng theo độ hiếm (${value})`;
  }
  return value;
}

function formatPaymentStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case "paid":
      return "Đã thanh toán (paid)";
    case "pending":
      return "Đang chờ thanh toán (pending)";
    case "failed":
      return "Thanh toán thất bại (failed)";
    default:
      return status;
  }
}

function formatDisclosureEntries(
  disclosure: Record<string, unknown> | null
): Array<{ label: string; value: string }> {
  if (!disclosure) return [];
  return Object.entries(disclosure).map(([key, val]) => ({
    label: key.replace(/_/g, " "),
    value:
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean"
        ? String(val)
        : JSON.stringify(val),
  }));
}

function matchesPriceRange(priceMinor: number, range: PriceRangeFilter): boolean {
  switch (range) {
    case "under_200":
      return priceMinor > 0 && priceMinor < 200_000;
    case "200_to_500":
      return priceMinor >= 200_000 && priceMinor <= 500_000;
    case "over_500":
      return priceMinor > 500_000;
    case "all":
    default:
      return true;
  }
}

function productMatchesCategory(
  product: BlindboxProduct,
  category: CategoryItem
): boolean {
  const catSlug = category.slug.toLowerCase();
  const catName = category.name.toLowerCase();
  if (catSlug === "blindbox" || catName === "blindbox") {
    return true;
  }
  const haystack = [
    product.title,
    product.slug,
    product.series_name,
    product.description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(catSlug) || haystack.includes(catName);
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.5s-7-4.35-9.2-8.4C1.2 9.15 2.7 5.5 6.3 5.05c2-.25 3.85.75 4.95 2.2.25.32.5.65.75.95.25-.3.5-.63.75-.95 1.1-1.45 2.95-2.45 4.95-2.2 3.6.45 5.1 4.1 3.5 7.05-2.2 4.05-9.2 8.4-9.2 8.4Z" />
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

function FilterIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 6-Stage Unboxing Modal (`BlindboxRevealModal`)                             */
/* -------------------------------------------------------------------------- */

type RevealStage =
  | "ready"
  | "entrance"
  | "shake"
  | "glow"
  | "revealed"
  | "collected";

interface StageMeta {
  id: RevealStage;
  step: number;
  label: string;
}

const REVEAL_STAGES: readonly StageMeta[] = [
  { id: "ready", step: 1, label: "Khởi tạo" },
  { id: "entrance", step: 2, label: "Vào khung" },
  { id: "shake", step: 3, label: "Rung nhẹ" },
  { id: "glow", step: 4, label: "Ánh sáng" },
  { id: "revealed", step: 5, label: "Lộ diện" },
  { id: "collected", step: 6, label: "Lưu bộ sưu tập" },
];

const SPARKLE_POSITIONS = [
  { x: -112, y: -58, delay: 0 },
  { x: 118, y: -52, delay: 0.08 },
  { x: -88, y: 54, delay: 0.14 },
  { x: 96, y: 48, delay: 0.05 },
  { x: 0, y: -86, delay: 0.12 },
] as const;

export interface BlindboxRevealModalProps {
  previewProduct?: BlindboxProduct | null;
  onClosePreview?: () => void;
}

function RevealStageExperience({
  revealOrder,
  previewProduct,
  onSaveAndClose,
  onCloseOnly,
}: {
  revealOrder: BuyerOrderItem | null;
  previewProduct: BlindboxProduct | null;
  onSaveAndClose: (orderId?: string) => void;
  onCloseOnly: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState<RevealStage>("ready");
  const [savingCollect, setSavingCollect] = useState(false);
  const timersRef = useRef<number[]>([]);

  const isRealOrder = Boolean(revealOrder);
  const isPaidOrder = revealOrder?.payment_status === "paid";

  const visualMedia = useMemo(() => {
    if (previewProduct) {
      return resolveBlindboxMedia({
        slug: previewProduct.slug,
        title: previewProduct.title,
        seriesName: previewProduct.series_name,
        description: previewProduct.description,
      }).primary;
    }
    return SITE_MEDIA.collections.blindbox;
  }, [previewProduct]);

  function clearScheduledTimers() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, []);

  function handleStartUnboxing() {
    if (stage !== "ready") return;
    clearScheduledTimers();

    if (prefersReduced) {
      setStage("collected");
      return;
    }

    // 6-stage playful premium sequence (~1.8s total across stages 2 -> 6)
    setStage("entrance");
    const t1 = window.setTimeout(() => setStage("shake"), 350);
    const t2 = window.setTimeout(() => setStage("glow"), 900);
    const t3 = window.setTimeout(() => setStage("revealed"), 1550);
    const t4 = window.setTimeout(() => setStage("collected"), 1800);
    timersRef.current = [t1, t2, t3, t4];
  }

  function handleConfirmCollect() {
    if (savingCollect) return;
    clearScheduledTimers();
    setStage("collected");
    setSavingCollect(true);

    if (prefersReduced) {
      onSaveAndClose(revealOrder?.id);
      return;
    }

    const tClose = window.setTimeout(() => {
      onSaveAndClose(revealOrder?.id);
    }, 220);
    timersRef.current = [tClose];
  }

  const activeStepIndex = REVEAL_STAGES.findIndex((item) => item.id === stage);

  return (
    <div>
      {/* Header */}
      <div className="h2h-modal-header">
        <div>
          <span className="h2h-eyebrow">
            {isRealOrder
              ? "STUDIO UNBOXING · ĐƠN HÀNG ĐÃ XÁC NHẬN"
              : "PLAYFUL PREMIUM · CHẾ ĐỘ XEM TRƯỚC"}
          </span>
          <h2 className="h2h-modal-title">
            {isRealOrder && revealOrder
              ? `Mở hộp Đơn ${revealOrder.order_number}`
              : previewProduct
                ? `Xem trước: ${previewProduct.title}`
                : "Trải nghiệm Mở hộp Blindbox"}
          </h2>
          <p className="h2h-modal-subtitle">
            {isRealOrder
              ? "Hiệu ứng 6 giai đoạn gắn với đơn hàng đã thanh toán; biến thể được phân bổ thực tế chưa hiển thị trong MVP."
              : "Bản xem trước hiệu ứng — chưa tạo đơn và không xác định vật phẩm nhận được."}
          </p>
        </div>
        <button
          type="button"
          className="h2h-close-btn"
          onClick={() => {
            clearScheduledTimers();
            onCloseOnly();
          }}
          aria-label="Đóng studio mở hộp"
        >
          ×
        </button>
      </div>

      {/* Preview Mode Disclaimer Banner */}
      {!isRealOrder && (
        <div
          style={{
            marginTop: "var(--space-16)",
            padding: "10px 14px",
            borderRadius: "var(--radius-sm)",
            background: "linear-gradient(135deg, #f8e8e1 0%, #ede6f5 100%)",
            border: "1px solid rgba(182, 152, 115, 0.45)",
            fontSize: "13px",
            fontWeight: 600,
            color: "var(--color-deep-brown)",
          }}
        >
          Bản xem trước hiệu ứng — không tạo đơn và không phân bổ vật phẩm.
        </div>
      )}

      {/* Unpaid Order Guard Notice */}
      {isRealOrder && revealOrder && !isPaidOrder && (
        <div
          style={{
            marginTop: "var(--space-16)",
            padding: "10px 14px",
            borderRadius: "var(--radius-sm)",
            background: "rgba(158, 62, 44, 0.08)",
            border: "1px solid rgba(158, 62, 44, 0.35)",
            fontSize: "13px",
            color: "var(--status-danger)",
          }}
        >
          Đơn hàng đang có trạng thái thanh toán{" "}
          <strong>{revealOrder.payment_status}</strong>. Vui lòng hoàn tất thanh
          toán để xem trải nghiệm mở hộp minh họa gắn với đơn này.
        </div>
      )}

      {/* 6-Stage Progress Indicators */}
      <div
        aria-label="Tiến trình 6 giai đoạn mở hộp"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginTop: "var(--space-16)",
        }}
      >
        {REVEAL_STAGES.map((item, idx) => {
          const isCurrent = idx === activeStepIndex;
          const isCompleted = idx < activeStepIndex;
          return (
            <span
              key={item.id}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "5px 10px",
                borderRadius: "var(--radius-pill)",
                fontSize: "11px",
                fontWeight: 600,
                border: isCurrent
                  ? "1px solid var(--color-champagne)"
                  : "1px solid var(--color-sand)",
                background: isCurrent
                  ? "var(--color-obsidian)"
                  : isCompleted
                    ? "rgba(182, 152, 115, 0.2)"
                    : "var(--color-warm-cream)",
                color: isCurrent
                  ? "var(--color-ivory)"
                  : "var(--color-deep-brown)",
              }}
            >
              <span>{item.step}.</span>
              <span>{item.label}</span>
            </span>
          );
        })}
      </div>

      {/* Interactive Playful Premium Stage Viewport */}
      <div
        style={{
          position: "relative",
          marginTop: "var(--space-16)",
          borderRadius: "var(--radius-md)",
          minHeight: "320px",
          padding: "var(--space-24)",
          overflow: "hidden",
          display: "grid",
          placeItems: "center",
          background:
            stage === "glow" || stage === "revealed" || stage === "collected"
              ? "linear-gradient(145deg, #1b1613 0%, #2c231c 58%, #3c2b26 100%)"
              : "linear-gradient(135deg, #faf7f2 0%, #f7e6df 52%, #ebe4f4 100%)",
          border: "1px solid rgba(182, 152, 115, 0.45)",
          transition: "background-color 320ms ease",
        }}
      >
        {/* Restrained Radial Glow (transform & opacity only) */}
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={
            stage === "glow"
              ? { opacity: 0.92, scale: 1.18 }
              : stage === "revealed" || stage === "collected"
                ? { opacity: 0.45, scale: 1 }
                : { opacity: 0.25, scale: 0.92 }
          }
          transition={
            prefersReduced
              ? REDUCED_TRANSITION
              : { duration: 0.55, ease: MOTION_EASE.playful }
          }
          style={{
            position: "absolute",
            width: "280px",
            height: "280px",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(246, 212, 156, 0.65) 0%, rgba(182, 152, 115, 0.22) 48%, rgba(182, 152, 115, 0) 74%)",
            pointerEvents: "none",
          }}
        />

        {/* Restrained Sparkle Particles in Stage 4 (transform & opacity only) */}
        <AnimatePresence>
          {stage === "glow" &&
            !prefersReduced &&
            SPARKLE_POSITIONS.map((dot, idx) => (
              <motion.span
                key={idx}
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
                animate={{
                  opacity: [0, 0.95, 0],
                  scale: [0.5, 1.15, 0.6],
                  x: dot.x,
                  y: dot.y,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.62,
                  delay: dot.delay,
                  ease: MOTION_EASE.playful,
                }}
                style={{
                  position: "absolute",
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  background: "#f3d8a7",
                  pointerEvents: "none",
                }}
              />
            ))}
        </AnimatePresence>

        {/* Stage Content Switcher */}
        <AnimatePresence mode="wait">
          {stage === "ready" && (
            <motion.div
              key="stage-ready"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              transition={
                prefersReduced
                  ? REDUCED_TRANSITION
                  : MOTION_TRANSITION.drawerModal
              }
              style={{
                position: "relative",
                zIndex: 2,
                textAlign: "center",
                display: "grid",
                justifyItems: "center",
                gap: "14px",
                maxWidth: "440px",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "164px",
                  height: "164px",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.55)",
                  boxShadow: "0 16px 36px rgba(20, 17, 15, 0.14)",
                }}
              >
                <Image
                  src={visualMedia.src}
                  alt={visualMedia.alt}
                  fill
                  sizes="164px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>
              <div>
                <h3
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "22px",
                    color: "var(--color-obsidian)",
                  }}
                >
                  {isRealOrder && revealOrder
                    ? `Hộp sưu tầm đơn ${revealOrder.order_number}`
                    : previewProduct?.title || "Hộp Blindbox Tuyển chọn"}
                </h3>
                <p
                  style={{
                    margin: "6px 0 0",
                    fontSize: "13px",
                    color: "var(--color-deep-brown)",
                  }}
                >
                  {isRealOrder && revealOrder
                    ? `Giá trị đơn ${formatVnd(revealOrder.total_minor)} · ${formatPaymentStatusLabel(revealOrder.payment_status)}`
                    : "Nhấn bắt đầu để trải nghiệm 6 giai đoạn mở hộp Playful Premium."}
                </p>
              </div>
              <LuxuryButtonMotion>
                <button
                  type="button"
                  className="h2h-btn h2h-btn-obsidian"
                  onClick={handleStartUnboxing}
                  disabled={isRealOrder && !isPaidOrder}
                >
                  {isRealOrder && !isPaidOrder
                    ? "Chờ xác nhận thanh toán"
                    : "Bắt đầu Mở hộp"}
                </button>
              </LuxuryButtonMotion>
            </motion.div>
          )}

          {(stage === "entrance" || stage === "shake") && (
            <motion.div
              key="stage-box-motion"
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.82, y: 18 }
              }
              animate={
                stage === "shake" && !prefersReduced
                  ? {
                      opacity: 1,
                      scale: [1, 1.03, 1.01, 1.04, 1.02, 1.05],
                      rotate: [0, -3.5, 3.5, -2.5, 2.5, -1, 0],
                      y: 0,
                    }
                  : { opacity: 1, scale: 1, rotate: 0, y: 0 }
              }
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
              transition={
                stage === "shake" && !prefersReduced
                  ? { duration: 0.54, ease: "easeInOut" }
                  : { duration: 0.34, ease: MOTION_EASE.playful }
              }
              style={{
                position: "relative",
                zIndex: 2,
                textAlign: "center",
                display: "grid",
                justifyItems: "center",
                gap: "12px",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "184px",
                  height: "184px",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "2px solid var(--color-champagne)",
                  boxShadow: "0 20px 44px rgba(20, 17, 15, 0.2)",
                }}
              >
                <Image
                  src={visualMedia.src}
                  alt={visualMedia.alt}
                  fill
                  sizes="184px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>
              <span
                className="h2h-eyebrow"
                style={{ color: "var(--color-deep-brown)" }}
              >
                {stage === "entrance"
                  ? "Đang chuẩn bị hộp nguyên seal..."
                  : "Đang mở khóa niêm phong..."}
              </span>
            </motion.div>
          )}

          {stage === "glow" && (
            <motion.div
              key="stage-glow"
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.9 }
              }
              animate={{ opacity: 1, scale: 1.03 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.08 }}
              transition={
                prefersReduced
                  ? REDUCED_TRANSITION
                  : { duration: 0.62, ease: MOTION_EASE.playful }
              }
              style={{
                position: "relative",
                zIndex: 2,
                textAlign: "center",
                display: "grid",
                justifyItems: "center",
                gap: "12px",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "220px",
                  height: "190px",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid rgba(243, 216, 167, 0.7)",
                  boxShadow: "0 24px 52px rgba(20, 17, 15, 0.45)",
                }}
              >
                <Image
                  src={SITE_MEDIA.blindboxSeries.unboxGlow.src}
                  alt={SITE_MEDIA.blindboxSeries.unboxGlow.alt}
                  fill
                  sizes="220px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>
              <span
                className="h2h-eyebrow"
                style={{ color: "var(--color-champagne)" }}
              >
                Ánh sáng mở nắp · Hiệu ứng mở hộp minh họa
              </span>
            </motion.div>
          )}

          {(stage === "revealed" || stage === "collected") && (
            <motion.div
              key="stage-revealed"
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.94, y: 12 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={
                prefersReduced
                  ? REDUCED_TRANSITION
                  : { duration: 0.42, ease: MOTION_EASE.luxury }
              }
              style={{
                position: "relative",
                zIndex: 2,
                width: "100%",
                maxWidth: "620px",
                background: "var(--color-ivory)",
                color: "var(--color-obsidian)",
                borderRadius: "var(--radius-md)",
                border: "1px solid var(--color-champagne)",
                padding: "var(--space-24)",
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                gap: "var(--space-16)",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "4 / 3",
                  borderRadius: "var(--radius-sm)",
                  overflow: "hidden",
                  background: "var(--color-warm-cream)",
                  border: "1px solid var(--color-sand)",
                }}
              >
                <Image
                  src={
                    isRealOrder
                      ? SITE_MEDIA.blindboxSeries.unboxGlow.src
                      : visualMedia.src
                  }
                  alt={
                    isRealOrder
                      ? SITE_MEDIA.blindboxSeries.unboxGlow.alt
                      : visualMedia.alt
                  }
                  fill
                  sizes="(max-width: 768px) 100vw, 240px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>

              {isRealOrder && revealOrder ? (
                <div style={{ display: "grid", gap: "10px" }}>
                  <span className="h2h-badge h2h-badge-limited">
                    Đơn hàng đã thanh toán
                  </span>
                  <h3
                    className="h2h-serif"
                    style={{ margin: 0, fontSize: "24px", lineHeight: 1.2 }}
                  >
                    Đơn hàng {revealOrder.order_number}
                  </h3>
                  <div
                    style={{
                      display: "grid",
                      gap: "6px",
                      fontSize: "13px",
                      padding: "10px 12px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--color-warm-cream)",
                      border: "1px solid var(--color-sand)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <span style={{ color: "var(--color-taupe)" }}>
                        Thanh toán:
                      </span>
                      <strong>
                        {formatPaymentStatusLabel(revealOrder.payment_status)}
                      </strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <span style={{ color: "var(--color-taupe)" }}>
                        Trạng thái đơn:
                      </span>
                      <strong>{revealOrder.status}</strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <span style={{ color: "var(--color-taupe)" }}>
                        Tổng giá trị:
                      </span>
                      <strong>{formatVnd(revealOrder.total_minor)}</strong>
                    </div>
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "12px",
                      color: "var(--color-taupe)",
                      lineHeight: 1.5,
                    }}
                  >
                    Trải nghiệm này gắn với đơn hàng{" "}
                    <strong>{revealOrder.order_number}</strong>. MVP hiện chưa
                    phân bổ hoặc lưu biến thể sản phẩm cụ thể; hình ảnh đang hiển
                    thị chỉ minh họa hiệu ứng mở hộp.
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  <span className="h2h-badge h2h-badge-limited">
                    Preview Mode
                  </span>
                  <h3
                    className="h2h-serif"
                    style={{ margin: 0, fontSize: "22px", lineHeight: 1.2 }}
                  >
                    {previewProduct?.title || "Mystery Box Series"}
                  </h3>
                  {previewProduct && (
                    <div
                      style={{
                        display: "grid",
                        gap: "4px",
                        fontSize: "13px",
                        color: "var(--color-deep-brown)",
                      }}
                    >
                      <div>
                        Series:{" "}
                        <strong>
                          {previewProduct.series_name || "Hype2Hand Studio"}
                        </strong>
                      </div>
                      <div>
                        Seal:{" "}
                        <strong>
                          {formatSealCondition(previewProduct.seal_condition)}
                        </strong>
                      </div>
                      <div>
                        Phân bổ:{" "}
                        <strong>
                          {formatRandomnessType(previewProduct.randomness_type)}
                        </strong>
                      </div>
                    </div>
                  )}
                  <p
                    style={{
                      margin: 0,
                      fontSize: "12px",
                      color: "var(--color-taupe)",
                      lineHeight: 1.5,
                    }}
                  >
                    Bản xem trước hiệu ứng — Kết quả thật gắn với đơn hàng đã
                    thanh toán.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal Footer (Stage 6 confirmation action) */}
      <div className="h2h-modal-footer">
        {stage === "revealed" || stage === "collected" ? (
          <LuxuryButtonMotion disabled={savingCollect}>
            <button
              type="button"
              className="h2h-btn h2h-btn-obsidian"
              disabled={savingCollect}
              onClick={handleConfirmCollect}
            >
              {savingCollect
                ? "Đang lưu lịch sử trải nghiệm..."
                : "Lưu lịch sử trải nghiệm & Đóng"}
            </button>
          </LuxuryButtonMotion>
        ) : (
          <button
            type="button"
            className="h2h-btn h2h-btn-outline"
            onClick={() => {
              clearScheduledTimers();
              onCloseOnly();
            }}
          >
            Đóng
          </button>
        )}
      </div>
    </div>
  );
}

export function BlindboxRevealModal({
  previewProduct: previewProductProp,
  onClosePreview,
}: BlindboxRevealModalProps = {}) {
  const { revealOrder, setRevealOrder, notify } = useStore();
  const sharedPreview = useSyncExternalStore(
    subscribePreview,
    getPreviewSnapshot,
    getServerPreviewSnapshot
  );

  const activePreview =
    previewProductProp !== undefined ? previewProductProp : sharedPreview;
  const isOpen = Boolean(revealOrder || activePreview);
  const modalKey = revealOrder
    ? `order:${revealOrder.id}`
    : activePreview
      ? `preview:${activePreview.id}`
      : null;

  function handleCloseOnly() {
    if (revealOrder) {
      setRevealOrder(null);
    }
    if (onClosePreview) {
      onClosePreview();
    } else {
      setSharedPreviewProduct(null);
    }
  }

  function handleSaveAndClose(orderId?: string) {
    if (orderId) {
      persistCollectedOrderId(orderId);
      notify("success", "Đã lưu đơn mở hộp vào Bộ sưu tập của bạn.");
    } else {
      notify("info", "Đã hoàn tất xem trước trải nghiệm mở hộp.");
    }
    handleCloseOnly();
  }

  return (
    <AnimatedModal
      open={isOpen}
      onClose={handleCloseOnly}
      className="h2h-modal-card h2h-modal-card-wide"
      ariaLabel="Studio Mở hộp Blindbox Playful Premium"
    >
      {modalKey && (
        <RevealStageExperience
          key={modalKey}
          revealOrder={revealOrder}
          previewProduct={activePreview}
          onSaveAndClose={handleSaveAndClose}
          onCloseOnly={handleCloseOnly}
        />
      )}
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/* Quick View & Probability Disclosure Modal                                  */
/* -------------------------------------------------------------------------- */

function BlindboxQuickViewModal({
  product,
  initialSkuId,
  onClose,
  onPreviewUnbox,
}: {
  product: BlindboxProduct | null;
  initialSkuId: string | null;
  onClose: () => void;
  onPreviewUnbox: (product: BlindboxProduct) => void;
}) {
  const { addToCart, buyNow, isWishlisted, toggleWishlist } = useStore();
  const [selectedSkuId, setSelectedSkuId] = useState<string | null>(initialSkuId);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [actionMode, setActionMode] = useState<"cart" | "buy" | null>(null);

  const activeSku = useMemo(() => {
    if (!product || product.skus.length === 0) return null;
    return (
      product.skus.find((item) => item.id === selectedSkuId) ?? product.skus[0]
    );
  }, [product, selectedSkuId]);

  const media = useMemo(() => {
    if (!product) return null;
    return resolveBlindboxMedia({
      slug: product.slug,
      title: product.title,
      seriesName: product.series_name,
      description: product.description,
    });
  }, [product]);

  const disclosureEntries = useMemo(
    () => (product ? formatDisclosureEntries(product.randomness_disclosure) : []),
    [product]
  );

  const available = Math.max(activeSku?.available_quantity ?? 0, 0);
  const isOutOfStock =
    !activeSku || available < 1 || activeSku.status === "inactive";
  const clampedQty = isOutOfStock ? 1 : Math.min(Math.max(quantity, 1), available);
  const wishlistKey = activeSku
    ? `blindbox:${activeSku.id}`
    : product
      ? `blindbox:${product.id}`
      : "";
  const wishlisted = wishlistKey ? isWishlisted(wishlistKey) : false;

  const activePhoto =
    media && media.gallery.length > 0
      ? media.gallery[galleryIndex % media.gallery.length]
      : media?.primary ?? SITE_MEDIA.collections.blindbox;

  async function handleQuickAdd() {
    if (!product || !activeSku || isOutOfStock || actionMode) return;
    setActionMode("cart");
    try {
      await addToCart(product, activeSku);
    } finally {
      setActionMode(null);
    }
  }

  async function handleQuickBuy() {
    if (!product || !activeSku || isOutOfStock || actionMode) return;
    setActionMode("buy");
    try {
      await buyNow(product, activeSku, clampedQty);
      onClose();
    } finally {
      setActionMode(null);
    }
  }

  return (
    <AnimatedModal
      open={Boolean(product)}
      onClose={onClose}
      className="h2h-modal-card h2h-modal-card-wide"
      ariaLabel="Xem nhanh và công khai xác suất Blindbox"
    >
      {product && media && (
        <div>
          <div className="h2h-modal-header">
            <div>
              <span className="h2h-eyebrow">
                H2H MALL · XEM NHANH & CÔNG KHAI TỶ LỆ
              </span>
              <h2 className="h2h-modal-title">{product.title}</h2>
              <p className="h2h-modal-subtitle">
                Series: <strong>{product.series_name || "Hype2Hand Studio"}</strong>
                {activeSku ? ` · Mã SKU: ${activeSku.sku_code}` : ""}
              </p>
            </div>
            <button
              type="button"
              className="h2h-close-btn"
              onClick={onClose}
              aria-label="Đóng xem nhanh sản phẩm"
            >
              ×
            </button>
          </div>

          <div className="h2h-bb-quickview-grid">
            {/* Gallery */}
            <div style={{ display: "grid", gap: "10px" }}>
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "4 / 3",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid var(--color-sand)",
                  background: "var(--color-warm-cream)",
                }}
              >
                <Image
                  src={activePhoto.src}
                  alt={activePhoto.alt}
                  fill
                  sizes="(max-width: 720px) 100vw, 380px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>

              {media.gallery.length > 1 && (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {media.gallery.map((photo, idx) => {
                    const active = idx === galleryIndex % media.gallery.length;
                    return (
                      <button
                        key={`${photo.src}-${idx}`}
                        type="button"
                        onClick={() => setGalleryIndex(idx)}
                        aria-label={`Xem ảnh ${idx + 1} của ${product.title}`}
                        style={{
                          position: "relative",
                          width: "68px",
                          height: "54px",
                          padding: 0,
                          borderRadius: "var(--radius-sm)",
                          overflow: "hidden",
                          border: active
                            ? "2px solid var(--color-obsidian)"
                            : "1px solid var(--color-sand)",
                          cursor: "pointer",
                          background: "var(--color-warm-cream)",
                        }}
                      >
                        <Image
                          src={photo.src}
                          alt={photo.alt}
                          fill
                          sizes="68px"
                          quality={75}
                          style={{ objectFit: "cover" }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Commercial Details + Randomness Table */}
            <div style={{ display: "grid", gap: "14px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span
                    className="h2h-badge"
                    style={{
                      background: "var(--color-obsidian)",
                      color: "var(--color-champagne)",
                      borderColor: "var(--color-obsidian)",
                    }}
                  >
                    H2H Mall
                  </span>
                  <span className="h2h-badge h2h-badge-limited">Limited</span>
                  <span
                    className={
                      isOutOfStock
                        ? "h2h-badge h2h-badge-sold"
                        : "h2h-badge h2h-badge-live"
                    }
                  >
                    {isOutOfStock ? "Hết hàng" : "Original Seal"}
                  </span>
                </div>

                <button
                  type="button"
                  className="h2h-pill"
                  onClick={() =>
                    toggleWishlist(
                      wishlistKey,
                      activeSku
                        ? `${product.title} (${activeSku.sku_code})`
                        : product.title
                    )
                  }
                  aria-pressed={wishlisted}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 12px",
                    color: wishlisted ? "#9e3e2c" : "var(--color-obsidian)",
                    borderColor: wishlisted ? "#9e3e2c" : "var(--color-sand)",
                  }}
                >
                  <HeartIcon filled={wishlisted} />
                  <span>{wishlisted ? "Đã thích" : "Yêu thích"}</span>
                </button>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: "14px",
                  color: "var(--color-deep-brown)",
                  lineHeight: 1.6,
                }}
              >
                {product.description}
              </p>

              {/* Price & Inventory Summary */}
              {activeSku && (
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--color-warm-cream)",
                    border: "1px solid var(--color-sand)",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--color-taupe)",
                      }}
                    >
                      Giá niêm yết B2C
                    </div>
                    <div
                      style={{
                        fontSize: "24px",
                        fontWeight: 700,
                        color: "var(--color-obsidian)",
                      }}
                    >
                      {formatVnd(activeSku.price_minor)}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: isOutOfStock
                          ? "var(--status-danger)"
                          : "var(--status-success)",
                      }}
                    >
                      {isOutOfStock
                        ? "Tạm hết hàng"
                        : `Còn ${available} hộp khả dụng`}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--color-taupe)" }}>
                      {activeSku.variant_label || "Phiên bản Tiêu chuẩn"} ·{" "}
                      {activeSku.sku_code}
                    </div>
                  </div>
                </div>
              )}

              {/* Variant Selector when product has multiple SKUs */}
              {product.skus.length > 1 && (
                <div style={{ display: "grid", gap: "6px" }}>
                  <span className="h2h-field-label">Chọn phiên bản / SKU:</span>
                  <div className="h2h-pill-row">
                    {product.skus.map((item) => {
                      const active = activeSku?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={
                            active ? "h2h-pill h2h-pill-active" : "h2h-pill"
                          }
                          onClick={() => {
                            setSelectedSkuId(item.id);
                            setQuantity(1);
                          }}
                        >
                          {item.variant_label || item.sku_code} ·{" "}
                          {formatVnd(item.price_minor)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Randomness Disclosure Spec Table */}
              <div
                style={{
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid rgba(182, 152, 115, 0.55)",
                  background:
                    "linear-gradient(135deg, rgba(248, 232, 224, 0.5) 0%, rgba(236, 229, 246, 0.5) 100%)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    padding: "9px 12px",
                    background: "rgba(44, 35, 28, 0.06)",
                    borderBottom: "1px solid rgba(182, 152, 115, 0.35)",
                    fontSize: "11px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--color-deep-brown)",
                  }}
                >
                  Bảng thông số Công khai Tính ngẫu nhiên & Niêm phong
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "13px",
                  }}
                >
                  <tbody>
                    <tr style={{ borderBottom: "1px solid rgba(215, 200, 180, 0.65)" }}>
                      <td
                        style={{
                          padding: "8px 12px",
                          color: "var(--color-taupe)",
                          width: "44%",
                        }}
                      >
                        Tình trạng seal
                      </td>
                      <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                        {formatSealCondition(product.seal_condition)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid rgba(215, 200, 180, 0.65)" }}>
                      <td style={{ padding: "8px 12px", color: "var(--color-taupe)" }}>
                        Cơ chế ngẫu nhiên
                      </td>
                      <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                        {formatRandomnessType(product.randomness_type)}
                      </td>
                    </tr>
                    <tr
                      style={{
                        borderBottom:
                          disclosureEntries.length > 0
                            ? "1px solid rgba(215, 200, 180, 0.65)"
                            : "none",
                      }}
                    >
                      <td style={{ padding: "8px 12px", color: "var(--color-taupe)" }}>
                        Khả năng trùng lặp
                      </td>
                      <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                        {product.duplicates_possible
                          ? "Có thể trùng khi mua lẻ"
                          : "Không trùng lặp"}
                      </td>
                    </tr>
                    {disclosureEntries.map((entry, idx) => (
                      <tr
                        key={entry.label}
                        style={{
                          borderBottom:
                            idx < disclosureEntries.length - 1
                              ? "1px solid rgba(215, 200, 180, 0.65)"
                              : "none",
                        }}
                      >
                        <td
                          style={{
                            padding: "8px 12px",
                            color: "var(--color-taupe)",
                            textTransform: "capitalize",
                          }}
                        >
                          {entry.label}
                        </td>
                        <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                          {entry.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Quantity & Purchase Actions */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "10px",
                  marginTop: "4px",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    border: "1px solid var(--color-sand)",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--color-ivory)",
                  }}
                >
                  <button
                    type="button"
                    aria-label="Giảm số lượng"
                    disabled={isOutOfStock || clampedQty <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    style={{
                      width: "36px",
                      height: "42px",
                      border: 0,
                      background: "transparent",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    −
                  </button>
                  <span
                    style={{
                      minWidth: "32px",
                      textAlign: "center",
                      fontSize: "14px",
                      fontWeight: 700,
                    }}
                  >
                    {clampedQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Tăng số lượng"
                    disabled={isOutOfStock || clampedQty >= available}
                    onClick={() =>
                      setQuantity((q) => Math.min(available, q + 1))
                    }
                    style={{
                      width: "36px",
                      height: "42px",
                      border: 0,
                      background: "transparent",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  className="h2h-btn h2h-btn-outline"
                  disabled={isOutOfStock || actionMode !== null}
                  onClick={() => void handleQuickAdd()}
                  style={{ flex: "1 1 130px" }}
                >
                  {actionMode === "cart" ? "Đang thêm..." : "Thêm vào giỏ"}
                </button>

                <button
                  type="button"
                  className="h2h-btn h2h-btn-obsidian"
                  disabled={isOutOfStock || actionMode !== null}
                  onClick={() => void handleQuickBuy()}
                  style={{ flex: "1 1 130px" }}
                >
                  {actionMode === "buy" ? "Đang chuyển..." : "Mua ngay"}
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <span style={{ fontSize: "12px", color: "var(--color-taupe)" }}>
                  Giữ tồn kho 30 phút khi tạo đơn · Thanh toán chưa kích hoạt.
                </span>
                <button
                  type="button"
                  className="h2h-text-action"
                  onClick={() => {
                    onClose();
                    onPreviewUnbox(product);
                  }}
                >
                  Xem trước hiệu ứng Mở hộp →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AnimatedModal>
  );
}

/* -------------------------------------------------------------------------- */
/* Reusable Filter Controls (Desktop Sidebar + Mobile AnimatedDrawer)         */
/* -------------------------------------------------------------------------- */

function BlindboxFilterControls({
  seriesOptions,
  categoryOptions,
  selectedSeries,
  selectedCategory,
  priceRange,
  inStockOnly,
  activeFilterCount,
  onSelectSeries,
  onSelectCategory,
  onSelectPriceRange,
  onToggleInStock,
  onReset,
}: {
  seriesOptions: Array<{ name: string; count: number }>;
  categoryOptions: Array<{ id: string; name: string; count: number }>;
  selectedSeries: string;
  selectedCategory: string;
  priceRange: PriceRangeFilter;
  inStockOnly: boolean;
  activeFilterCount: number;
  onSelectSeries: (value: string) => void;
  onSelectCategory: (value: string) => void;
  onSelectPriceRange: (value: PriceRangeFilter) => void;
  onToggleInStock: (checked: boolean) => void;
  onReset: () => void;
}) {
  return (
    <div style={{ display: "grid", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          paddingBottom: "10px",
          borderBottom: "1px solid var(--color-sand)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--color-obsidian)",
          }}
        >
          <FilterIcon />
          <span>Bộ lọc Sản phẩm</span>
        </div>
        {activeFilterCount > 0 && (
          <button type="button" className="h2h-text-action" onClick={onReset}>
            Xóa bộ lọc ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Series Filter */}
      <div style={{ display: "grid", gap: "8px" }}>
        <div className="h2h-field-label">Series Blindbox</div>
        <div style={{ display: "grid", gap: "6px" }}>
          <button
            type="button"
            className={
              selectedSeries === "all" ? "h2h-pill h2h-pill-active" : "h2h-pill"
            }
            style={{
              textAlign: "left",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
            onClick={() => onSelectSeries("all")}
          >
            <span>Tất cả Series</span>
            <span style={{ fontSize: "11px", opacity: 0.8 }}>
              {seriesOptions.reduce((sum, item) => sum + item.count, 0)}
            </span>
          </button>
          {seriesOptions.map((series) => {
            const active = selectedSeries === series.name;
            return (
              <button
                key={series.name}
                type="button"
                className={active ? "h2h-pill h2h-pill-active" : "h2h-pill"}
                style={{
                  textAlign: "left",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
                onClick={() => onSelectSeries(series.name)}
              >
                <span>{series.name}</span>
                <span style={{ fontSize: "11px", opacity: 0.8 }}>
                  {series.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter */}
      {categoryOptions.length > 0 && (
        <div style={{ display: "grid", gap: "8px" }}>
          <div className="h2h-field-label">Danh mục</div>
          <div style={{ display: "grid", gap: "6px" }}>
            <button
              type="button"
              className={
                selectedCategory === "all"
                  ? "h2h-pill h2h-pill-active"
                  : "h2h-pill"
              }
              style={{ textAlign: "left" }}
              onClick={() => onSelectCategory("all")}
            >
              Tất cả Danh mục
            </button>
            {categoryOptions.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={active ? "h2h-pill h2h-pill-active" : "h2h-pill"}
                  style={{
                    textAlign: "left",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                  onClick={() => onSelectCategory(cat.id)}
                >
                  <span>{cat.name}</span>
                  <span style={{ fontSize: "11px", opacity: 0.8 }}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range Filter */}
      <div style={{ display: "grid", gap: "8px" }}>
        <div className="h2h-field-label">Khoảng giá</div>
        <div style={{ display: "grid", gap: "6px" }}>
          {PRICE_RANGE_OPTIONS.map((opt) => {
            const active = priceRange === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={active ? "h2h-pill h2h-pill-active" : "h2h-pill"}
                style={{ textAlign: "left" }}
                onClick={() => onSelectPriceRange(opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability Toggle */}
      <div
        style={{
          paddingTop: "10px",
          borderTop: "1px solid var(--color-sand)",
          display: "grid",
          gap: "10px",
        }}
      >
        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: 600,
            color: "var(--color-deep-brown)",
          }}
        >
          <span>Chỉ hiện còn hàng</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onToggleInStock(e.target.checked)}
            style={{
              width: "18px",
              height: "18px",
              accentColor: "var(--color-obsidian)",
              cursor: "pointer",
            }}
          />
        </label>

        <button
          type="button"
          className="h2h-btn h2h-btn-outline h2h-btn-full"
          onClick={onReset}
          disabled={activeFilterCount === 0}
        >
          Xóa bộ lọc
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Blindbox Section (`BlindboxSection`, id="blindbox")                        */
/* -------------------------------------------------------------------------- */

export interface BlindboxSectionProps {
  onOpenPreview?: (product: BlindboxProduct) => void;
}

export function BlindboxSection({ onOpenPreview }: BlindboxSectionProps = {}) {
  const {
    blindboxes,
    categories,
    loadingCatalog,
    user,
    buyerOrders,
    cartCount,
    searchQuery,
    setSearchQuery,
    setCartDrawerOpen,
    addToCart,
    buyNow,
    setRevealOrder,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const prefersReduced = useReducedMotion();
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [pendingAction, setPendingAction] = useState<{
    skuId: string;
    mode: "cart" | "buy";
  } | null>(null);
  const [quickViewState, setQuickViewState] = useState<{
    product: BlindboxProduct;
    skuId: string | null;
  } | null>(null);

  const paidOrders = useMemo(
    () => buyerOrders.filter((order) => order.payment_status === "paid"),
    [buyerOrders]
  );

  const safeFeaturedIndex =
    blindboxes.length > 0 ? featuredIndex % blindboxes.length : 0;
  const featuredProduct = blindboxes[safeFeaturedIndex] ?? null;

  const featuredMedia = featuredProduct
    ? resolveBlindboxMedia({
        slug: featuredProduct.slug,
        title: featuredProduct.title,
        seriesName: featuredProduct.series_name,
        description: featuredProduct.description,
      }).primary
    : SITE_MEDIA.collections.blindbox;

  // Flatten real blindbox products + SKUs into high-density commercial cards
  const catalogEntries = useMemo<BlindboxCatalogEntry[]>(() => {
    const entries: BlindboxCatalogEntry[] = [];
    blindboxes.forEach((product, pIdx) => {
      if (product.skus.length === 0) {
        entries.push({
          key: product.id,
          product,
          sku: null,
          priceMinor: 0,
          availableQty: 0,
          isOutOfStock: true,
          popularityRank: pIdx * 100,
        });
        return;
      }
      product.skus.forEach((sku, sIdx) => {
        const availableQty = Math.max(sku.available_quantity ?? 0, 0);
        const isOutOfStock = availableQty < 1 || sku.status === "inactive";
        entries.push({
          key: `${product.id}:${sku.id}`,
          product,
          sku,
          priceMinor: sku.price_minor,
          availableQty,
          isOutOfStock,
          popularityRank: pIdx * 100 + sIdx,
        });
      });
    });
    return entries;
  }, [blindboxes]);

  // Dynamic Series options from real `blindboxes`
  const seriesOptions = useMemo(() => {
    const counts = new Map<string, number>();
    catalogEntries.forEach((entry) => {
      const label = entry.product.series_name?.trim() || "Phiên bản Tuyển chọn";
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [catalogEntries]);

  // Dynamic Category options from real `categories` + `blindboxes`
  const categoryOptions = useMemo(() => {
    return categories
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        count: catalogEntries.filter((entry) =>
          productMatchesCategory(entry.product, cat)
        ).length,
      }))
      .filter((item) => item.count > 0);
  }, [catalogEntries, categories]);

  const activeCategoryObj = useMemo(
    () => categories.find((cat) => cat.id === selectedCategory) ?? null,
    [categories, selectedCategory]
  );

  // Filter + Sort pipeline
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalogEntries.filter((entry) => {
      const seriesLabel =
        entry.product.series_name?.trim() || "Phiên bản Tuyển chọn";
      if (selectedSeries !== "all" && seriesLabel !== selectedSeries) {
        return false;
      }
      if (
        activeCategoryObj &&
        !productMatchesCategory(entry.product, activeCategoryObj)
      ) {
        return false;
      }
      if (!matchesPriceRange(entry.priceMinor, priceRange)) {
        return false;
      }
      if (inStockOnly && entry.isOutOfStock) {
        return false;
      }
      if (q) {
        const haystack = [
          entry.product.title,
          entry.product.series_name,
          entry.product.description,
          entry.product.slug,
          entry.sku?.sku_code,
          entry.sku?.variant_label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "price_asc") {
        return a.priceMinor - b.priceMinor || a.popularityRank - b.popularityRank;
      }
      if (sortBy === "price_desc") {
        return b.priceMinor - a.priceMinor || a.popularityRank - b.popularityRank;
      }
      if (sortBy === "stock_desc") {
        return (
          b.availableQty - a.availableQty || a.popularityRank - b.popularityRank
        );
      }
      // "popular": in-stock items prioritized first, then catalog order
      if (a.isOutOfStock !== b.isOutOfStock) {
        return a.isOutOfStock ? 1 : -1;
      }
      return a.popularityRank - b.popularityRank;
    });
    return sorted;
  }, [
    activeCategoryObj,
    catalogEntries,
    inStockOnly,
    priceRange,
    searchQuery,
    selectedSeries,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedSeries !== "all" ? 1 : 0) +
    (selectedCategory !== "all" ? 1 : 0) +
    (priceRange !== "all" ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  function resetFilters() {
    setSearchQuery("");
    setSelectedSeries("all");
    setSelectedCategory("all");
    setPriceRange("all");
    setInStockOnly(false);
    setSortBy("popular");
  }

  function triggerPreview(product?: BlindboxProduct | null) {
    const target = product ?? featuredProduct ?? blindboxes[0] ?? null;
    if (onOpenPreview && target) {
      onOpenPreview(target);
      return;
    }
    setSharedPreviewProduct(
      target ?? {
        id: "preview-series",
        title: "Hype2Hand Mystery Box Series",
        slug: "hype2hand-mystery-series",
        description:
          "Phiên bản xem trước trải nghiệm mở hộp Playful Premium chuẩn nguyên seal.",
        series_name: "Mystery Box Series",
        seal_condition: "factory_sealed",
        randomness_type: "blind_random",
        duplicates_possible: true,
        randomness_disclosure: null,
        skus: [],
      }
    );
  }

  function handleScrollToMallGrid() {
    if (typeof document !== "undefined") {
      document
        .getElementById("blindbox-mall-grid")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  async function handleAddSku(product: BlindboxProduct, sku: BlindboxSku) {
    setPendingAction({ skuId: sku.id, mode: "cart" });
    try {
      await addToCart(product, sku);
    } finally {
      setPendingAction((current) =>
        current?.skuId === sku.id ? null : current
      );
    }
  }

  async function handleBuyNowSku(product: BlindboxProduct, sku: BlindboxSku) {
    setPendingAction({ skuId: sku.id, mode: "buy" });
    try {
      await buyNow(product, sku, 1);
    } finally {
      setPendingAction((current) =>
        current?.skuId === sku.id ? null : current
      );
    }
  }

  return (
    <section
      className="h2h-section"
      id="blindbox"
      style={{
        paddingTop: "clamp(28px, 4vw, 44px)",
        background:
          "linear-gradient(180deg, #faf7f2 0%, #f8ede8 34%, #f3ede2 100%)",
        color: "var(--color-obsidian)",
      }}
    >
      <style>{BLINDBOX_SHOP_STYLES}</style>

      <div className="h2h-container">
        {/* 1. Playful Premium Mall Header Banner & Trust Commitment Strip */}
        <EditorialReveal>
          <div
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: "var(--radius-lg)",
              border: "1px solid rgba(182, 152, 115, 0.45)",
              background:
                "linear-gradient(135deg, #faf7f2 0%, #f8e7e0 48%, #ece5f6 100%)",
              padding: "clamp(20px, 3.2vw, 34px)",
              boxShadow: "0 18px 46px rgba(44, 35, 28, 0.07)",
            }}
          >
            {/* Subtle pastel atmospheric orbs */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "-60px",
                right: "-40px",
                width: "240px",
                height: "240px",
                borderRadius: "50%",
                background:
                  "radial-gradient(circle, rgba(215, 186, 224, 0.35) 0%, rgba(215, 186, 224, 0) 70%)",
                pointerEvents: "none",
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                bottom: "-70px",
                left: "20%",
                width: "220px",
                height: "220px",
                borderRadius: "50%",
                background:
                  "radial-gradient(circle, rgba(244, 208, 184, 0.38) 0%, rgba(244, 208, 184, 0) 70%)",
                pointerEvents: "none",
              }}
            />

            <div
              className="h2h-grid-2"
              style={{
                position: "relative",
                zIndex: 1,
                alignItems: "center",
                gap: "var(--space-24)",
              }}
            >
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  <span
                    className="h2h-badge"
                    style={{
                      background: "var(--color-obsidian)",
                      color: "var(--color-champagne)",
                      borderColor: "var(--color-obsidian)",
                    }}
                  >
                    H2H Mall
                  </span>
                  <span className="h2h-eyebrow">
                    BLINDBOX B2C · PLAYFUL PREMIUM
                  </span>
                </div>

                <h1
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(28px, 4vw, 44px)",
                    fontWeight: 600,
                    lineHeight: 1.08,
                    letterSpacing: "-0.02em",
                  }}
                >
                  Sàn Blindbox Nguyên Seal
                </h1>

                <p
                  style={{
                    margin: 0,
                    color: "var(--color-deep-brown)",
                    maxWidth: "540px",
                    fontSize: "15px",
                  }}
                >
                  Chọn Blindbox từ catalog H2H Mall, xem mã SKU, tồn kho và
                  thông tin ngẫu nhiên trước khi đặt hàng. Thanh toán hiện chưa
                  được kích hoạt.
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                    marginTop: "4px",
                  }}
                >
                  <LuxuryButtonMotion>
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-obsidian"
                      onClick={handleScrollToMallGrid}
                    >
                      Mua sắm Blindbox ↓
                    </button>
                  </LuxuryButtonMotion>

                  <a
                    className="h2h-btn h2h-btn-outline"
                    href="/blindbox/cards-preview"
                  >
                    Xem mẫu thẻ sưu tầm
                  </a>

                  {user && paidOrders.length > 0 ? (
                    <LuxuryButtonMotion>
                      <button
                        type="button"
                        className="h2h-btn h2h-btn-champagne"
                        onClick={() => setRevealOrder(paidOrders[0])}
                      >
                        Mở hộp Đơn hàng ({paidOrders.length})
                      </button>
                    </LuxuryButtonMotion>
                  ) : (
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-outline"
                      style={{
                        background: "rgba(250, 247, 242, 0.78)",
                        borderColor: "rgba(182, 152, 115, 0.65)",
                      }}
                      onClick={() => triggerPreview(featuredProduct)}
                    >
                      Xem trước Mở hộp (Preview)
                    </button>
                  )}
                </div>

                {blindboxes.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      marginTop: "4px",
                      fontSize: "12px",
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      color: "var(--color-taupe)",
                    }}
                  >
                    <span>
                      {String(safeFeaturedIndex + 1).padStart(2, "0")} /{" "}
                      {String(blindboxes.length).padStart(2, "0")}
                    </span>
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        width: "28px",
                        height: "1px",
                        background: "var(--color-champagne)",
                      }}
                    />
                    <span style={{ color: "var(--color-deep-brown)" }}>
                      {featuredProduct?.series_name || featuredProduct?.title}
                    </span>
                    {blindboxes.length > 1 && (
                      <div style={{ display: "inline-flex", gap: "6px" }}>
                        <button
                          type="button"
                          className="h2h-pill"
                          style={{ padding: "3px 9px", fontSize: "12px" }}
                          aria-label="Series trước"
                          onClick={() =>
                            setFeaturedIndex(
                              (prev) =>
                                (prev - 1 + blindboxes.length) %
                                blindboxes.length
                            )
                          }
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="h2h-pill"
                          style={{ padding: "3px 9px", fontSize: "12px" }}
                          aria-label="Series tiếp theo"
                          onClick={() =>
                            setFeaturedIndex(
                              (prev) => (prev + 1) % blindboxes.length
                            )
                          }
                        >
                          →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Studio Featured Visual (NO priority) */}
              <motion.div
                key={featuredMedia.src}
                initial={
                  prefersReduced
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 0.72, scale: 0.97 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  prefersReduced
                    ? REDUCED_TRANSITION
                    : MOTION_TRANSITION.pageTransition
                }
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "16 / 10",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  background: "rgba(250, 247, 242, 0.75)",
                  boxShadow: "0 18px 40px rgba(44, 35, 28, 0.12)",
                }}
              >
                <Image
                  src={featuredMedia.src}
                  alt={featuredMedia.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 520px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </motion.div>
            </div>

            {/* Shopee Mall-style Commitment Strip */}
            <div className="h2h-bb-trust-strip" style={{ position: "relative", zIndex: 1 }}>
              {[
                {
                  title: "H2H Mall",
                  desc: "Gian hàng B2C trực tiếp từ Hype2Hand",
                },
                {
                  title: "Thông tin sản phẩm",
                  desc: "Series và mã SKU hiển thị rõ ràng",
                },
                {
                  title: "Nguyên Seal",
                  desc: "Tem niêm phong chuẩn nhà sản xuất",
                },
                {
                  title: "Công khai Tỷ lệ",
                  desc: "Minh bạch cơ chế ngẫu nhiên & trùng lặp",
                },
              ].map((badge) => (
                <div className="h2h-bb-trust-item" key={badge.title}>
                  <span
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      background: "var(--color-obsidian)",
                      color: "var(--color-champagne)",
                      flexShrink: 0,
                    }}
                  >
                    <ShieldCheckIcon />
                  </span>
                  <div style={{ lineHeight: 1.25 }}>
                    <div style={{ fontSize: "12px", fontWeight: 700 }}>
                      {badge.title}
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--color-taupe)" }}>
                      {badge.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </EditorialReveal>

        {/* 2. Commercial Search Bar + Quick Sort Bar */}
        <div
          id="blindbox-mall-grid"
          style={{ marginTop: "clamp(24px, 3.5vw, 36px)" }}
        >
          <div className="h2h-bb-toolbar">
            <div className="h2h-bb-search-wrap">
              <span
                style={{
                  position: "absolute",
                  left: "13px",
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
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm Blindbox, series, mã SKU..."
                aria-label="Tìm Blindbox, series, mã SKU"
                style={{
                  paddingLeft: "38px",
                  paddingRight: searchQuery ? "64px" : "14px",
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="h2h-text-action"
                  onClick={() => setSearchQuery("")}
                  style={{
                    position: "absolute",
                    right: "10px",
                    padding: "4px 8px",
                  }}
                >
                  Xóa
                </button>
              )}
            </div>

            <div className="h2h-bb-sort-group" role="group" aria-label="Sắp xếp nhanh">
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--color-taupe)",
                  marginRight: "2px",
                }}
              >
                Sắp xếp:
              </span>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={active ? "h2h-pill h2h-pill-active" : "h2h-pill"}
                    style={{ padding: "7px 12px", fontSize: "12px" }}
                    onClick={() => setSortBy(opt.value)}
                  >
                    {opt.label}
                  </button>
                );
              })}

              <button
                type="button"
                className="h2h-pill h2h-bb-mobile-filter-btn"
                onClick={() => setFilterDrawerOpen(true)}
                style={{
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 12px",
                  fontSize: "12px",
                  fontWeight: 700,
                  borderColor: "var(--color-obsidian)",
                }}
              >
                <FilterIcon />
                <span>
                  Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </span>
              </button>
            </div>
          </div>

          {/* Active Results & Filter Summary Strip */}
          <div
            style={{
              marginTop: "12px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              fontSize: "13px",
              color: "var(--color-taupe)",
            }}
          >
            <span>
              Hiển thị{" "}
              <strong style={{ color: "var(--color-obsidian)" }}>
                {filteredEntries.length}
              </strong>{" "}
              / {catalogEntries.length} phiên bản Blindbox B2C
            </span>

            {activeFilterCount > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {selectedSeries !== "all" && (
                  <button
                    type="button"
                    className="h2h-pill"
                    style={{ padding: "4px 10px", fontSize: "11px" }}
                    onClick={() => setSelectedSeries("all")}
                  >
                    Series: {selectedSeries} ×
                  </button>
                )}
                {activeCategoryObj && (
                  <button
                    type="button"
                    className="h2h-pill"
                    style={{ padding: "4px 10px", fontSize: "11px" }}
                    onClick={() => setSelectedCategory("all")}
                  >
                    Danh mục: {activeCategoryObj.name} ×
                  </button>
                )}
                {priceRange !== "all" && (
                  <button
                    type="button"
                    className="h2h-pill"
                    style={{ padding: "4px 10px", fontSize: "11px" }}
                    onClick={() => setPriceRange("all")}
                  >
                    {
                      PRICE_RANGE_OPTIONS.find((o) => o.value === priceRange)
                        ?.label
                    }{" "}
                    ×
                  </button>
                )}
                {inStockOnly && (
                  <button
                    type="button"
                    className="h2h-pill"
                    style={{ padding: "4px 10px", fontSize: "11px" }}
                    onClick={() => setInStockOnly(false)}
                  >
                    Chỉ còn hàng ×
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 3. Shopee-Style Layout: Desktop Sidebar + High-Density Product Grid */}
          <div className="h2h-bb-shop-layout">
            {/* Desktop Filter Sidebar */}
            <aside
              className="h2h-bb-sidebar"
              aria-label="Bộ lọc danh mục Blindbox"
            >
              <BlindboxFilterControls
                seriesOptions={seriesOptions}
                categoryOptions={categoryOptions}
                selectedSeries={selectedSeries}
                selectedCategory={selectedCategory}
                priceRange={priceRange}
                inStockOnly={inStockOnly}
                activeFilterCount={activeFilterCount}
                onSelectSeries={setSelectedSeries}
                onSelectCategory={setSelectedCategory}
                onSelectPriceRange={setPriceRange}
                onToggleInStock={setInStockOnly}
                onReset={resetFilters}
              />
            </aside>

            {/* Product Grid */}
            <div>
              {loadingCatalog ? (
                <div className="h2h-empty-state">
                  Đang tải danh mục Blindbox nguyên seal...
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="h2h-empty-state" style={{ display: "grid", gap: "12px", justifyItems: "center" }}>
                  <div>
                    Không tìm thấy sản phẩm Blindbox khớp với bộ lọc hiện tại.
                  </div>
                  <button
                    type="button"
                    className="h2h-btn h2h-btn-obsidian"
                    onClick={resetFilters}
                  >
                    Xóa bộ lọc & Xem tất cả
                  </button>
                </div>
              ) : (
                <div className="h2h-bb-product-grid">
                  {filteredEntries.map((entry, index) => {
                    const { product, sku, priceMinor, availableQty, isOutOfStock } =
                      entry;
                    const media = resolveBlindboxMedia({
                      slug: product.slug,
                      title: product.title,
                      seriesName: product.series_name,
                      description: product.description,
                    });
                    const wishlistKey = sku
                      ? `blindbox:${sku.id}`
                      : `blindbox:${product.id}`;
                    const wishlisted = isWishlisted(wishlistKey);
                    const isAddingCart =
                      sku !== null &&
                      pendingAction?.skuId === sku.id &&
                      pendingAction.mode === "cart";
                    const isBuyingNow =
                      sku !== null &&
                      pendingAction?.skuId === sku.id &&
                      pendingAction.mode === "buy";

                    // Stock bar ratio (visual cap at 20 units for commercial urgency bar)
                    const stockPercent = isOutOfStock
                      ? 0
                      : Math.min(100, Math.max(12, Math.round((availableQty / 20) * 100)));

                    return (
                      <EditorialReveal key={entry.key} delay={Math.min(index * 0.04, 0.24)}>
                        <CollectibleCardMotion>
                          <article
                            className="h2h-card"
                            style={{
                              height: "100%",
                              background: "var(--color-ivory)",
                              borderColor: "rgba(182, 152, 115, 0.42)",
                            }}
                          >
                            {/* Studio Image Frame + Hover Secondary Preview */}
                            <div
                              className="h2h-bb-card-media-box"
                              onClick={() =>
                                setQuickViewState({
                                  product,
                                  skuId: sku?.id ?? null,
                                })
                              }
                            >
                              <Image
                                src={media.primary.src}
                                alt={media.primary.alt}
                                fill
                                sizes="(max-width: 580px) 100vw, (max-width: 1180px) 50vw, 320px"
                                quality={85}
                                style={{ objectFit: "cover" }}
                              />
                              {media.secondary && (
                                <Image
                                  src={media.secondary.src}
                                  alt={media.secondary.alt}
                                  fill
                                  sizes="(max-width: 580px) 100vw, (max-width: 1180px) 50vw, 320px"
                                  quality={80}
                                  className="h2h-bb-card-secondary-img"
                                  style={{ objectFit: "cover" }}
                                />
                              )}

                              {/* Top Left Badges: H2H Mall / Limited / Original Seal */}
                              <div
                                style={{
                                  position: "absolute",
                                  top: "10px",
                                  left: "10px",
                                  zIndex: 2,
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "5px",
                                }}
                              >
                                <span
                                  className="h2h-badge"
                                  style={{
                                    background: "var(--color-obsidian)",
                                    color: "var(--color-champagne)",
                                    borderColor: "var(--color-obsidian)",
                                    fontSize: "10px",
                                    padding: "3px 8px",
                                  }}
                                >
                                  H2H Mall
                                </span>
                                <span
                                  className="h2h-badge h2h-badge-limited"
                                  style={{
                                    fontSize: "10px",
                                    padding: "3px 8px",
                                    background: "rgba(250, 247, 242, 0.92)",
                                  }}
                                >
                                  Limited
                                </span>
                                <span
                                  className={
                                    isOutOfStock
                                      ? "h2h-badge h2h-badge-sold"
                                      : "h2h-badge h2h-badge-new"
                                  }
                                  style={{ fontSize: "10px", padding: "3px 8px" }}
                                >
                                  {isOutOfStock ? "Hết hàng" : "Original Seal"}
                                </span>
                              </div>

                              {/* Top Right Wishlist Heart */}
                              <motion.button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleWishlist(
                                    wishlistKey,
                                    sku
                                      ? `${product.title} (${sku.sku_code})`
                                      : product.title
                                  );
                                }}
                                aria-label={
                                  wishlisted
                                    ? `Bỏ yêu thích ${product.title}`
                                    : `Lưu ${product.title} vào yêu thích`
                                }
                                aria-pressed={wishlisted}
                                whileTap={
                                  prefersReduced ? undefined : { scale: 0.85 }
                                }
                                transition={
                                  prefersReduced
                                    ? REDUCED_TRANSITION
                                    : MOTION_TRANSITION.buttonHover
                                }
                                style={{
                                  position: "absolute",
                                  top: "10px",
                                  right: "10px",
                                  zIndex: 2,
                                  width: "34px",
                                  height: "34px",
                                  borderRadius: "50%",
                                  border: wishlisted
                                    ? "1px solid #9e3e2c"
                                    : "1px solid rgba(215, 200, 180, 0.9)",
                                  background: "rgba(250, 247, 242, 0.94)",
                                  color: wishlisted
                                    ? "#9e3e2c"
                                    : "var(--color-obsidian)",
                                  display: "grid",
                                  placeItems: "center",
                                  cursor: "pointer",
                                  boxShadow: "0 4px 12px rgba(20, 17, 15, 0.12)",
                                }}
                              >
                                <HeartIcon filled={wishlisted} />
                              </motion.button>
                            </div>

                            {/* High-Density Card Body */}
                            <div
                              className="h2h-card-body"
                              style={{ padding: "16px", gap: "8px" }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "8px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <span
                                  className="h2h-eyebrow"
                                  style={{ fontSize: "10px" }}
                                >
                                  {product.series_name || "Mystery Box Series"}
                                </span>
                                {sku && (
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 600,
                                      padding: "2px 7px",
                                      borderRadius: "var(--radius-pill)",
                                      background: "var(--color-warm-cream)",
                                      border: "1px solid var(--color-sand)",
                                      color: "var(--color-deep-brown)",
                                    }}
                                  >
                                    {sku.sku_code}
                                  </span>
                                )}
                              </div>

                              <h3
                                className="h2h-serif"
                                onClick={() =>
                                  setQuickViewState({
                                    product,
                                    skuId: sku?.id ?? null,
                                  })
                                }
                                style={{
                                  margin: 0,
                                  fontSize: "19px",
                                  fontWeight: 600,
                                  lineHeight: 1.25,
                                  cursor: "pointer",
                                }}
                              >
                                {product.title}
                              </h3>

                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "var(--color-taupe)",
                                  fontWeight: 500,
                                }}
                              >
                                Phiên bản:{" "}
                                <strong style={{ color: "var(--color-deep-brown)" }}>
                                  {sku?.variant_label || "Phiên bản Tiêu chuẩn"}
                                </strong>
                              </div>

                              {/* Compact Randomness & Seal Disclosure */}
                              <div
                                style={{
                                  padding: "9px 10px",
                                  borderRadius: "var(--radius-sm)",
                                  background:
                                    "linear-gradient(135deg, rgba(248, 232, 224, 0.55) 0%, rgba(236, 229, 246, 0.55) 100%)",
                                  border: "1px solid rgba(215, 200, 180, 0.85)",
                                  display: "grid",
                                  gap: "3px",
                                  fontSize: "11.5px",
                                  color: "var(--color-deep-brown)",
                                }}
                              >
                                <div>
                                  Seal:{" "}
                                  <strong>
                                    {formatSealCondition(product.seal_condition)}
                                  </strong>
                                </div>
                                <div>
                                  Cơ chế:{" "}
                                  <strong>
                                    {formatRandomnessType(product.randomness_type)}
                                  </strong>
                                </div>
                                <div>
                                  Trùng lặp:{" "}
                                  <strong>
                                    {product.duplicates_possible
                                      ? "Có thể trùng khi mua lẻ"
                                      : "Không trùng lặp"}
                                  </strong>
                                </div>
                              </div>

                              {/* Prominent Price & Stock Bar */}
                              <div
                                style={{
                                  marginTop: "4px",
                                  display: "grid",
                                  gap: "6px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "baseline",
                                    justifyContent: "space-between",
                                    gap: "8px",
                                  }}
                                >
                                  <strong
                                    style={{
                                      fontSize: "20px",
                                      fontWeight: 700,
                                      color: "var(--color-obsidian)",
                                    }}
                                  >
                                    {sku
                                      ? formatVnd(priceMinor)
                                      : "Đang cập nhật"}
                                  </strong>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: 700,
                                      color: isOutOfStock
                                        ? "var(--status-danger)"
                                        : availableQty <= 3
                                          ? "#a65928"
                                          : "var(--status-success)",
                                    }}
                                  >
                                    {isOutOfStock
                                      ? "Hết hàng"
                                      : `Còn ${availableQty} hộp`}
                                  </span>
                                </div>

                                {/* Shopee-style inventory progress bar */}
                                <div
                                  aria-hidden="true"
                                  style={{
                                    height: "6px",
                                    borderRadius: "999px",
                                    background: "var(--color-warm-cream)",
                                    overflow: "hidden",
                                    border: "1px solid rgba(215, 200, 180, 0.7)",
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${stockPercent}%`,
                                      height: "100%",
                                      borderRadius: "999px",
                                      background: isOutOfStock
                                        ? "var(--status-danger)"
                                        : "linear-gradient(90deg, var(--color-champagne) 0%, var(--color-deep-brown) 100%)",
                                    }}
                                  />
                                </div>
                              </div>

                              {/* 3 Clear Commercial Actions */}
                              <div className="h2h-bb-card-actions">
                                <button
                                  type="button"
                                  className="h2h-btn h2h-btn-ghost h2h-btn-full"
                                  style={{ minHeight: "38px", padding: "8px 12px", fontSize: "12px" }}
                                  onClick={() =>
                                    setQuickViewState({
                                      product,
                                      skuId: sku?.id ?? null,
                                    })
                                  }
                                >
                                  Xem nhanh / Xác suất
                                </button>

                                <div className="h2h-bb-card-buy-row">
                                  <button
                                    type="button"
                                    className="h2h-btn h2h-btn-outline"
                                    style={{
                                      minHeight: "40px",
                                      padding: "8px 10px",
                                      fontSize: "12px",
                                    }}
                                    disabled={
                                      !sku ||
                                      isOutOfStock ||
                                      pendingAction?.skuId === sku?.id
                                    }
                                    onClick={() =>
                                      sku && void handleAddSku(product, sku)
                                    }
                                  >
                                    {isAddingCart
                                      ? "Đang thêm..."
                                      : "Thêm vào giỏ"}
                                  </button>

                                  <button
                                    type="button"
                                    className="h2h-btn h2h-btn-obsidian"
                                    style={{
                                      minHeight: "40px",
                                      padding: "8px 10px",
                                      fontSize: "12px",
                                    }}
                                    disabled={
                                      !sku ||
                                      isOutOfStock ||
                                      pendingAction?.skuId === sku?.id
                                    }
                                    onClick={() =>
                                      sku && void handleBuyNowSku(product, sku)
                                    }
                                  >
                                    {isOutOfStock
                                      ? "Hết hàng"
                                      : isBuyingNow
                                        ? "Đang chuyển..."
                                        : "Mua ngay"}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                        </CollectibleCardMotion>
                      </EditorialReveal>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4. Mystery Unboxing Lounge (6-Stage Experience) */}
        <EditorialReveal delay={0.08}>
          <div
            id="blindbox-unboxing-lounge"
            style={{
              position: "relative",
              overflow: "hidden",
              marginTop: "clamp(36px, 5vw, 56px)",
              borderRadius: "var(--radius-lg)",
              padding: "clamp(24px, 4vw, 40px)",
              background:
                "linear-gradient(135deg, #161210 0%, #2c231c 56%, #3f2d27 100%)",
              color: "var(--color-ivory)",
              border: "1px solid rgba(182, 152, 115, 0.4)",
              boxShadow: "0 24px 56px rgba(20, 17, 15, 0.24)",
            }}
          >
            {/* Warm golden halo */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "-50px",
                left: "12%",
                width: "300px",
                height: "300px",
                borderRadius: "50%",
                background:
                  "radial-gradient(circle, rgba(235, 194, 134, 0.2) 0%, rgba(235, 194, 134, 0) 72%)",
                pointerEvents: "none",
              }}
            />

            <div
              className="h2h-grid-2"
              style={{
                position: "relative",
                zIndex: 1,
                alignItems: "center",
                gap: "var(--space-32)",
              }}
            >
              {/* Glow Box Visual (NO priority) */}
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "16 / 10",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  boxShadow: "0 18px 40px rgba(0, 0, 0, 0.35)",
                }}
              >
                <Image
                  src={SITE_MEDIA.blindboxSeries.unboxGlow.src}
                  alt={SITE_MEDIA.blindboxSeries.unboxGlow.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 520px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </div>

              {/* Invitation & Order Reveal Actions */}
              <div style={{ display: "grid", gap: "var(--space-16)" }}>
                <span
                  className="h2h-eyebrow"
                  style={{ color: "var(--color-champagne)" }}
                >
                  MYSTERY UNBOXING LOUNGE · HYPE2HAND
                </span>

                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(26px, 3vw, 36px)",
                    lineHeight: 1.15,
                  }}
                >
                  Phòng Mở Hộp 6 Giai Đoạn
                </h2>

                {user && paidOrders.length > 0 ? (
                  <>
                    <p
                      style={{
                        margin: 0,
                        color: "var(--color-sand)",
                        fontSize: "14px",
                      }}
                    >
                      Bạn đang có{" "}
                      <strong style={{ color: "var(--color-ivory)" }}>
                        {paidOrders.length} đơn hàng đã thanh toán
                      </strong>{" "}
                      sẵn sàng kích hoạt trải nghiệm mở hộp 6 giai đoạn gắn với
                      phân bổ hệ thống.
                    </p>

                    <div style={{ display: "grid", gap: "10px" }}>
                      {paidOrders.slice(0, 3).map((order) => (
                        <div
                          key={order.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            flexWrap: "wrap",
                            padding: "12px 14px",
                            borderRadius: "var(--radius-sm)",
                            background: "rgba(250, 247, 242, 0.08)",
                            border: "1px solid rgba(182, 152, 115, 0.38)",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: "14px" }}>
                              Đơn {order.order_number}
                            </div>
                            <div
                              style={{
                                fontSize: "12px",
                                color: "var(--color-sand)",
                              }}
                            >
                              {formatVnd(order.total_minor)} ·{" "}
                              {order.payment_status}
                            </div>
                          </div>
                          <LuxuryButtonMotion>
                            <button
                              type="button"
                              className="h2h-btn h2h-btn-champagne"
                              onClick={() => setRevealOrder(order)}
                            >
                              Mở hộp Đơn hàng của bạn
                            </button>
                          </LuxuryButtonMotion>
                        </div>
                      ))}
                    </div>

                    <div>
                      <button
                        type="button"
                        className="h2h-btn h2h-btn-outline"
                        style={{
                          borderColor: "rgba(215, 200, 180, 0.55)",
                          color: "var(--color-ivory)",
                        }}
                        onClick={() => triggerPreview(featuredProduct)}
                      >
                        Xem trước Trải nghiệm Mở hộp (Preview)
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p
                      style={{
                        margin: 0,
                        color: "var(--color-sand)",
                        fontSize: "14px",
                      }}
                    >
                      Thanh toán hiện chưa kích hoạt. Trải nghiệm mở hộp đang
                      gắn với đơn hàng;
                      biến thể sản phẩm cụ thể hiện chưa được phân bổ trong hệ
                      thống. Bạn cũng có thể xem trước hiệu ứng.
                    </p>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "12px",
                      }}
                    >
                      <LuxuryButtonMotion>
                        <button
                          type="button"
                          className="h2h-btn h2h-btn-champagne"
                          onClick={
                            cartCount > 0
                              ? () => setCartDrawerOpen(true)
                              : handleScrollToMallGrid
                          }
                        >
                          {cartCount > 0
                            ? `Thanh toán Giỏ hàng (${cartCount})`
                            : "Chọn mua Blindbox ngay"}
                        </button>
                      </LuxuryButtonMotion>

                      <button
                        type="button"
                        className="h2h-btn h2h-btn-outline"
                        style={{
                          borderColor: "rgba(215, 200, 180, 0.55)",
                          color: "var(--color-ivory)",
                        }}
                        onClick={() => triggerPreview(featuredProduct)}
                      >
                        Xem trước Trải nghiệm Mở hộp (Preview)
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </EditorialReveal>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatedDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        className="h2h-drawer-panel"
        ariaLabel="Bộ lọc Sàn Blindbox"
      >
        <div className="h2h-drawer-header">
          <div>
            <span className="h2h-eyebrow">H2H MALL FILTER</span>
            <h2 className="h2h-drawer-title">Lọc Blindbox</h2>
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

        <div style={{ marginTop: "var(--space-24)" }}>
          <BlindboxFilterControls
            seriesOptions={seriesOptions}
            categoryOptions={categoryOptions}
            selectedSeries={selectedSeries}
            selectedCategory={selectedCategory}
            priceRange={priceRange}
            inStockOnly={inStockOnly}
            activeFilterCount={activeFilterCount}
            onSelectSeries={setSelectedSeries}
            onSelectCategory={setSelectedCategory}
            onSelectPriceRange={setPriceRange}
            onToggleInStock={setInStockOnly}
            onReset={resetFilters}
          />
        </div>

        <div style={{ marginTop: "var(--space-24)" }}>
          <button
            type="button"
            className="h2h-btn h2h-btn-obsidian h2h-btn-full"
            onClick={() => setFilterDrawerOpen(false)}
          >
            Xem {filteredEntries.length} sản phẩm
          </button>
        </div>
      </AnimatedDrawer>

      {/* Quick View & Randomness Disclosure Modal */}
      <BlindboxQuickViewModal
        key={
          quickViewState
            ? `${quickViewState.product.id}:${quickViewState.skuId ?? "none"}`
            : "closed"
        }
        product={quickViewState?.product ?? null}
        initialSkuId={quickViewState?.skuId ?? null}
        onClose={() => setQuickViewState(null)}
        onPreviewUnbox={(prod) => triggerPreview(prod)}
      />
    </section>
  );
}
