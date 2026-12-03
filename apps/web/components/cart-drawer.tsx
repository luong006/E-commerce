"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { AnimatedDrawer } from "@/components/motion-primitives";
import { useStore, type VnPaymentMethod } from "@/components/store-context";
import { formatVnd } from "@/lib/api";
import { resolveBlindboxMedia } from "@/lib/catalog-media";

interface VnPaymentOption {
  id: VnPaymentMethod;
  label: string;
  badge: string;
  description: string;
}

const VN_PAYMENT_OPTIONS: readonly VnPaymentOption[] = [
  {
    id: "vietqr",
    label: "VietQR",
    badge: "Napas 24/7",
    description: "Quét mã QR chuyển khoản liên ngân hàng tức thì.",
  },
  {
    id: "momo",
    label: "Ví MoMo",
    badge: "Ví điện tử",
    description: "Thanh toán một chạm qua ứng dụng MoMo.",
  },
  {
    id: "vnpay",
    label: "VNPay QR",
    badge: "ATM / Visa",
    description: "Hỗ trợ QR ngân hàng, thẻ nội địa và thẻ quốc tế.",
  },
  {
    id: "bnpl",
    label: "Fundiin BNPL",
    badge: "Trả sau 0%",
    description: "Chia 3 kỳ thanh toán không lãi suất cho đơn sưu tầm.",
  },
  {
    id: "cod",
    label: "COD có kiểm định",
    badge: "Đồng kiểm",
    description: "Thanh toán khi nhận hàng và kiểm tra tem niêm phong.",
  },
];

