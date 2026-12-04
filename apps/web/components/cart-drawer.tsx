"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatedDrawer } from "@/components/motion-primitives";
import { CheckoutPanel } from "@/components/checkout-panel";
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
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const currentPaymentState = checkoutResult?.payment_status ?? "";
  const activePaymentMethod = checkoutResult?.paymentMethod ?? checkoutPaymentMethod;
  const checkoutConfirmed = currentPaymentState === "paid" || currentPaymentState === "due_on_delivery";

  async function handleConfirmPayment() {
    if (confirmingPayment) return;
    setConfirmingPayment(true);
    try {
      await confirmPayment();
    } finally {
      setConfirmingPayment(false);
    }
  }

  function handleExploreMarketplace() {
    setCartDrawerOpen(false);
    router.push("/blindbox");
  }

  return (
    <AnimatedDrawer open={cartDrawerOpen} onClose={() => setCartDrawerOpen(false)} className="h2h-drawer-panel" ariaLabel="Giỏ hàng và thanh toán Blindbox">
      <div className="h2h-drawer-header">
        <div><span className="h2h-eyebrow">GIỎ HÀNG BLINDBOX</span><h2 className="h2h-drawer-title">Giỏ của bạn ({cartCount})</h2></div>
        <button type="button" className="h2h-close-btn" onClick={() => setCartDrawerOpen(false)} aria-label="Đóng giỏ hàng">×</button>
      </div>

      {checkoutResult ? (
        <CheckoutPanel
          isAuthenticated={Boolean(user)}
          userName={user?.display_name ?? ""}
          subtotalMinor={cartSubtotalMinor}
          shippingMinor={shippingMinor}
          loading={checkoutLoading || confirmingPayment}
          result={{ ...checkoutResult, payment_method: activePaymentMethod }}
          confirmed={checkoutConfirmed}
          onLogin={() => { setCartDrawerOpen(false); setAuthModalOpen(true); }}
          onSubmit={async (address, method) => { await submitCheckout(address, method); }}
          onConfirm={() => handleConfirmPayment()}
          onBack={clearCheckoutResult}
          onContinue={() => { clearCheckoutResult(); setCartDrawerOpen(false); }}
          guestDescription="Đăng nhập để đặt hàng Blindbox và giữ chỗ tồn kho theo thời hạn của đơn."
        >
          {currentPaymentState === "paid" ? (
            <button type="button" className="h2h-btn h2h-btn-champagne h2h-btn-full" onClick={() => openRevealForOrderIdOrLatest(checkoutResult.order_id)}>
              Mở hộp Blindbox
            </button>
          ) : null}
        </CheckoutPanel>
      ) : cartItems.length === 0 ? (
        <div className="h2h-empty-state" style={{ marginTop: "var(--space-24)" }}>
          <p>Giỏ hàng Blindbox của bạn đang trống.</p>
          <button type="button" className="h2h-btn h2h-btn-obsidian" onClick={handleExploreMarketplace}>Khám phá Bộ sưu tập</button>
        </div>
      ) : (
        <div className="blindbox-cart-content">
          <div className="blindbox-cart-lines">
            {cartItems.map((item) => {
              const media = resolveBlindboxMedia({ slug: item.slug, title: item.title, categorySlug: item.categorySlug, categoryName: item.categoryName });
              return (
                <article className="blindbox-cart-line" key={item.skuId}>
                  <div className="blindbox-cart-image"><Image src={media.primary.src} alt={item.title} fill sizes="64px" quality={75} style={{ objectFit: "cover" }} /></div>
                  <div className="blindbox-cart-line-copy">
                    <div className="blindbox-cart-line-heading"><div><strong>{item.title}</strong><small>{[item.variantLabel, item.skuCode].filter(Boolean).join(" · ")}</small></div><button type="button" className="h2h-text-action" onClick={() => removeFromCart(item.skuId)} aria-label={`Xóa ${item.title} khỏi giỏ`}>Xóa</button></div>
                    <div className="blindbox-cart-line-controls"><strong>{formatVnd(item.priceMinor * item.quantity)}</strong><div><button type="button" onClick={() => updateCartQty(item.skuId, -1)} aria-label={`Giảm số lượng ${item.title}`}>−</button><span>{item.quantity}</span><button type="button" onClick={() => updateCartQty(item.skuId, 1)} aria-label={`Tăng số lượng ${item.title}`}>+</button></div></div>
                  </div>
                </article>
              );
            })}
          </div>
          <CheckoutPanel
            isAuthenticated={Boolean(user)}
            userName={user?.display_name ?? ""}
            subtotalMinor={cartSubtotalMinor}
            shippingMinor={shippingMinor}
            loading={checkoutLoading}
            onLogin={() => { setCartDrawerOpen(false); setAuthModalOpen(true); }}
            onSubmit={async (address, method) => { await submitCheckout(address, method); }}
            guestDescription="Đăng nhập để đặt hàng Blindbox và giữ chỗ tồn kho theo thời hạn của đơn."
          />
        </div>
      )}
    </AnimatedDrawer>
  );
}
