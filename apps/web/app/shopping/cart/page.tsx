"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckoutPanel } from "@/components/checkout-panel";
import { useShoppingStore } from "@/components/shopping-store";
import { useStore } from "@/components/store-context";
import { formatVnd } from "@/lib/api";

export default function ShoppingCartPage() {
  const { user, setAuthModalOpen } = useStore();
  const {
    lines, count, loading, checkoutLoading, checkoutResult, confirmedResult,
    refreshCart, updateQuantity, removeProduct, checkout, confirmOrder, clearResult,
  } = useShoppingStore();
  const [ready, setReady] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(async () => {
      await refreshCart();
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, [refreshCart]);

  const allIds = lines.map((line) => line.product.id);
  const checkedIds = selectedIds ?? allIds;
  const selectedLines = lines.filter((line) => checkedIds.includes(line.product.id));
  const selectedCount = selectedLines.reduce((sum, line) => sum + line.quantity, 0);
  const selectedSubtotal = selectedLines.reduce((sum, line) => sum + line.product.price_minor * line.quantity, 0);
  const shippingMinor = selectedSubtotal > 500000 ? 0 : selectedSubtotal > 0 ? 30000 : 0;
  const allSelected = allIds.length > 0 && checkedIds.length === allIds.length;
  const groups = Array.from(lines.reduce((map, line) => {
    const sellerName = line.product.seller_name || "Người bán H2H";
    const current = map.get(sellerName) ?? [];
    current.push(line);
    map.set(sellerName, current);
    return map;
  }, new Map<string, typeof lines>()));

  function toggleProduct(productId: string) {
    setSelectedIds((current) => {
      const selected = current ?? allIds;
      return selected.includes(productId)
        ? selected.filter((id) => id !== productId)
        : [...selected, productId];
    });
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : null);
  }

  function startCheckout() {
    if (!selectedIds?.length && selectedIds !== null) return;
    if (!selectedLines.length) return;
    setCheckoutOpen(true);
    document.getElementById("shopping-cart-checkout")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="shopping-cart-page">
      <nav className="shopping-breadcrumb h2h-container" aria-label="Breadcrumb">
        <Link href="/">Trang chủ</Link><span>/</span><Link href="/shopping">Mua sắm</Link><span>/</span><strong>Giỏ hàng</strong>
      </nav>
      <header className="shopping-cart-page-heading h2h-container">
        <div><span className="h2h-eyebrow">H2H MUA SẮM · RE-LOVED MARKET</span><h1>Giỏ hàng</h1></div>
        <Link href="/shopping">← Tiếp tục khám phá</Link>
      </header>

      <section className="shopping-cart-table h2h-container" aria-label="Sản phẩm trong giỏ">
        <div className="shopping-cart-table-head"><label><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Chọn tất cả sản phẩm" />Sản phẩm</label><span>Đơn giá</span><span>Số lượng</span><span>Số tiền</span><span>Thao tác</span></div>
        {loading || !ready ? <div className="shopping-cart-page-empty">Đang tải giỏ hàng...</div> : lines.length === 0 ? (
          <div className="shopping-cart-page-empty"><p>Giỏ hàng Mua sắm đang trống.</p><Link className="h2h-btn h2h-btn-obsidian" href="/shopping">Khám phá sản phẩm</Link></div>
        ) : groups.map(([sellerName, sellerLines]) => (
          <section className="shopping-cart-seller-group" key={sellerName}>
            <header><label><input type="checkbox" checked={sellerLines.every((line) => checkedIds.includes(line.product.id))} onChange={() => {
              const sellerIds = sellerLines.map((line) => line.product.id);
              const allSellerSelected = sellerIds.every((id) => checkedIds.includes(id));
              setSelectedIds(allSellerSelected ? checkedIds.filter((id) => !sellerIds.includes(id)) : [...new Set([...checkedIds, ...sellerIds])]);
            }} aria-label={`Chọn sản phẩm của ${sellerName}`} /><strong>{sellerName}</strong></label><span>Người bán</span></header>
            {sellerLines.map(({ product, quantity }) => {
              const image = product.images[0];
              return (
                <article className="shopping-cart-page-line" key={product.id}>
                  <label className="shopping-cart-line-select"><input type="checkbox" checked={checkedIds.includes(product.id)} onChange={() => toggleProduct(product.id)} aria-label={`Chọn ${product.title}`} /></label>
                  <Link href={`/shopping/${product.id}`} className="shopping-cart-page-image"><Image src={image?.url ?? "/images/collection-accessories.png"} alt={image?.alt ?? product.title} fill sizes="96px" /></Link>
                  <div className="shopping-cart-page-product"><Link href={`/shopping/${product.id}`}><strong>{product.title}</strong></Link><small>{product.category_name} · {product.condition_code.replaceAll("_", " ")}</small><span>{product.defects_disclosure ?? "Tình trạng chi tiết tại trang sản phẩm."}</span></div>
                  <strong className="shopping-cart-unit-price">{formatVnd(product.price_minor)}</strong>
                  <div className="shopping-cart-page-quantity"><button type="button" disabled={quantity <= 1} onClick={() => void updateQuantity(product.id, quantity - 1)} aria-label={`Giảm số lượng ${product.title}`}>−</button><span>{quantity}</span><button type="button" disabled={quantity >= product.available_quantity} onClick={() => void updateQuantity(product.id, quantity + 1)} aria-label={`Tăng số lượng ${product.title}`}>+</button></div>
                  <strong className="shopping-cart-line-total">{formatVnd(product.price_minor * quantity)}</strong>
                  <button type="button" className="shopping-cart-page-remove" onClick={() => void removeProduct(product.id)}>Xóa</button>
                </article>
              );
            })}
          </section>
        ))}
      </section>

      {lines.length > 0 ? <section className="shopping-cart-voucher h2h-container"><span>H2H Voucher</span><strong>Ưu đãi</strong><small>Chưa có chương trình giảm giá áp dụng cho giỏ này.</small><button type="button" disabled>Chọn voucher</button></section> : null}

      {checkoutOpen || checkoutResult ? (
        <section id="shopping-cart-checkout" className="shopping-cart-checkout h2h-container">
          <div className="shopping-section-heading"><div><span className="h2h-eyebrow">CHECKOUT · DEMO PAYMENT</span><h2>Thông tin nhận hàng</h2></div></div>
          <CheckoutPanel
            isAuthenticated={Boolean(user)}
            userName={user?.display_name ?? ""}
            subtotalMinor={selectedSubtotal || checkoutResult?.total_minor || 0}
            shippingMinor={shippingMinor}
            loading={checkoutLoading}
            result={checkoutResult ? { ...checkoutResult, payment_status: confirmedResult?.payment_status ?? checkoutResult.payment_status } : null}
            confirmed={Boolean(confirmedResult)}
            onLogin={() => setAuthModalOpen(true)}
            onSubmit={async (address, method) => checkout(address, method, checkedIds)}
            onConfirm={() => confirmOrder()}
            onBack={() => { clearResult(); setCheckoutOpen(false); }}
            onContinue={() => { clearResult(); setCheckoutOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            guestDescription="Đăng nhập để đặt đơn các món đã chọn; những món chưa chọn sẽ ở lại trong giỏ."
          />
        </section>
      ) : null}

      {lines.length > 0 && !checkoutResult ? (
        <div className="shopping-cart-sticky-total h2h-container">
          <label><input type="checkbox" checked={allSelected} onChange={toggleAll} />Chọn tất cả ({count})</label>
          <div><span>Đã chọn {selectedCount} món</span><strong>Tạm tính {formatVnd(selectedSubtotal)}</strong><small>Vận chuyển {shippingMinor ? formatVnd(shippingMinor) : "Miễn phí"}</small></div>
          <button type="button" className="h2h-btn h2h-btn-obsidian" disabled={!selectedCount || loading} onClick={startCheckout}>Mua hàng · {formatVnd(selectedSubtotal + shippingMinor)}</button>
        </div>
      ) : null}
    </main>
  );
}