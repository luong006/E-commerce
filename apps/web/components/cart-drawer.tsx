"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatedDrawer } from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { formatVnd } from "@/lib/api";
import { resolveBlindboxMedia } from "@/lib/catalog-media";

export function CartDrawer() {
  const router = useRouter();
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
    checkoutPaymentMethod,
    submitCheckout,
    clearCheckoutResult,
    confirmPayment,
    openRevealForOrderIdOrLatest,
  } = useStore();

  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [phone, setPhone] = useState("0901234567");
  const [line1, setLine1] = useState("72 Lê Thánh Tôn, Phường Bến Nghé");
  const [city, setCity] = useState("TP. Hồ Chí Minh");
  const [district, setDistrict] = useState("Quận 1");
  const [ward, setWard] = useState("Phường Bến Nghé");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bank_transfer">("cod");
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  const fullNameValue = fullNameInput ?? user?.display_name ?? "";
  const totalWithShipping = cartSubtotalMinor + shippingMinor;
  const currentPaymentState = checkoutResult?.payment_status ?? "";
  const currentOrderState = checkoutResult?.status ?? "";
  const isPaid = currentPaymentState === "paid";
  const activePaymentMethod =
    checkoutResult?.paymentMethod ?? checkoutPaymentMethod ?? paymentMethod;

  async function handleConfirmPayment() {
    if (confirmingPayment) return;
    setConfirmingPayment(true);
    try {
      await confirmPayment();
    } finally {
      setConfirmingPayment(false);
    }
  }

  async function handleCheckoutSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitCheckout({
      full_name: fullNameValue.trim() || "Khách hàng Hype2Hand",
      phone: phone.trim(),
      line1: line1.trim(),
      ward: ward.trim(),
      district: district.trim(),
      city: city.trim(),
      country: "VN",
    }, paymentMethod);
  }

  function handleExploreMarketplace() {
    setCartDrawerOpen(false);
    router.push("/blindbox");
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
              Phương thức:{" "}
              <strong>
                {activePaymentMethod === "bank_transfer"
                  ? "Chuyển khoản ngân hàng (VietQR)"
                  : "Thanh toán khi nhận hàng (COD)"}
              </strong>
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
              <span className="h2h-eyebrow">
                {activePaymentMethod === "bank_transfer"
                  ? "QUÉT QR ĐỂ CHUYỂN KHOẢN"
                  : "XÁC NHẬN THANH TOÁN COD"}
              </span>

              {activePaymentMethod === "bank_transfer" ? (
                <div style={{ display: "grid", justifyItems: "center", gap: 10 }}>
                  <Image
                    src="/images/h2h-payment-qr.png"
                    alt="QR chuyển khoản VietQR Hype2Hand"
                    width={360}
                    height={360}
                    sizes="360px"
                    style={{
                      width: "min(100%, 300px)",
                      height: "auto",
                      borderRadius: 12,
                      border: "1px solid var(--color-sand)",
                      background: "#fff",
                    }}
                  />
                  <div
                    style={{
                      display: "grid",
                      gap: 4,
                      textAlign: "center",
                      fontSize: 13,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    <strong>
                      Nội dung chuyển khoản: {checkoutResult.order_number}
                    </strong>
                    <span>
                      Số tiền: <strong>{formatVnd(checkoutResult.total_minor)}</strong>
                    </span>
                  </div>
                </div>
              ) : (
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "var(--color-deep-brown)",
                    lineHeight: 1.6,
                  }}
                >
                  Đơn hàng <strong>{checkoutResult.order_number}</strong> đã giữ
                  chỗ tồn kho 30 phút. Tổng thu hộ khi giao hàng:{" "}
                  <strong>{formatVnd(checkoutResult.total_minor)}</strong>. Nhấn
                  xác nhận bên dưới để hoàn tất thanh toán COD và mở hộp kèm
                  thẻ sưu tầm.
                </p>
              )}

              <button
                type="button"
                className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                disabled={confirmingPayment}
                onClick={() => void handleConfirmPayment()}
              >
                {confirmingPayment
                  ? "Đang xác nhận thanh toán..."
                  : activePaymentMethod === "bank_transfer"
                    ? "Tôi đã chuyển khoản"
                    : "Xác nhận thanh toán COD"}
              </button>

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
                categorySlug: item.categorySlug,
                categoryName: item.categoryName,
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
                Vui lòng đăng nhập hoặc đăng ký để đặt hàng Blindbox, giữ chỗ
                tồn kho 30 phút và mở hộp trực tuyến.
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
                <span className="h2h-eyebrow">PHƯƠNG THỨC THANH TOÁN</span>
                <div className="h2h-payment-choice">
                  <strong>Chuyển khoản ngân hàng (VietQR)</strong>
                  <span>Quét mã QR nhận tiền & đối soát theo mã đơn hàng</span>
                </div>
                <div className="h2h-payment-choice">
                  <strong>Thanh toán khi nhận hàng (COD)</strong>
                  <span>Thanh toán trực tiếp cho đơn vị giao hàng toàn quốc</span>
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

              <div className="h2h-field">
                <span className="h2h-field-label">Phương thức thanh toán</span>
                <button type="button" className="h2h-payment-choice" style={{ textAlign: "left", cursor: "pointer", borderColor: paymentMethod === "cod" ? "var(--color-obsidian)" : undefined, background: paymentMethod === "cod" ? "var(--color-warm-cream)" : undefined }} onClick={() => setPaymentMethod("cod")}>
                  <strong>Thanh toán khi nhận hàng (COD)</strong>
                  <span>Thanh toán cho đơn vị giao hàng · Áp dụng khu vực hỗ trợ</span>
                </button>
                <button type="button" className="h2h-payment-choice" style={{ textAlign: "left", cursor: "pointer", borderColor: paymentMethod === "bank_transfer" ? "var(--color-obsidian)" : undefined, background: paymentMethod === "bank_transfer" ? "var(--color-warm-cream)" : undefined }} onClick={() => setPaymentMethod("bank_transfer")}>
                  <strong>Chuyển khoản ngân hàng (VietQR)</strong>
                  <span>Quét mã VietQR · Ghi mã đơn trong nội dung chuyển khoản</span>
                </button>
              </div>

              <button type="submit" className="h2h-btn h2h-btn-obsidian h2h-btn-full" disabled={checkoutLoading}>
                {checkoutLoading ? "Đang xử lý đơn hàng..." : `Đặt hàng · ${formatVnd(totalWithShipping)}`}
              </button>
            </form>
          )}
        </div>
      )}
    </AnimatedDrawer>
  );
}