export function CartDrawer() {
  const {
    user,
    setAuthModalOpen,
    cartItems,
    cartCount,
    cartSubtotalMinor,
    shippingMinor,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    checkoutLoading,
    checkoutResult,
    paymentStatus,
    paymentMethod,
    setPaymentMethod,
    submitCheckout,
    simulateCheckoutPayment,
    clearCheckoutResult,
    openRevealForOrderIdOrLatest,
  } = useStore();

  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [phone, setPhone] = useState("0901234567");
  const [line1, setLine1] = useState("72 Lê Thánh Tôn, Phường Bến Nghé");
  const [city, setCity] = useState("TP. Hồ Chí Minh");

  const fullNameValue = fullNameInput ?? user?.display_name ?? "";
  const totalWithShipping = cartSubtotalMinor + shippingMinor;
  const activePaymentOption =
    VN_PAYMENT_OPTIONS.find((item) => item.id === paymentMethod) ??
    VN_PAYMENT_OPTIONS[0];

  const currentPaymentState =
    paymentStatus?.payment_status ?? checkoutResult?.payment_status ?? "";
  const currentOrderState =
    paymentStatus?.order_status ?? checkoutResult?.status ?? "";
  const isPaid = currentPaymentState === "paid";

  async function handleCheckoutSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitCheckout({
      full_name: fullNameValue.trim() || "Khách hàng Hype2Hand",
      phone: phone.trim(),
      line1: line1.trim(),
      city: city.trim(),
      country: "VN",
    });
  }

  function handleExploreMarketplace() {
    setCartDrawerOpen(false);
    if (typeof document !== "undefined") {
      document
        .getElementById("marketplace")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <AnimatedDrawer
      open={cartDrawerOpen}
      onClose={() => setCartDrawerOpen(false)}
      className="h2h-drawer-panel"
      ariaLabel="Giỏ hàng và Thanh toán Hype2Hand"
    >
      <div className="h2h-drawer-header">
        <div>
          <span className="h2h-eyebrow">GIỎ HÀNG BLINDBOX</span>
          <h2 className="h2h-drawer-title">
            Giỏ của bạn ({cartCount})
          </h2>
        </div>
        <button
          type="button"
          className="h2h-close-btn"
          onClick={() => setCartDrawerOpen(false)}
          aria-label="Đóng giỏ hàng"
        >
          ×
        </button>
      </div>

      {/* Checkout / Payment Simulation View */}
      {checkoutResult ? (
        <div
          style={{
            marginTop: "var(--space-24)",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              padding: "18px",
              borderRadius: "12px",
              background: isPaid
                ? "rgba(47, 107, 85, 0.1)"
                : "var(--color-warm-cream)",
              border: isPaid
                ? "1px solid rgba(47, 107, 85, 0.45)"
                : "1px solid var(--color-sand)",
              display: "grid",
              gap: "8px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <span className="h2h-eyebrow">MÃ ĐƠN HÀNG</span>
              <span
                className={`h2h-badge ${
                  isPaid
                    ? "h2h-badge-live"
                    : currentPaymentState === "failed"
                      ? "h2h-badge-sold"
                      : "h2h-badge-limited"
                }`}
              >
                {currentPaymentState}
              </span>
            </div>

            <strong
              className="h2h-serif"
              style={{ fontSize: "22px", color: "var(--color-obsidian)" }}
            >
              {checkoutResult.order_number}
            </strong>

            <div style={{ fontSize: "13px", color: "var(--color-deep-brown)" }}>
              Trạng thái đơn: <strong>{currentOrderState}</strong>
            </div>
            <div style={{ fontSize: "13px", color: "var(--color-deep-brown)" }}>
              Phương thức: <strong>{activePaymentOption.label}</strong> (
              {activePaymentOption.badge})
            </div>
            <div style={{ fontSize: "14px", color: "var(--color-obsidian)" }}>
              Tổng thanh toán:{" "}
              <strong>{formatVnd(checkoutResult.total_minor)}</strong>
            </div>
          </div>

          {isPaid ? (
            <div
              style={{
                padding: "18px",
                borderRadius: "12px",
                background: "var(--color-obsidian)",
                color: "var(--color-ivory)",
                display: "grid",
                gap: "12px",
              }}
            >
              <span
                className="h2h-eyebrow"
                style={{ color: "var(--color-champagne)" }}
              >
                SẴN SÀNG UNBOX
              </span>
              <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6 }}>
                Đơn hàng <strong>{checkoutResult.order_number}</strong> đã xác
                nhận thanh toán (<code>paid</code>). Bạn có thể tiến hành mở hộp
                Blindbox ngay bây giờ.
              </p>
              <button
                type="button"
                className="h2h-btn h2h-btn-champagne h2h-btn-full"
                onClick={() =>
                  openRevealForOrderIdOrLatest(checkoutResult.order_id)
                }
              >
                Mở hộp Blindbox ngay →
              </button>
              <button
                type="button"
                className="h2h-btn h2h-btn-outline h2h-btn-full"
                onClick={() => {
                  clearCheckoutResult();
                  setCartDrawerOpen(false);
                }}
              >
                Đóng & tiếp tục mua sắm
              </button>
            </div>
          ) : (
            <div
              style={{
                padding: "18px",
                borderRadius: "12px",
                background: "var(--color-warm-cream)",
                border: "1px solid var(--color-sand)",
                display: "grid",
                gap: "12px",
              }}
            >
              <span className="h2h-eyebrow">MÔ PHỎNG THANH TOÁN</span>
              <p
                style={{
                  margin: 0,
                  fontSize: "13px",
                  color: "var(--color-deep-brown)",
                  lineHeight: 1.6,
                }}
              >
                Cổng mô phỏng cho <strong>{activePaymentOption.label}</strong>:{" "}
                {activePaymentOption.description}
              </p>

              <div style={{ display: "grid", gap: "8px" }}>
                <button
                  type="button"
                  className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                  disabled={checkoutLoading}
                  onClick={() => void simulateCheckoutPayment("success")}
                >
                  {checkoutLoading ? "Đang xử lý..." : "Thành công"}
                </button>
                <button
                  type="button"
                  className="h2h-btn h2h-btn-outline h2h-btn-full"
                  disabled={checkoutLoading}
                  onClick={() => void simulateCheckoutPayment("failed")}
                >
                  Từ chối
                </button>
              </div>

              <button
                type="button"
                className="h2h-text-action"
                onClick={clearCheckoutResult}
                style={{ textAlign: "center", paddingBlock: "4px" }}
              >
                ← Quay lại chỉnh sửa giỏ hàng
              </button>
            </div>
          )}
        </div>
      ) : cartItems.length === 0 ? (
        /* Empty Cart State */
        <div
          className="h2h-empty-state"
          style={{ marginTop: "var(--space-24)" }}
        >
          <p style={{ margin: "0 0 16px", fontSize: "15px" }}>
            Giỏ hàng Blindbox của bạn đang trống.
          </p>
          <button
            type="button"
            className="h2h-btn h2h-btn-obsidian"
            onClick={handleExploreMarketplace}
          >
            Khám phá Bộ sưu tập
          </button>
        </div>
      ) : (
        /* Active Cart Items + Auth Check / Checkout Form */
        <div
          style={{
            marginTop: "var(--space-16)",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          {/* Item Rows */}
          <div style={{ display: "grid", gap: "12px" }}>
            {cartItems.map((item) => {
              const media = resolveBlindboxMedia({
                slug: item.slug,
                title: item.title,
              });
              return (
                <div
                  key={item.skuId}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "64px 1fr",
                    gap: "12px",
                    paddingBottom: "14px",
                    borderBottom: "1px solid var(--color-sand)",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: 64,
                      height: 64,
                      borderRadius: "8px",
                      overflow: "hidden",
                      border: "1px solid var(--color-sand)",
                      background: "var(--color-warm-cream)",
                    }}
                  >
                    <Image
                      src={media.primary.src}
                      alt={item.title}
                      fill
                      sizes="64px"
                      quality={75}
                      style={{ objectFit: "cover" }}
                    />
                  </div>

                  <div style={{ display: "grid", gap: "6px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "8px",
                        alignItems: "flex-start",
                      }}
                    >
                      <div>
                        <strong
                          style={{
                            fontSize: "14px",
                            color: "var(--color-obsidian)",
                            display: "block",
                          }}
                        >
                          {item.title}
                        </strong>
                        <small
                          style={{
                            fontSize: "12px",
                            color: "var(--color-taupe)",
                          }}
                        >
                          {[item.variantLabel, item.skuCode]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="h2h-text-action"
                        onClick={() => removeFromCart(item.skuId)}
                        aria-label={`Xóa ${item.title} khỏi giỏ`}
                      >
                        Xóa
                      </button>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <strong style={{ fontSize: "14px" }}>
                        {formatVnd(item.priceMinor * item.quantity)}
                      </strong>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          border: "1px solid var(--color-sand)",
                          borderRadius: "6px",
                          background: "#fff",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.skuId, -1)}
                          aria-label={`Giảm số lượng ${item.title}`}
                          style={{
                            width: 30,
                            height: 30,
                            border: 0,
                            background: "transparent",
                            cursor: "pointer",
                          }}
                        >
                          −
                        </button>
                        <span
                          style={{
                            minWidth: 28,
                            textAlign: "center",
                            fontSize: "13px",
                            fontWeight: 600,
                          }}
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.skuId, 1)}
                          aria-label={`Tăng số lượng ${item.title}`}
                          style={{
                            width: 30,
                            height: 30,
                            border: 0,
                            background: "transparent",
                            cursor: "pointer",
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals Summary */}
          <div
            style={{
              padding: "14px 16px",
              borderRadius: "10px",
              background: "var(--color-warm-cream)",
              border: "1px solid var(--color-sand)",
              display: "grid",
              gap: "8px",
              fontSize: "14px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--color-taupe)" }}>Tạm tính</span>
              <strong>{formatVnd(cartSubtotalMinor)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "var(--color-taupe)" }}>
                Vận chuyển tiêu chuẩn
              </span>
              <strong>{formatVnd(shippingMinor)}</strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                paddingTop: "8px",
                borderTop: "1px solid var(--color-sand)",
                fontSize: "16px",
              }}
            >
              <strong>Tổng thanh toán</strong>
              <strong>{formatVnd(totalWithShipping)}</strong>
            </div>
          </div>

          {/* Guest Reminder + Payment Methods Preview vs Signed-in Checkout Form */}
          {!user ? (
            <div
              style={{
                padding: "16px",
                borderRadius: "12px",
                background: "var(--color-warm-cream)",
                border: "1px solid var(--color-champagne)",
                display: "grid",
                gap: "12px",
              }}
            >
              <span className="h2h-eyebrow">YÊU CẦU TÀI KHOẢN</span>
              <p
                style={{
                  margin: 0,
                  fontSize: "13px",
                  color: "var(--color-deep-brown)",
                  lineHeight: 1.6,
                }}
              >
                Vui lòng đăng nhập hoặc tạo tài khoản Buyer để giữ chỗ tồn kho
                30 phút, tạo đơn và mở hộp Blindbox.
              </p>

              <div
                style={{
                  padding: "12px",
                  borderRadius: "10px",
                  background: "var(--color-ivory)",
                  border: "1px solid var(--color-sand)",
                  display: "grid",
                  gap: "8px",
                }}
              >
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--color-taupe)",
                  }}
                >
                  5 phương thức thanh toán Việt Nam hỗ trợ
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {VN_PAYMENT_OPTIONS.map((option) => (
                    <span
                      key={option.id}
                      className="h2h-badge h2h-badge-new"
                      style={{
                        textTransform: "none",
                        letterSpacing: "0.01em",
                        fontSize: "11px",
                        padding: "5px 10px",
                      }}
                    >
                      {option.label}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setAuthModalOpen(true);
                }}
              >
                Đăng nhập để thanh toán
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleCheckoutSubmit}
              style={{ display: "grid", gap: "14px" }}
            >
              <span className="h2h-eyebrow">THÔNG TIN GIAO HÀNG</span>

              <label className="h2h-field">
                <span className="h2h-field-label">Người nhận</span>
                <input
                  type="text"
                  className="h2h-input"
                  value={fullNameValue}
                  onChange={(event) => setFullNameInput(event.target.value)}
                  required
                  minLength={2}
                  placeholder="Họ và tên người nhận"
                />
              </label>

              <div className="h2h-grid-2" style={{ gap: "10px" }}>
                <label className="h2h-field">
                  <span className="h2h-field-label">Số điện thoại</span>
                  <input
                    type="tel"
                    className="h2h-input"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    required
                    minLength={8}
                    placeholder="0901234567"
                  />
                </label>

                <label className="h2h-field">
                  <span className="h2h-field-label">Tỉnh / Thành phố</span>
                  <input
                    type="text"
                    className="h2h-input"
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    required
                    placeholder="TP. Hồ Chí Minh"
                  />
                </label>
              </div>

              <label className="h2h-field">
                <span className="h2h-field-label">Địa chỉ nhận hàng</span>
                <input
                  type="text"
                  className="h2h-input"
                  value={line1}
                  onChange={(event) => setLine1(event.target.value)}
                  required
                  minLength={5}
                  placeholder="Số nhà, đường, phường/xã..."
                />
              </label>

              {/* 5 Vietnam Payment Methods */}
              <div className="h2h-field">
                <span className="h2h-field-label">
                  Phương thức thanh toán Việt Nam
                </span>
                <div
                  role="radiogroup"
                  aria-label="Chọn phương thức thanh toán"
                  style={{ display: "grid", gap: "8px" }}
                >
                  {VN_PAYMENT_OPTIONS.map((option) => {
                    const selected = paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setPaymentMethod(option.id)}
                        style={{
                          textAlign: "left",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          border: selected
                            ? "1.5px solid var(--color-obsidian)"
                            : "1px solid var(--color-sand)",
                          background: selected
                            ? "var(--color-warm-cream)"
                            : "#ffffff",
                          cursor: "pointer",
                          display: "grid",
                          gap: "2px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                          }}
                        >
                          <strong
                            style={{
                              fontSize: "13px",
                              color: "var(--color-obsidian)",
                            }}
                          >
                            {selected ? "● " : "○ "}
                            {option.label}
                          </strong>
                          <span className="h2h-badge h2h-badge-new">
                            {option.badge}
                          </span>
                        </div>
                        <small
                          style={{
                            fontSize: "12px",
                            color: "var(--color-taupe)",
                          }}
                        >
                          {option.description}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                disabled={checkoutLoading}
              >
                {checkoutLoading
                  ? "Đang tạo đơn hàng..."
                  : `Tạo đơn · ${formatVnd(totalWithShipping)}`}
              </button>
            </form>
          )}
        </div>
      )}
    </AnimatedDrawer>
  );
}
