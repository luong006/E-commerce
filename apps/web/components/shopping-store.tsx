"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  addShoppingCartItem,
  checkoutShopping,
  confirmShoppingOrder,
  createBlindboxCart,
  deleteShoppingCartItem,
  getShoppingCart,
  SHOPPING_CART_STORAGE_KEY,
  updateShoppingCartItem,
} from "@/lib/api";
import { useStore } from "@/components/store-context";
import type { ShoppingCartLine, ShoppingCheckoutResponse, StoredCartSession } from "@/lib/types";
import { CheckoutPanel } from "@/components/checkout-panel";

interface ShoppingStoreValue {
  lines: ShoppingCartLine[];
  count: number;
  subtotalMinor: number;
  loading: boolean;
  checkoutLoading: boolean;
  drawerOpen: boolean;
  refreshCart: () => Promise<void>;
  checkoutResult: ShoppingCheckoutResponse | null;
  confirmedResult: { order_status: string; payment_status: string } | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  addProduct: (productId: string, quantity?: number) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeProduct: (productId: string) => Promise<void>;
  checkout: (address: Record<string, unknown>, paymentMethod: "cod" | "bank_transfer", selectedProductIds?: string[]) => Promise<void>;
  confirmOrder: () => Promise<void>;
  clearResult: () => void;
}

const ShoppingStore = createContext<ShoppingStoreValue | null>(null);

function readSession(): StoredCartSession | null {
  try {
    const raw = window.localStorage.getItem(SHOPPING_CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) as StoredCartSession : null;
  } catch {
    return null;
  }
}

function writeSession(session: StoredCartSession): void {
  window.localStorage.setItem(SHOPPING_CART_STORAGE_KEY, JSON.stringify(session));
}

