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
} from "@/lib/types";

/* -------------------------------------------------------------------------- */
/* Shared Preview State (allows zero-prop <BlindboxRevealModal /> in page.tsx)*/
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

function readCollectedOrderIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COLLECTED_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function persistCollectedOrderId(orderId: string): string[] {
  const current = readCollectedOrderIds();
  if (current.includes(orderId)) return current;
  const next = [...current, orderId];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(COLLECTED_ORDERS_KEY, JSON.stringify(next));
  }
  return next;
}

/* -------------------------------------------------------------------------- */
/* Formatting Helpers                                                         */
/* -------------------------------------------------------------------------- */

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
  if (normalized.includes("blind") || normalized.includes("uniform")) {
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
              ? "Hiệu ứng mở hộp 6 giai đoạn gắn trực tiếp với bản ghi đơn hàng từ hệ thống."
              : "Bản xem trước hiệu ứng — Kết quả thật gắn với đơn hàng đã thanh toán."}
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
          Bản xem trước hiệu ứng — Kết quả thật gắn với đơn hàng đã thanh toán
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
          toán để xác nhận phân bổ chính thức.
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
                Ánh sáng mở nắp · Đang đọc phân bổ hệ thống...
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
                  <span className="h2h-badge h2h-badge-live">
                    Phân bổ từ Backend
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
                    Kết quả mở hộp gắn trực tiếp với bản ghi đơn hàng{" "}
                    <strong>{revealOrder.order_number}</strong> đã thanh toán —
                    hệ thống không tự sinh vật phẩm ngẫu nhiên giả trên trình
                    duyệt.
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
                ? "Đang lưu vào Bộ sưu tập..."
                : "Lưu vào Bộ sưu tập & Đóng"}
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
/* Blindbox Section (`BlindboxSection`, id="blindbox")                        */
/* -------------------------------------------------------------------------- */

export interface BlindboxSectionProps {
  onOpenPreview?: (product: BlindboxProduct) => void;
}

