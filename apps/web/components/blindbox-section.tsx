"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AnimatedDrawer,
  AnimatedModal,
  CollectibleCardMotion,
  EditorialReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { formatVnd, listCollectorCatalog } from "@/lib/api";
import { resolveBlindboxMedia, SITE_MEDIA } from "@/lib/catalog-media";
import { MOTION_EASE, MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";
import type {
  BlindboxProduct,
  BlindboxSku,
  BuyerOrderItem,
  CategoryItem,
  CollectorCardItem,
  CollectorCatalogItem,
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
  if (normalized.includes("verified") || normalized.includes("re_loved")) {
    return `Nguyên seal kiểm định Hype2Hand (${value})`;
  }
  if (normalized.includes("factory") || normalized.includes("seal")) {
    return `Nguyên seal kiểm định (${value})`;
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

const INSPECTION_HIGHLIGHT_KEYS = [
  "condition_grade",
  "sanitization",
  "upcycled_ratio",
  "card_set",
] as const;

const DISCLOSURE_KEY_LABELS: Record<string, string> = {
  condition_grade: "Phân hạng độ mới",
  sanitization: "Vệ sinh & khử khuẩn",
  upcycled_ratio: "Tỷ lệ đồ cũ / tái chế",
  card_set: "Bộ thẻ đính kèm",
  rule: "Quy tắc phân bổ",
  allocation: "Cơ chế cấp phát",
  duplicates_possible: "Khả năng trùng lặp",
};

function formatDisclosureValue(val: unknown): string {
  if (typeof val === "boolean") {
    return val ? "Có" : "Không";
  }
  if (typeof val === "string" || typeof val === "number") {
    return String(val);
  }
  return JSON.stringify(val);
}

function extractInspectionHighlights(
  disclosure: Record<string, unknown> | null
): Array<{ key: string; label: string; value: string }> {
  if (!disclosure) return [];
  const highlights: Array<{ key: string; label: string; value: string }> = [];
  for (const key of INSPECTION_HIGHLIGHT_KEYS) {
    const val = disclosure[key];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      highlights.push({
        key,
        label: DISCLOSURE_KEY_LABELS[key] ?? key,
        value: formatDisclosureValue(val),
      });
    }
  }
  return highlights;
}

function formatDisclosureEntries(
  disclosure: Record<string, unknown> | null
): Array<{ label: string; value: string }> {
  if (!disclosure) return [];
  const highlightSet = new Set<string>(INSPECTION_HIGHLIGHT_KEYS);
  return Object.entries(disclosure)
    .filter(([key]) => !highlightSet.has(key))
    .map(([key, val]) => ({
      label: DISCLOSURE_KEY_LABELS[key] ?? key.replace(/_/g, " "),
      value: formatDisclosureValue(val),
    }));
}

function getRarityDisplayMeta(rarity: string): {
  label: string;
  bg: string;
  color: string;
  border: string;
} {
  switch (rarity.toLowerCase()) {
    case "secret":
      return {
        label: "SECRET",
        bg: "#17191f",
        color: "#d3e2df",
        border: "rgba(211, 226, 223, 0.55)",
      };
    case "ultra":
    case "ultra_legendary":
      return {
        label: "ULTRA LEGENDARY",
        bg: "#34283d",
        color: "#dab57e",
        border: "rgba(218, 181, 126, 0.55)",
      };
    case "legendary":
      return {
        label: "LEGENDARY",
        bg: "#f1e8cc",
        color: "#7a5820",
        border: "rgba(162, 122, 53, 0.5)",
      };
    case "rare":
      return {
        label: "RARE",
        bg: "#edf4f5",
        color: "#274457",
        border: "rgba(76, 120, 151, 0.45)",
      };
    default:
      return {
        label: rarity.toUpperCase() || "NORMAL",
        bg: "#f3f0e5",
        color: "#31453b",
        border: "rgba(85, 117, 97, 0.45)",
      };
  }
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
  const catSlug = category.slug.trim().toLowerCase();
  const prodCatSlug = product.category_slug?.trim().toLowerCase();
  if (prodCatSlug) {
    return prodCatSlug === catSlug;
  }
  const catName = category.name.trim().toLowerCase();
  const prodCatName = product.category_name?.trim().toLowerCase();
  if (prodCatName && prodCatName === catName) {
    return true;
  }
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
  collectorCards,
  onSaveAndClose,
  onCloseOnly,
}: {
  revealOrder: BuyerOrderItem | null;
  previewProduct: BlindboxProduct | null;
  collectorCards: CollectorCardItem[];
  onSaveAndClose: (orderId?: string) => void;
  onCloseOnly: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState<RevealStage>("ready");
  const [savingCollect, setSavingCollect] = useState(false);
  const [showDieline, setShowDieline] = useState(false);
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
        categorySlug: previewProduct.category_slug,
        categoryName: previewProduct.category_name,
      }).primary;
    }
    return SITE_MEDIA.packaging.box3d;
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
              ? "HYPE2HAND RE-LOVED BLIND BOX · ĐƠN HÀNG ĐÃ THANH TOÁN"
              : "HYPE2HAND RE-LOVED BLIND BOX · CHẾ ĐỘ XEM TRƯỚC"}
          </span>
          <h2 className="h2h-modal-title">
            {isRealOrder && revealOrder
              ? `Mở hộp Đơn ${revealOrder.order_number}`
              : previewProduct
                ? `Xem trước: ${previewProduct.title}`
                : "Trải nghiệm Mở hộp Blindbox Đồ Cũ"}
          </h2>
          <p className="h2h-modal-subtitle">
            {isRealOrder
              ? "Hộp đồ cũ tuyển chọn & tái chế đã khử khuẩn UV-C và đóng gói nguyên seal; thẻ sưu tầm Lucky 64 được hệ thống cấp sau khi thanh toán."
              : "Bản xem trước bao bì HYPE2HAND RE-LOVED BLIND BOX — chưa tạo đơn hàng."}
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
                  src={SITE_MEDIA.packaging.box3d.src}
                  alt={SITE_MEDIA.packaging.box3d.alt}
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
                HYPE2HAND RE-LOVED BLIND BOX · Đang mở seal kiểm định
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
                    showDieline
                      ? SITE_MEDIA.packaging.dieline.src
                      : isRealOrder
                        ? SITE_MEDIA.packaging.box3d.src
                        : visualMedia.src
                  }
                  alt={
                    showDieline
                      ? SITE_MEDIA.packaging.dieline.alt
                      : isRealOrder
                        ? SITE_MEDIA.packaging.box3d.alt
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
                    Đơn hàng đã thanh toán · Re-Loved Nguyên Seal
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

                  {collectorCards.length > 0 && (
                    <div
                      style={{
                        display: "grid",
                        gap: "6px",
                        padding: "10px 12px",
                        borderRadius: "var(--radius-sm)",
                        background: "rgba(182, 152, 115, 0.14)",
                        border: "1px solid rgba(182, 152, 115, 0.45)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "var(--color-deep-brown)",
                        }}
                      >
                        Thẻ sưu tầm đã nhận ({collectorCards.length})
                      </div>
                      <div style={{ display: "grid", gap: "6px", maxHeight: "132px", overflowY: "auto" }}>
                        {collectorCards.slice(0, 4).map((card) => {
                          const rarityMeta = getRarityDisplayMeta(card.rarity);
                          return (
                            <div
                              key={card.id}
                              style={{
                                padding: "7px 9px",
                                borderRadius: "var(--radius-sm)",
                                background: "var(--color-ivory)",
                                border: "1px solid var(--color-sand)",
                                fontSize: "12px",
                                display: "grid",
                                gap: "2px",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "6px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <strong>
                                  #{String(card.card_number).padStart(2, "0")} · {card.title}
                                </strong>
                                <span
                                  style={{
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    padding: "2px 6px",
                                    borderRadius: "999px",
                                    background: rarityMeta.bg,
                                    color: rarityMeta.color,
                                    border: `1px solid ${rarityMeta.border}`,
                                  }}
                                >
                                  {rarityMeta.label} · {card.serial_prefix}
                                </span>
                              </div>
                              {card.wish_message && (
                                <div style={{ fontSize: "11.5px", color: "var(--color-taupe)", fontStyle: "italic" }}>
                                  “{card.wish_message}”
                                </div>
                              )}
                            </div>
                          );
                        })}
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
                    Đơn hàng <strong>{revealOrder.order_number}</strong> được
                    đóng gói trong hộp <strong>HYPE2HAND RE-LOVED BLIND BOX</strong>{" "}
                    đã vệ sinh khử khuẩn và niêm phong nguyên seal.
                  </p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px" }}>
                  <span className="h2h-badge h2h-badge-limited">
                    Preview Bao Bì &amp; Mở Hộp
                  </span>
                  <h3
                    className="h2h-serif"
                    style={{ margin: 0, fontSize: "22px", lineHeight: 1.2 }}
                  >
                    {previewProduct?.title || "HYPE2HAND RE-LOVED BLIND BOX"}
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
                          {previewProduct.series_name || "Hype2Hand ReLoved"}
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
                    Bản xem trước bao bì 3D &amp; khuôn Dieline — đặt mua và thanh
                    toán đơn để nhận thẻ sưu tầm Lucky 64 từ server.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal Footer (Stage 6 confirmation action & Dieline toggle) */}
      <div
        className="h2h-modal-footer"
        style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="h2h-btn h2h-btn-outline"
            onClick={() => setShowDieline((prev) => !prev)}
          >
            {showDieline
              ? "Xem hộp 3D Re-Loved"
              : "Thiết kế Dieline bao bì"}
          </button>
          <a
            href={SITE_MEDIA.packaging.dieline.src}
            target="_blank"
            rel="noopener noreferrer"
            className="h2h-text-action"
          >
            Mở ảnh Dieline (/images/packaging-dieline.jpg) ↗
          </a>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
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
    </div>
  );
}

export function BlindboxRevealModal({
  previewProduct: previewProductProp,
  onClosePreview,
}: BlindboxRevealModalProps = {}) {
  const { revealOrder, setRevealOrder, collectorCards, notify } = useStore();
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
      ariaLabel="Studio Mở hộp Blindbox Đồ Cũ Hype2Hand"
    >
      {modalKey && (
        <RevealStageExperience
          key={modalKey}
          revealOrder={revealOrder}
          previewProduct={activePreview}
          collectorCards={collectorCards}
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
      categorySlug: product.category_slug,
      categoryName: product.category_name,
    });
  }, [product]);

  const inspectionHighlights = useMemo(
    () => (product ? extractInspectionHighlights(product.randomness_disclosure) : []),
    [product]
  );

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
      : media?.primary ?? SITE_MEDIA.packaging.box3d;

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
                  <span className="h2h-badge h2h-badge-limited">
                    {product.category_name || "Re-Loved"}
                  </span>
                  <span
                    className={
                      isOutOfStock
                        ? "h2h-badge h2h-badge-sold"
                        : "h2h-badge h2h-badge-live"
                    }
                  >
                    {isOutOfStock ? "Hết hàng" : "Re-Loved Nguyên Seal"}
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
                  Hồ sơ Kiểm định Đồ Cũ &amp; Công khai Ngẫu nhiên
                </div>
                {inspectionHighlights.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
                      gap: "8px",
                      padding: "10px 12px",
                      borderBottom: "1px solid rgba(215, 200, 180, 0.65)",
                      background: "rgba(250, 247, 242, 0.72)",
                    }}
                  >
                    {inspectionHighlights.map((item) => (
                      <div
                        key={item.key}
                        style={{
                          padding: "8px 10px",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--color-ivory)",
                          border: "1px solid rgba(215, 200, 180, 0.85)",
                          display: "grid",
                          gap: "3px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            color: "var(--color-taupe)",
                          }}
                        >
                          {item.label}
                        </span>
                        <strong
                          style={{
                            fontSize: "12.5px",
                            color: "var(--color-obsidian)",
                            lineHeight: 1.35,
                          }}
                        >
                          {item.value}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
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
                  Giữ tồn kho 30 phút khi tạo đơn · Thanh toán VietQR hoặc COD · Tặng thẻ Lucky 64.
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
    collectorCards,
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
  const [dielineModalOpen, setDielineModalOpen] = useState(false);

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
        categorySlug: featuredProduct.category_slug,
        categoryName: featuredProduct.category_name,
      }).primary
    : SITE_MEDIA.packaging.box3d;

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
                    BLINDBOX ĐỒ CŨ &amp; TÁI CHẾ · HYPE2HAND RE-LOVED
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
                  Sàn Blindbox Đồ Cũ Tuyển Chọn &amp; Tái Chế
                </h1>

                <p
                  style={{
                    margin: 0,
                    color: "var(--color-deep-brown)",
                    maxWidth: "560px",
                    fontSize: "15px",
                  }}
                >
                  Thu mua đồ cũ tuyển chọn qua 10 danh mục, vệ sinh khử khuẩn UV-C
                  99.9%, phân hạng độ mới minh bạch và đóng gói lại nguyên seal trong
                  hộp <strong>HYPE2HAND RE-LOVED BLIND BOX</strong>. Thanh toán VietQR
                  hoặc COD — nhận ngay thẻ sưu tầm Lucky 64 sau khi hoàn tất đơn.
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
                  title: "Thu mua & Tuyển chọn",
                  desc: "Đồ cũ & vật phẩm tái chế từ 10 danh mục",
                },
                {
                  title: "Khử khuẩn UV-C 99.9%",
                  desc: "Làm sạch chuyên sâu, phân hạng độ mới 85%–98%",
                },
                {
                  title: "Bao bì Nguyên Seal",
                  desc: "Đóng gói hộp HYPE2HAND RE-LOVED BLIND BOX",
                },
                {
                  title: "Thẻ Lucky 64 Minh bạch",
                  desc: "Giữ tồn kho 30 phút · Cấp thẻ server-side",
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
                      categorySlug: product.category_slug,
                      categoryName: product.category_name,
                    });
                    const conditionGrade =
                      typeof product.randomness_disclosure?.condition_grade === "string"
                        ? product.randomness_disclosure.condition_grade
                        : null;
                    const upcycledRatio =
                      typeof product.randomness_disclosure?.upcycled_ratio === "string"
                        ? product.randomness_disclosure.upcycled_ratio
                        : null;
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
                                  {product.category_name || "Re-Loved"}
                                </span>
                                <span
                                  className={
                                    isOutOfStock
                                      ? "h2h-badge h2h-badge-sold"
                                      : "h2h-badge h2h-badge-new"
                                  }
                                  style={{ fontSize: "10px", padding: "3px 8px" }}
                                >
                                  {isOutOfStock ? "Hết hàng" : "Nguyên Seal"}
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
                                {conditionGrade ? (
                                  <div>
                                    Độ mới:{" "}
                                    <strong>{conditionGrade}</strong>
                                  </div>
                                ) : (
                                  <div>
                                    Seal:{" "}
                                    <strong>
                                      {formatSealCondition(product.seal_condition)}
                                    </strong>
                                  </div>
                                )}
                                {upcycledRatio ? (
                                  <div>
                                    Tái chế:{" "}
                                    <strong>{upcycledRatio}</strong>
                                  </div>
                                ) : (
                                  <div>
                                    Cơ chế:{" "}
                                    <strong>
                                      {formatRandomnessType(product.randomness_type)}
                                    </strong>
                                  </div>
                                )}
                                <div>
                                  Bao bì:{" "}
                                  <strong>HYPE2HAND RE-LOVED BLIND BOX</strong>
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
              {/* Packaging 3D Box Visual (NO priority) */}
              <div style={{ display: "grid", gap: "12px" }}>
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
                    src={SITE_MEDIA.packaging.box3d.src}
                    alt={SITE_MEDIA.packaging.box3d.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 520px"
                    quality={85}
                    style={{ objectFit: "cover" }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    fontSize: "12px",
                    color: "var(--color-sand)",
                  }}
                >
                  <span>Bao bì tiêu chuẩn HYPE2HAND RE-LOVED BLIND BOX (3D)</span>
                  <button
                    type="button"
                    className="h2h-pill"
                    style={{
                      background: "rgba(250, 247, 242, 0.12)",
                      color: "var(--color-champagne)",
                      borderColor: "rgba(182, 152, 115, 0.55)",
                      padding: "6px 12px",
                      fontSize: "12px",
                    }}
                    onClick={() => setDielineModalOpen(true)}
                  >
                    Xem Thiết kế Dieline bao bì ↗
                  </button>
                </div>
              </div>

              {/* Invitation & Order Reveal Actions */}
              <div style={{ display: "grid", gap: "var(--space-16)" }}>
                <span
                  className="h2h-eyebrow"
                  style={{ color: "var(--color-champagne)" }}
                >
                  MYSTERY UNBOXING LOUNGE · HYPE2HAND RE-LOVED
                </span>

                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(26px, 3vw, 36px)",
                    lineHeight: 1.15,
                  }}
                >
                  Phòng Mở Hộp 6 Giai Đoạn &amp; Thẻ Sưu Tầm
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
                      sẵn sàng kích hoạt trải nghiệm mở hộp 6 giai đoạn cho hộp
                      HYPE2HAND RE-LOVED BLIND BOX nguyên seal.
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
                              {formatPaymentStatusLabel(order.payment_status)}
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

                    {collectorCards.length > 0 && (
                      <div
                        style={{
                          padding: "14px",
                          borderRadius: "var(--radius-md)",
                          background: "rgba(250, 247, 242, 0.06)",
                          border: "1px solid rgba(182, 152, 115, 0.38)",
                          display: "grid",
                          gap: "10px",
                        }}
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
                            style={{ color: "var(--color-champagne)" }}
                          >
                            THẺ SƯU TẦM ĐÃ NHẬN ({collectorCards.length})
                          </span>
                          <a
                            href="/dashboard"
                            style={{
                              fontSize: "12px",
                              color: "var(--color-champagne)",
                              textDecoration: "underline",
                            }}
                          >
                            Quản lý tại Dashboard →
                          </a>
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
                            gap: "8px",
                          }}
                        >
                          {collectorCards.slice(0, 4).map((card) => {
                            const rarityMeta = getRarityDisplayMeta(card.rarity);
                            return (
                              <div
                                key={card.id}
                                style={{
                                  padding: "10px 12px",
                                  borderRadius: "var(--radius-sm)",
                                  background: "rgba(20, 17, 15, 0.48)",
                                  border: "1px solid rgba(182, 152, 115, 0.3)",
                                  display: "grid",
                                  gap: "4px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: "6px",
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      padding: "2px 7px",
                                      borderRadius: "999px",
                                      background: rarityMeta.bg,
                                      color: rarityMeta.color,
                                      border: `1px solid ${rarityMeta.border}`,
                                    }}
                                  >
                                    {rarityMeta.label}
                                  </span>
                                  <span style={{ fontSize: "11px", color: "var(--color-sand)" }}>
                                    #{String(card.card_number).padStart(2, "0")} · {card.serial_prefix}
                                  </span>
                                </div>
                                <strong style={{ fontSize: "13px", color: "var(--color-ivory)" }}>
                                  {card.title}
                                </strong>
                                {card.wish_message && (
                                  <p
                                    style={{
                                      margin: 0,
                                      fontSize: "11.5px",
                                      color: "var(--color-sand)",
                                      fontStyle: "italic",
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    “{card.wish_message}”
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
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
                      <button
                        type="button"
                        className="h2h-btn h2h-btn-outline"
                        style={{
                          borderColor: "rgba(215, 200, 180, 0.55)",
                          color: "var(--color-champagne)",
                        }}
                        onClick={() => setDielineModalOpen(true)}
                      >
                        Thiết kế Dieline bao bì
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
                      Mỗi hộp <strong>HYPE2HAND RE-LOVED BLIND BOX</strong> đều
                      được tuyển chọn đồ cũ, vệ sinh khử khuẩn UV-C và niêm phong
                      nguyên seal. Hoàn tất thanh toán qua VietQR hoặc COD để mở hộp
                      và nhận thẻ sưu tầm Lucky 64 từ server — hoặc trải nghiệm
                      xem trước bao bì 3D &amp; khuôn Dieline ngay tại đây.
                    </p>

                    {user && collectorCards.length > 0 && (
                      <div
                        style={{
                          padding: "12px 14px",
                          borderRadius: "var(--radius-sm)",
                          background: "rgba(250, 247, 242, 0.08)",
                          border: "1px solid rgba(182, 152, 115, 0.38)",
                          display: "grid",
                          gap: "8px",
                        }}
                      >
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--color-champagne)" }}>
                          Thẻ sưu tầm đã nhận ({collectorCards.length})
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                          {collectorCards.slice(0, 4).map((card) => (
                            <span
                              key={card.id}
                              style={{
                                fontSize: "12px",
                                padding: "4px 10px",
                                borderRadius: "var(--radius-pill)",
                                background: "rgba(20, 17, 15, 0.55)",
                                border: "1px solid rgba(182, 152, 115, 0.4)",
                                color: "var(--color-ivory)",
                              }}
                            >
                              #{String(card.card_number).padStart(2, "0")} {card.title} ({card.rarity.toUpperCase()})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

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

                      <button
                        type="button"
                        className="h2h-btn h2h-btn-outline"
                        style={{
                          borderColor: "rgba(215, 200, 180, 0.55)",
                          color: "var(--color-champagne)",
                        }}
                        onClick={() => setDielineModalOpen(true)}
                      >
                        Thiết kế Dieline bao bì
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

      {/* Packaging Dieline Preview Modal */}
      <AnimatedModal
        open={dielineModalOpen}
        onClose={() => setDielineModalOpen(false)}
        className="h2h-modal-card h2h-modal-card-wide"
        ariaLabel="Thiết kế Dieline bao bì HYPE2HAND RE-LOVED BLIND BOX"
      >
        <div className="h2h-modal-header">
          <div>
            <span className="h2h-eyebrow">PACKAGING BLUEPRINT · HYPE2HAND</span>
            <h2 className="h2h-modal-title">
              Thiết kế Dieline bao bì HYPE2HAND RE-LOVED BLIND BOX
            </h2>
            <p className="h2h-modal-subtitle">
              Khuôn hộp giấy tái chế kraft kèm tem niêm phong kiểm định và khoang
              bảo vệ thẻ sưu tầm Lucky 64.
            </p>
          </div>
          <button
            type="button"
            className="h2h-close-btn"
            onClick={() => setDielineModalOpen(false)}
            aria-label="Đóng xem Dieline"
          >
            ×
          </button>
        </div>

        <div
          style={{
            marginTop: "var(--space-16)",
            position: "relative",
            width: "100%",
            aspectRatio: "3 / 4",
            maxHeight: "65vh",
            borderRadius: "var(--radius-md)",
            overflow: "hidden",
            border: "1px solid var(--color-sand)",
            background: "var(--color-warm-cream)",
          }}
        >
          <Image
            src={SITE_MEDIA.packaging.dieline.src}
            alt={SITE_MEDIA.packaging.dieline.alt}
            fill
            sizes="(max-width: 860px) 100vw, 720px"
            quality={90}
            style={{ objectFit: "contain" }}
          />
        </div>

        <div
          className="h2h-modal-footer"
          style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}
        >
          <a
            href={SITE_MEDIA.packaging.dieline.src}
            target="_blank"
            rel="noopener noreferrer"
            className="h2h-btn h2h-btn-outline"
          >
            Mở ảnh gốc (/images/packaging-dieline.jpg) ↗
          </a>
          <button
            type="button"
            className="h2h-btn h2h-btn-obsidian"
            onClick={() => setDielineModalOpen(false)}
          >
            Đóng
          </button>
        </div>
      </AnimatedModal>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Collector Cards Preview (Connected to `/api/v1/blindboxes/cards/catalog`)  */
/* -------------------------------------------------------------------------- */

type RarityTierKey = "normal" | "rare" | "legendary" | "ultra" | "secret";

interface RarityTierFallback {
  key: RarityTierKey;
  label: string;
  count: number;
  percent: string;
  number: string;
  title: string;
  wish: string;
  serial: string;
  symbol: string;
}

const FALLBACK_LUCKY_TIERS: readonly RarityTierFallback[] = [
  {
    key: "normal",
    label: "NORMAL",
    count: 32,
    percent: "50%",
    number: "01",
    title: "Mầm Bình Yên",
    wish: "Hôm nay, mỗi bước nhỏ của bạn đều đang đưa bạn đến gần điều tốt đẹp.",
    serial: "N-001",
    symbol: "✦",
  },
  {
    key: "rare",
    label: "RARE",
    count: 16,
    percent: "25%",
    number: "33",
    title: "Người Gieo Mầm",
    wish: "Hạt mầm nhỏ nhất cũng mang được cả một khu rừng trong tương lai.",
    serial: "R-033",
    symbol: "❖",
  },
  {
    key: "legendary",
    label: "LEGENDARY",
    count: 8,
    percent: "12.5%",
    number: "49",
    title: "Cầu Vồng Sau Lạnh",
    wish: "Cầu vồng không giận khi trời lạnh; nó chỉ chờ đúng lúc để xuất hiện.",
    serial: "L-049",
    symbol: "☼",
  },
  {
    key: "ultra",
    label: "ULTRA LEGENDARY",
    count: 6,
    percent: "9.375%",
    number: "57",
    title: "Phượng Hoàng Nhỏ",
    wish: "Mỗi lần bắt đầu lại, bạn mang theo cả một phần rực rỡ hơn.",
    serial: "U-057",
    symbol: "♛",
  },
  {
    key: "secret",
    label: "SECRET",
    count: 2,
    percent: "3.125%",
    number: "63",
    title: "Thánh Thể May Mắn",
    wish: "May mắn tìm đến người biết trân trọng điều họ đang nhận.",
    serial: "S-063",
    symbol: "◈",
  },
];

function normalizeRarityTierKey(rarity: string): RarityTierKey {
  const normalized = rarity.trim().toLowerCase();
  if (normalized.includes("secret")) return "secret";
  if (normalized.includes("ultra")) return "ultra";
  if (normalized.includes("legend")) return "legendary";
  if (normalized.includes("rare")) return "rare";
  return "normal";
}

function formatTierPercent(count: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = (count / total) * 100;
  return `${Number(pct.toFixed(3))}%`;
}

export function CollectorCardsPreviewClient() {
  const [catalogItems, setCatalogItems] = useState<CollectorCatalogItem[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<"loading" | "live" | "fallback">("loading");
  const [selectedTier, setSelectedTier] = useState<RarityTierKey | "all">("all");

  useEffect(() => {
    const controller = new AbortController();
    listCollectorCatalog(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const items = Array.isArray(res.items) ? res.items : [];
        if (items.length > 0) {
          setCatalogItems(items);
          setCatalogStatus("live");
        } else {
          setCatalogStatus("fallback");
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setCatalogStatus("fallback");
      });
    return () => controller.abort();
  }, []);

  const groupedByTier = useMemo(() => {
    const map: Record<RarityTierKey, CollectorCatalogItem[]> = {
      normal: [],
      rare: [],
      legendary: [],
      ultra: [],
      secret: [],
    };
    for (const item of catalogItems) {
      map[normalizeRarityTierKey(item.rarity)].push(item);
    }
    return map;
  }, [catalogItems]);

  const totalCatalogCount = catalogItems.length > 0 ? catalogItems.length : 64;

  const tiersDisplay = useMemo(() => {
    return FALLBACK_LUCKY_TIERS.map((fallback) => {
      const liveCards = groupedByTier[fallback.key];
      if (catalogItems.length === 0 || liveCards.length === 0) {
        return {
          ...fallback,
          liveCount: catalogItems.length > 0 ? 0 : fallback.count,
          totalPool: totalCatalogCount,
          sampleCard: null as CollectorCatalogItem | null,
        };
      }
      const sample = liveCards[0];
      return {
        ...fallback,
        count: liveCards.length,
        liveCount: liveCards.length,
        percent: formatTierPercent(liveCards.length, totalCatalogCount),
        number: String(sample.card_number).padStart(2, "0"),
        title: sample.title || fallback.title,
        wish: sample.wish_message?.trim() || fallback.wish,
        serial: sample.serial_prefix
          ? `${sample.serial_prefix}-${String(sample.card_number).padStart(3, "0")}`
          : fallback.serial,
        totalPool: totalCatalogCount,
        sampleCard: sample,
      };
    });
  }, [catalogItems.length, groupedByTier, totalCatalogCount]);

  const filteredLiveCards = useMemo(() => {
    if (catalogItems.length === 0) return [];
    if (selectedTier === "all") return catalogItems;
    return groupedByTier[selectedTier];
  }, [catalogItems, groupedByTier, selectedTier]);

  return (
    <section className="lucky-page">
      <header
        className="lucky-heading"
        style={{ display: "grid", gap: "10px", justifyItems: "center" }}
      >
        <Link
          className="lucky-back"
          href="/blindbox"
          style={{ marginBottom: "6px", display: "inline-flex", alignItems: "center", gap: "6px" }}
        >
          ← Trở lại Sàn Blindbox Đồ Cũ &amp; Tái Chế
        </Link>
        <span className="h2h-eyebrow">H2H COLLECTOR SERIES · RE-LOVED LUCKY 64</span>
        <h1>Lucky 64</h1>
        <p>
          64 thẻ sưu tầm &amp; lời chúc nguyên bản · càng hiếm càng sâu sắc · 1 thẻ cấp
          tự động từ server sau mỗi hộp HYPE2HAND RE-LOVED BLIND BOX đã thanh toán
        </p>
        <div style={{ marginTop: "14px", display: "flex", justifyContent: "center" }}>
          <span
            className={
              catalogStatus === "live"
                ? "h2h-badge h2h-badge-live"
                : "h2h-badge h2h-badge-limited"
            }
          >
            {catalogStatus === "live"
              ? `Đồng bộ API thực tế · ${catalogItems.length} mẫu thẻ từ hệ thống`
              : catalogStatus === "loading"
                ? "Đang đồng bộ danh mục thẻ từ hệ thống..."
                : "Hiển thị bộ mẫu chuẩn 64 thẻ (DB chưa seed danh mục thẻ)"}
          </span>
        </div>
      </header>

      <div className="lucky-rarity-bar" aria-label="Tỷ lệ rơi 64 thẻ">
        {tiersDisplay.map((tier) => {
          const isSelected = selectedTier === tier.key;
          return (
            <button
              type="button"
              className={`lucky-rarity-cell lucky-rarity-${tier.key}`}
              key={tier.key}
              onClick={() =>
                setSelectedTier((prev) => (prev === tier.key ? "all" : tier.key))
              }
              style={{
                border: 0,
                textAlign: "left",
                cursor: "pointer",
                background: isSelected ? "rgba(182, 152, 115, 0.18)" : "transparent",
              }}
              aria-pressed={isSelected}
            >
              <span>{tier.label}</span>
              <strong>{tier.percent}</strong>
              <small>
                {tier.count} thẻ · từ #{tier.number}
              </small>
            </button>
          );
        })}
      </div>

      <div className="lucky-gallery">
        {tiersDisplay.map((tier) => (
          <article className={`lucky-card lucky-card-${tier.key}`} key={tier.key}>
            <div className="lucky-card-shadow" />
            <div className="lucky-card-face">
              <div className="lucky-card-foil" />
              <header>
                <span>HYPE2HAND</span>
                <span>{tier.serial}</span>
              </header>
              <div className="lucky-card-orbit" aria-hidden="true">
                <span>{tier.symbol}</span>
              </div>
              <div className="lucky-card-copy">
                <span className="lucky-card-rarity">{tier.label}</span>
                <h2>{tier.title}</h2>
                <p>“{tier.wish}”</p>
              </div>
              <footer>
                <span>{tier.percent} DROP RATE</span>
                <span>
                  {tier.count} / {tier.totalPool}
                </span>
              </footer>
            </div>
          </article>
        ))}
      </div>

      {catalogItems.length > 0 && (
        <div
          style={{
            maxWidth: "1380px",
            margin: "28px auto 0",
            padding: "20px",
            borderRadius: "var(--radius-md)",
            border: "1px solid rgba(78, 68, 54, 0.16)",
            background: "rgba(255, 255, 255, 0.68)",
            display: "grid",
            gap: "14px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <div>
              <span className="h2h-eyebrow">DANH MỤC THỰC TẾ TỪ BACKEND</span>
              <h2
                className="h2h-serif"
                style={{ margin: "4px 0 0", fontSize: "22px", color: "var(--color-obsidian)" }}
              >
                Danh sách Thẻ sưu tầm ({filteredLiveCards.length}/{catalogItems.length})
              </h2>
            </div>

            <div className="h2h-pill-row">
              <button
                type="button"
                className={`h2h-pill ${selectedTier === "all" ? "h2h-pill-active" : ""}`}
                onClick={() => setSelectedTier("all")}
              >
                Tất cả ({catalogItems.length})
              </button>
              {tiersDisplay.map((tier) => (
                <button
                  key={tier.key}
                  type="button"
                  className={`h2h-pill ${selectedTier === tier.key ? "h2h-pill-active" : ""}`}
                  onClick={() => setSelectedTier(tier.key)}
                >
                  {tier.label} ({tier.liveCount})
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))",
              gap: "10px",
            }}
          >
            {filteredLiveCards.slice(0, 16).map((card) => {
              const rarityMeta = getRarityDisplayMeta(card.rarity);
              return (
                <div
                  key={`${card.card_number}-${card.serial_prefix}`}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--color-ivory)",
                    border: "1px solid var(--color-sand)",
                    display: "grid",
                    gap: "5px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                    }}
                  >
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--color-taupe)" }}>
                      #{String(card.card_number).padStart(2, "0")} · {card.serial_prefix}
                    </span>
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: "999px",
                        background: rarityMeta.bg,
                        color: rarityMeta.color,
                        border: `1px solid ${rarityMeta.border}`,
                      }}
                    >
                      {rarityMeta.label}
                    </span>
                  </div>
                  <strong style={{ fontSize: "14px", color: "var(--color-obsidian)" }}>
                    {card.title}
                  </strong>
                  {card.wish_message ? (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "12px",
                        color: "var(--color-deep-brown)",
                        fontStyle: "italic",
                        lineHeight: 1.45,
                      }}
                    >
                      “{card.wish_message}”
                    </p>
                  ) : (
                    card.set_code && (
                      <span style={{ fontSize: "11px", color: "var(--color-taupe)" }}>
                        Set: {card.set_code}
                      </span>
                    )
                  )}
                </div>
              );
            })}
          </div>
          {filteredLiveCards.length > 16 && (
            <p style={{ margin: 0, fontSize: "12px", color: "var(--color-taupe)" }}>
              Đang hiển thị 16 / {filteredLiveCards.length} thẻ thuộc bộ lọc hiện tại.
            </p>
          )}
        </div>
      )}

      <aside className="lucky-note">
        <strong>LUẬT SƯU TẬP &amp; CẤP THẺ SERVER-SIDE</strong>
        <p>
          Trang này hiển thị cấu trúc 5 bậc độ hiếm của bộ thẻ Lucky 64 đồng bộ từ{" "}
          <code>/api/v1/blindboxes/cards/catalog</code>. Kết quả thẻ thực tế chỉ được
          backend cấp phát ngẫu nhiên theo trọng số sau khi đơn hàng Blindbox Đồ Cũ
          &amp; Tái Chế hoàn tất thanh toán hợp lệ (VietQR hoặc COD) và tuyệt đối
          không thể can thiệp, đổi lại hoặc nhân bản từ phía frontend.
        </p>
      </aside>
    </section>
  );
}