export function ShoppingStoreProvider({ children }: { children: ReactNode }) {
  const { token, user, setAuthModalOpen, notify } = useStore();
  const [session, setSession] = useState<StoredCartSession | null>(null);
  const [lines, setLines] = useState<ShoppingCartLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<ShoppingCheckoutResponse | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<{ order_status: string; payment_status: string } | null>(null);
  const subtotalMinor = lines.reduce((sum, line) => sum + line.product.price_minor * line.quantity, 0);

  const ensureSession = useCallback(async () => {
    if (session) return session;
    const stored = typeof window !== "undefined" ? readSession() : null;
    if (stored) {
      setSession(stored);
      return stored;
    }
    const created = await createBlindboxCart();
    const next = { cartId: created.cart_id, guestToken: created.guest_token };
    setSession(next);
    writeSession(next);
    return next;
  }, [session]);

  const refreshCart = useCallback(async () => {
    setLoading(true);
    try {
      const active = await ensureSession();
      const result = await getShoppingCart(active.cartId, active.guestToken);
      setLines(result.items);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể tải giỏ hàng.");
    } finally {
      setLoading(false);
    }
  }, [ensureSession, notify]);

  useEffect(() => {
    if (!drawerOpen) return;
    queueMicrotask(() => {
      if (typeof window !== "undefined") void refreshCart();
    });
  }, [drawerOpen, refreshCart]);

  const addProduct = useCallback(async (productId: string, quantity = 1) => {
    try {
      const active = await ensureSession();
      await addShoppingCartItem({ cart_id: active.cartId, guest_token: active.guestToken, product_id: productId, quantity });
      await refreshCart();
      setCheckoutResult(null);
      setConfirmedResult(null);
      setDrawerOpen(true);
      notify("success", "Đã thêm sản phẩm vào giỏ Mua sắm.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể thêm sản phẩm vào giỏ.");
    }
  }, [ensureSession, notify, refreshCart]);

  const updateQuantity = useCallback(async (productId: string, quantity: number) => {
    try {
      const active = await ensureSession();
      await updateShoppingCartItem(active.cartId, active.guestToken, productId, quantity);
      await refreshCart();
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể cập nhật số lượng.");
    }
  }, [ensureSession, notify, refreshCart]);

  const removeProduct = useCallback(async (productId: string) => {
    try {
      const active = await ensureSession();
      await deleteShoppingCartItem(active.cartId, active.guestToken, productId);
      await refreshCart();
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể xóa sản phẩm.");
    }
  }, [ensureSession, notify, refreshCart]);

  const checkout = useCallback(async (address: Record<string, unknown>, paymentMethod: "cod" | "bank_transfer", selectedProductIds?: string[]) => {
    if (!user || !token) {
      setAuthModalOpen(true);
      notify("info", "Đăng nhập để tiếp tục đặt hàng; giỏ hàng được giữ lại.");
      return;
    }
    const checkoutLines = selectedProductIds === undefined
      ? lines
      : lines.filter((line) => selectedProductIds.includes(line.product.id));
    if (!checkoutLines.length) {
      notify("error", "Giỏ Mua sắm đang trống.");
      return;
    }
    setCheckoutLoading(true);
    try {
      const active = await ensureSession();
      const checkoutSubtotal = checkoutLines.reduce((sum, line) => sum + line.product.price_minor * line.quantity, 0);
      const shippingMinor = checkoutSubtotal > 500000 ? 0 : 30000;
      const result = await checkoutShopping(token, {
        cart_id: active.cartId,
        guest_token: active.guestToken,
        shipping_address: address,
        payment_method: paymentMethod,
        ...(selectedProductIds?.length ? { selected_product_ids: selectedProductIds } : {}),
      });
      setCheckoutResult(result);
      setConfirmedResult(null);
      await refreshCart();
      notify("success", `Đã tạo đơn ${result.order_number}.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể tạo đơn hàng.");
    } finally {
      setCheckoutLoading(false);
    }
  }, [ensureSession, lines, notify, refreshCart, setAuthModalOpen, token, user]);

  const confirmOrder = useCallback(async () => {
    if (!checkoutResult || !token) return;
    setCheckoutLoading(true);
    try {
      const result = await confirmShoppingOrder(token, checkoutResult.order_id);
      setConfirmedResult({ order_status: result.order_status, payment_status: result.payment_status });
      notify("success", result.payment_status === "paid" ? "Thanh toán demo đã được xác nhận." : "Đơn COD được xác nhận; tiền sẽ thu khi giao hàng.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Không thể xác nhận đơn.");
    } finally {
      setCheckoutLoading(false);
    }
  }, [checkoutResult, notify, token]);

  const clearResult = useCallback(() => {
    setCheckoutResult(null);
    setConfirmedResult(null);
  }, []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  const value = useMemo<ShoppingStoreValue>(() => ({
    lines, count, subtotalMinor, loading, checkoutLoading, drawerOpen, checkoutResult, confirmedResult,
    openDrawer, closeDrawer, refreshCart, addProduct, updateQuantity, removeProduct, checkout, confirmOrder, clearResult,
  }), [lines, count, subtotalMinor, loading, checkoutLoading, drawerOpen, checkoutResult, confirmedResult, openDrawer, closeDrawer, refreshCart, addProduct, updateQuantity, removeProduct, checkout, confirmOrder, clearResult]);

  return <ShoppingStore.Provider value={value}>{children}<ShoppingCartDrawer /></ShoppingStore.Provider>;
}

export function useShoppingStore() {
  const value = useContext(ShoppingStore);
  if (!value) throw new Error("useShoppingStore must be used inside ShoppingStoreProvider");
  return value;
}

function ShoppingCartDrawer() {
  const { user, setAuthModalOpen } = useStore();
  const {
    lines, count, subtotalMinor, loading, checkoutLoading, drawerOpen, checkoutResult, confirmedResult,
    closeDrawer, updateQuantity, removeProduct, checkout, confirmOrder, clearResult,
  } = useShoppingStore();
  const shippingMinor = subtotalMinor > 500000 ? 0 : 30000;

  const sharedCheckout = (
    <CheckoutPanel
      isAuthenticated={Boolean(user)}
      userName={user?.display_name ?? ""}
      subtotalMinor={subtotalMinor}
      shippingMinor={shippingMinor}
      loading={checkoutLoading}
      result={checkoutResult ? { ...checkoutResult, payment_status: confirmedResult?.payment_status ?? checkoutResult.payment_status } : null}
      confirmed={Boolean(confirmedResult)}
      onLogin={() => { closeDrawer(); setAuthModalOpen(true); }}
      onSubmit={async (address, method) => { await checkout(address, method); }}
      onConfirm={() => confirmOrder()}
      onBack={clearResult}
      onContinue={() => { clearResult(); closeDrawer(); }}
      guestDescription="Đăng nhập để đặt đơn Mua sắm; giỏ hàng được giữ lại trong tài khoản phiên này."
    />
  );

  return (
    <div className={`shopping-cart-overlay${drawerOpen ? " is-open" : ""}`} aria-hidden={!drawerOpen}>
      <button className="shopping-cart-backdrop" onClick={closeDrawer} aria-label="Đóng giỏ" tabIndex={drawerOpen ? 0 : -1} />
      <aside className="shopping-cart-panel" role="dialog" aria-modal="true" aria-label="Giỏ hàng Mua sắm">
        <header className="shopping-cart-header">
          <div><span className="h2h-eyebrow">H2H MUA SẮM</span><h2>Giỏ hàng <small>{count}</small></h2><Link className="shopping-cart-full-link" href="/shopping/cart">Mở trang giỏ đầy đủ →</Link></div>
          <button type="button" className="h2h-close-btn" onClick={closeDrawer} aria-label="Đóng giỏ hàng">×</button>
        </header>
        {checkoutResult ? (
          <div className="shopping-cart-body">{sharedCheckout}</div>
        ) : loading ? (
          <p className="shopping-cart-empty">Đang tải giỏ hàng...</p>
        ) : lines.length === 0 ? (
          <p className="shopping-cart-empty">Giỏ Mua sắm đang trống.</p>
        ) : (
          <div className="shopping-cart-body">
            <div className="shopping-cart-lines">
              {lines.map(({ product, quantity }) => (
                <article className="shopping-cart-line" key={product.id}>
                  <Image src={product.images[0]?.url ?? "/images/collection-accessories.png"} alt={product.images[0]?.alt ?? product.title} width={82} height={82} sizes="82px" unoptimized />
                  <div className="shopping-cart-line-copy"><strong>{product.title}</strong><span>{formatPrice(product.price_minor)}</span><small>{product.condition_code.replaceAll("_", " ")}</small>
                    <div className="shopping-quantity"><button type="button" onClick={() => void updateQuantity(product.id, quantity - 1)} aria-label="Giảm số lượng">−</button><span>{quantity}</span><button type="button" onClick={() => void updateQuantity(product.id, quantity + 1)} aria-label="Tăng số lượng">+</button><button type="button" className="shopping-remove" onClick={() => void removeProduct(product.id)}>Xóa</button></div>
                  </div>
                </article>
              ))}
            </div>
            {sharedCheckout}
          </div>
        )}
      </aside>
    </div>
  );
}

function formatPrice(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)} đ`;
}

function formatStatus(status: string): string {
  if (status === "paid") return "Đã thanh toán demo";
  if (status === "due_on_delivery") return "Chờ thu khi giao hàng";
  return "Chờ xác nhận";
}