export function BlindboxSection({ onOpenPreview }: BlindboxSectionProps = {}) {
  const {
    blindboxes,
    loadingCatalog,
    user,
    buyerOrders,
    cartCount,
    setCartDrawerOpen,
    addToCart,
    setRevealOrder,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const prefersReduced = useReducedMotion();
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [addingSkuId, setAddingSkuId] = useState<string | null>(null);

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

  function handleBuyNowScroll() {
    if (typeof document !== "undefined") {
      document
        .getElementById("blindbox-series-grid")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function handleScrollToMarketplace() {
    if (typeof document !== "undefined") {
      document
        .getElementById("marketplace")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  async function handleAddSku(product: BlindboxProduct, sku: BlindboxSku) {
    setAddingSkuId(sku.id);
    try {
      await addToCart(product, sku);
    } finally {
      setAddingSkuId((current) => (current === sku.id ? null : current));
    }
  }

  return (
    <section
      className="h2h-section"
      id="blindbox"
      style={{
        background:
          "linear-gradient(180deg, #faf7f2 0%, #f8ede8 38%, #f3ede2 100%)",
        color: "var(--color-obsidian)",
      }}
    >
      <div className="h2h-container">
        {/* 03A. Playful Premium Hero Banner */}
        <EditorialReveal>
          <div
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: "var(--radius-lg)",
              border: "1px solid rgba(182, 152, 115, 0.42)",
              background:
                "linear-gradient(135deg, #faf7f2 0%, #f8e7e0 46%, #ece5f6 100%)",
              padding: "clamp(24px, 4vw, 48px)",
              boxShadow: "0 20px 50px rgba(44, 35, 28, 0.07)",
            }}
          >
            {/* Subtle pastel atmospheric orbs */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "-60px",
                right: "-40px",
                width: "260px",
                height: "260px",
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
                width: "240px",
                height: "240px",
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
                gap: "var(--space-32)",
              }}
            >
              <div style={{ display: "grid", gap: "var(--space-16)" }}>
                <span className="h2h-eyebrow">
                  03 · BLINDBOX STUDIO · PLAYFUL PREMIUM
                </span>
                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(32px, 4.4vw, 52px)",
                    fontWeight: 600,
                    lineHeight: 1.08,
                    letterSpacing: "-0.02em",
                  }}
                >
                  Mystery Box Series
                </h2>
                <p
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(18px, 2vw, 22px)",
                    color: "var(--color-deep-brown)",
                  }}
                >
                  Mở hộp Tuyển chọn — Chuẩn Nguyên Seal
                </p>
                <p
                  style={{
                    margin: 0,
                    color: "var(--color-taupe)",
                    maxWidth: "520px",
                    fontSize: "15px",
                  }}
                >
                  Bộ sưu tập Blindbox chính hãng công khai rõ ràng tỷ lệ phân
                  bổ, tình trạng seal và khả năng trùng lặp trước khi bạn thêm
                  vào giỏ hàng.
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginTop: "var(--space-8)",
                  }}
                >
                  <LuxuryButtonMotion>
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-obsidian"
                      onClick={handleBuyNowScroll}
                    >
                      Khám phá Series →
                    </button>
                  </LuxuryButtonMotion>

                  {user && paidOrders.length > 0 ? (
                    <LuxuryButtonMotion>
                      <button
                        type="button"
                        className="h2h-btn h2h-btn-champagne"
                        onClick={() => setRevealOrder(paidOrders[0])}
                      >
                        Mở hộp Đơn hàng của bạn
                      </button>
                    </LuxuryButtonMotion>
                  ) : (
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-outline"
                      style={{
                        background: "rgba(250, 247, 242, 0.72)",
                        borderColor: "rgba(182, 152, 115, 0.65)",
                      }}
                      onClick={() => triggerPreview(featuredProduct)}
                    >
                      Xem trước Mở hộp (Preview)
                    </button>
                  )}
                </div>

                {/* Series Carousel Indicator */}
                {blindboxes.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      marginTop: "var(--space-8)",
                      fontSize: "12px",
                      fontWeight: 600,
                      letterSpacing: "0.1em",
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
                        width: "36px",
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
                          style={{ padding: "4px 10px", fontSize: "12px" }}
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
                          style={{ padding: "4px 10px", fontSize: "12px" }}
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

              {/* Hero Studio Artwork */}
              <motion.div
                key={featuredMedia.src}
                initial={
                  prefersReduced
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 0.7, scale: 0.96 }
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
                  aspectRatio: "4 / 3",
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  background: "rgba(250, 247, 242, 0.7)",
                  boxShadow: "0 20px 44px rgba(44, 35, 28, 0.12)",
                }}
              >
                <Image
                  src={featuredMedia.src}
                  alt={featuredMedia.alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 540px"
                  quality={85}
                  style={{ objectFit: "cover" }}
                />
              </motion.div>
            </div>
          </div>
        </EditorialReveal>

        {/* 03B. Popular Series Grid */}
        <div
          id="blindbox-series-grid"
          style={{ marginTop: "clamp(40px, 5vw, 64px)" }}
        >
          <div className="h2h-section-header">
            <div>
              <span className="h2h-eyebrow">POPULAR SERIES</span>
              <h3 className="h2h-section-title" style={{ fontSize: "clamp(24px, 3vw, 34px)" }}>
                Series Blindbox Tuyển chọn
              </h3>
              <p className="h2h-section-subtitle">
                Mỗi phiên bản công khai tình trạng seal, cơ chế ngẫu nhiên và
                tồn kho khả dụng theo thời gian thực.
              </p>
            </div>
            <button
              type="button"
              className="h2h-btn h2h-btn-outline"
              onClick={handleScrollToMarketplace}
            >
              Xem tất cả →
            </button>
          </div>

          {loadingCatalog ? (
            <p className="h2h-empty-state">
              Đang tải danh mục Blindbox nguyên seal...
            </p>
          ) : blindboxes.length === 0 ? (
            <p className="h2h-empty-state">
              Chưa có Blindbox nào đang hoạt động.
            </p>
          ) : (
            <div
              className={
                blindboxes.length >= 3 ? "h2h-grid-3" : "h2h-grid-2"
              }
            >
              {blindboxes.map((product, index) => {
                const media = resolveBlindboxMedia({
                  slug: product.slug,
                  title: product.title,
                  seriesName: product.series_name,
                  description: product.description,
                });
                const disclosureEntries = formatDisclosureEntries(
                  product.randomness_disclosure
                );
                const primarySku = product.skus[0];
                const wishlistKey = primarySku
                  ? `blindbox:${primarySku.id}`
                  : `blindbox:${product.id}`;
                const wishlisted = isWishlisted(wishlistKey);
                const hasAvailableSku = product.skus.some(
                  (sku) =>
                    (sku.available_quantity ?? 0) > 0 &&
                    sku.status !== "inactive"
                );

                return (
                  <EditorialReveal key={product.id} delay={index * 0.06}>
                    <CollectibleCardMotion>
                      <article
                        className="h2h-card"
                        style={{
                          height: "100%",
                          background: "var(--color-ivory)",
                          borderColor: "rgba(182, 152, 115, 0.42)",
                        }}
                      >
                        {/* Pastel Media Frame */}
                        <div
                          style={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "4 / 3",
                            overflow: "hidden",
                            background:
                              "linear-gradient(145deg, #f8e8e0 0%, #ede6f5 100%)",
                          }}
                        >
                          <Image
                            src={media.primary.src}
                            alt={media.primary.alt}
                            fill
                            sizes="(max-width: 768px) 100vw, 50vw"
                            quality={85}
                            style={{ objectFit: "cover" }}
                          />

                          {/* Top Left Labels: Limited & Original Seal */}
                          <div
                            style={{
                              position: "absolute",
                              top: "12px",
                              left: "12px",
                              zIndex: 2,
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "6px",
                            }}
                          >
                            <span className="h2h-badge h2h-badge-limited">
                              Limited
                            </span>
                            <span
                              className={
                                hasAvailableSku
                                  ? "h2h-badge h2h-badge-new"
                                  : "h2h-badge h2h-badge-sold"
                              }
                            >
                              {hasAvailableSku ? "Original Seal" : "Hết hàng"}
                            </span>
                          </div>

                          {/* Top Right Wishlist Button */}
                          <motion.button
                            type="button"
                            onClick={() =>
                              toggleWishlist(wishlistKey, product.title)
                            }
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
                              top: "12px",
                              right: "12px",
                              zIndex: 2,
                              width: "36px",
                              height: "36px",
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

                        {/* Card Body */}
                        <div className="h2h-card-body">
                          <span className="h2h-eyebrow">
                            {product.series_name || "Mystery Box Series"}
                          </span>

                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              justifyContent: "space-between",
                              gap: "12px",
                            }}
                          >
                            <h4
                              className="h2h-serif"
                              style={{
                                margin: "2px 0 0",
                                fontSize: "24px",
                                fontWeight: 600,
                                lineHeight: 1.2,
                              }}
                            >
                              {product.title}
                            </h4>
                            <button
                              type="button"
                              className="h2h-text-action"
                              onClick={() => triggerPreview(product)}
                              style={{ flexShrink: 0, paddingTop: "6px" }}
                            >
                              Xem trước →
                            </button>
                          </div>

                          <p
                            style={{
                              margin: 0,
                              fontSize: "14px",
                              color: "var(--color-taupe)",
                            }}
                          >
                            {product.description}
                          </p>

                          {/* Probability & Seal Disclosure */}
                          <div
                            style={{
                              marginTop: "8px",
                              padding: "12px 14px",
                              borderRadius: "var(--radius-sm)",
                              background:
                                "linear-gradient(135deg, rgba(248, 232, 224, 0.55) 0%, rgba(236, 229, 246, 0.55) 100%)",
                              border: "1px solid rgba(215, 200, 180, 0.8)",
                              display: "grid",
                              gap: "6px",
                              fontSize: "12px",
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 700,
                                textTransform: "uppercase",
                                letterSpacing: "0.08em",
                                color: "var(--color-deep-brown)",
                              }}
                            >
                              Công khai Xác suất & Niêm phong
                            </div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <span style={{ color: "var(--color-taupe)" }}>
                                Tình trạng seal:
                              </span>
                              <strong>
                                {formatSealCondition(product.seal_condition)}
                              </strong>
                            </div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <span style={{ color: "var(--color-taupe)" }}>
                                Cơ chế ngẫu nhiên:
                              </span>
                              <strong>
                                {formatRandomnessType(product.randomness_type)}
                              </strong>
                            </div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <span style={{ color: "var(--color-taupe)" }}>
                                Khả năng trùng lặp:
                              </span>
                              <strong>
                                {product.duplicates_possible
                                  ? "Có thể trùng khi mua lẻ"
                                  : "Không trùng lặp"}
                              </strong>
                            </div>
                            {disclosureEntries.length > 0 && (
                              <div
                                style={{
                                  marginTop: "4px",
                                  paddingTop: "6px",
                                  borderTop:
                                    "1px dashed rgba(126, 102, 77, 0.35)",
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "6px",
                                }}
                              >
                                {disclosureEntries.map((entry) => (
                                  <span
                                    key={entry.label}
                                    style={{
                                      padding: "3px 8px",
                                      borderRadius: "var(--radius-pill)",
                                      background: "rgba(250, 247, 242, 0.9)",
                                      border: "1px solid var(--color-sand)",
                                      color: "var(--color-deep-brown)",
                                    }}
                                  >
                                    {entry.label}: <strong>{entry.value}</strong>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* SKU List */}
                          <div className="h2h-sku-list">
                            {product.skus.map((sku) => {
                              const available = sku.available_quantity ?? 0;
                              const isOutOfStock =
                                available < 1 || sku.status === "inactive";
                              const skuWishlistId = `blindbox:${sku.id}`;
                              const skuWishlisted = isWishlisted(skuWishlistId);
                              const isAdding = addingSkuId === sku.id;

                              return (
                                <div
                                  className="h2h-sku-item"
                                  key={sku.id}
                                  style={{
                                    flexWrap: "wrap",
                                    background: "var(--color-warm-cream)",
                                  }}
                                >
                                  <div style={{ minWidth: "150px", flex: 1 }}>
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      <strong>
                                        {sku.variant_label ||
                                          "Phiên bản Tiêu chuẩn"}
                                      </strong>
                                      <span
                                        style={{
                                          fontSize: "11px",
                                          color: "var(--color-taupe)",
                                        }}
                                      >
                                        ({sku.sku_code})
                                      </span>
                                    </div>
                                    <div
                                      style={{
                                        marginTop: "4px",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "10px",
                                        flexWrap: "wrap",
                                        fontSize: "13px",
                                      }}
                                    >
                                      <strong
                                        style={{
                                          color: "var(--color-obsidian)",
                                        }}
                                      >
                                        {formatVnd(sku.price_minor)}
                                      </strong>
                                      <span
                                        style={{
                                          color: isOutOfStock
                                            ? "var(--status-danger)"
                                            : "var(--status-success)",
                                          fontWeight: 600,
                                          fontSize: "12px",
                                        }}
                                      >
                                        {isOutOfStock
                                          ? "Tạm hết hàng"
                                          : `Còn ${available} hộp khả dụng`}
                                      </span>
                                    </div>
                                  </div>

                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "8px",
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleWishlist(
                                          skuWishlistId,
                                          `${product.title} (${sku.sku_code})`
                                        )
                                      }
                                      aria-label={
                                        skuWishlisted
                                          ? `Bỏ yêu thích ${sku.sku_code}`
                                          : `Lưu ${sku.sku_code} vào yêu thích`
                                      }
                                      aria-pressed={skuWishlisted}
                                      style={{
                                        width: "38px",
                                        height: "38px",
                                        borderRadius: "var(--radius-sm)",
                                        border: skuWishlisted
                                          ? "1px solid #9e3e2c"
                                          : "1px solid var(--color-sand)",
                                        background: "var(--color-ivory)",
                                        color: skuWishlisted
                                          ? "#9e3e2c"
                                          : "var(--color-obsidian)",
                                        display: "grid",
                                        placeItems: "center",
                                        cursor: "pointer",
                                      }}
                                    >
                                      <HeartIcon filled={skuWishlisted} />
                                    </button>

                                    <button
                                      type="button"
                                      className="h2h-btn h2h-btn-obsidian"
                                      disabled={isOutOfStock || isAdding}
                                      onClick={() =>
                                        void handleAddSku(product, sku)
                                      }
                                    >
                                      {isOutOfStock
                                        ? "Hết hàng"
                                        : isAdding
                                          ? "Đang thêm..."
                                          : "Thêm vào giỏ"}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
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

        {/* 03C. Dark Warm Unboxing Invitation Banner */}
        <EditorialReveal delay={0.08}>
          <div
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
              {/* Glow Box Visual */}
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
                  STUDIO UNBOXING · HYPE2HAND
                </span>

                <h3
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(26px, 3vw, 36px)",
                    lineHeight: 1.15,
                  }}
                >
                  Một người bạn sưu tầm mới đang chờ bạn...
                </h3>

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
                      Hoàn tất thanh toán đơn Blindbox để mở khóa phân bổ thật
                      từ hệ thống, hoặc xem trước hiệu ứng mở hộp 6 giai đoạn
                      ngay bây giờ.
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
                              : handleBuyNowScroll
                          }
                        >
                          {cartCount > 0
                            ? `Thanh toán Giỏ hàng (${cartCount})`
                            : "Mua ngay Blindbox"}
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
    </section>
  );
}
