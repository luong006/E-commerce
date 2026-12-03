"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
const TOKEN_KEY = "h2h_access_token";
const CART_KEY = "h2h_cart";
const CART_ITEMS_KEY = "h2h_cart_items";
const SHIPPING_MINOR = 30000;

function subscribeToToken(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("h2h-token-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("h2h-token-change", listener);
  };
}

function getTokenSnapshot() { return window.localStorage.getItem(TOKEN_KEY) || ""; }
function getServerTokenSnapshot() { return ""; }
function storeToken(token: string) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event("h2h-token-change"));
}

function formatVnd(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value) + " VND";
}

function readCart() {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.localStorage.getItem(CART_KEY) || "null"); }
  catch { return null; }
}

function saveCart(cart: unknown) {
  if (cart) window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
  else window.localStorage.removeItem(CART_KEY);
}

function readCartItems(): CartItem[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(window.localStorage.getItem(CART_ITEMS_KEY) || "[]"); }
  catch { return []; }
}

function saveCartItems(items: CartItem[]) {
  if (items.length) window.localStorage.setItem(CART_ITEMS_KEY, JSON.stringify(items));
  else window.localStorage.removeItem(CART_ITEMS_KEY);
}

type Blindbox = {
  id: string; title: string; description: string; seal_condition: string;
  randomness_disclosure: Record<string, unknown> | null;
  skus: Array<{ id: string; sku_code: string; variant_label: string | null; price_minor: number; available_quantity: number | null }>;
};

type Auction = {
  auction_session_id: string; title: string; status: string; currency_code: string;
  starting_bid_minor: number; current_bid_minor: number | null; minimum_bid_minor: number; ends_at: string;
};

type CartItem = {
  skuId: string; title: string; skuCode: string; priceMinor: number; quantity: number;
};

type Me = { user_id: string; display_name: string; email: string; roles: string[] };

export default function HomePage() {
  const [blindboxes, setBlindboxes] = useState<Blindbox[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [me, setMe] = useState<Me | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<{ cartId: string; guestToken: string } | null>(() => readCart());
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readCartItems());
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [payment, setPayment] = useState<{ attemptId: string; orderId: string; orderNumber: string } | null>(null);
  const [selectedAuction, setSelectedAuction] = useState<string>("");
  const [auctionDetail, setAuctionDetail] = useState<Record<string, unknown> | null>(null);
  const [bidBusy, setBidBusy] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [dashboardSection, setDashboardSection] = useState("buyer");
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [buyerOrders, setBuyerOrders] = useState<Array<Record<string, unknown>>>([]);
  const [sellerListings, setSellerListings] = useState<Array<Record<string, unknown>>>([]);
  const [moderationQueue, setModerationQueue] = useState<Array<Record<string, unknown>>>([]);
  const [shopInventory, setShopInventory] = useState<Array<Record<string, unknown>>>([]);
  const [shopOrders, setShopOrders] = useState<Array<Record<string, unknown>>>([]);
  const token = useSyncExternalStore(subscribeToToken, getTokenSnapshot, getServerTokenSnapshot);

  async function loadCatalog() {
    const [blindboxResponse, auctionResponse] = await Promise.all([
      fetch(`${API}/api/v1/blindboxes`), fetch(`${API}/api/v1/auctions`),
    ]);
    if (!blindboxResponse.ok || !auctionResponse.ok) throw new Error("Không tải được dữ liệu marketplace");
    const blindboxData = await blindboxResponse.json();
    const auctionData = await auctionResponse.json();
    setBlindboxes(blindboxData.items || []);
    setAuctions(auctionData.items || []);
  }

  useEffect(() => {
    Promise.all([
      fetch(`${API}/api/v1/blindboxes`).then((response) => response.ok ? response.json() : Promise.reject(new Error("Không tải được Blindbox"))),
      fetch(`${API}/api/v1/auctions`).then((response) => response.ok ? response.json() : Promise.reject(new Error("Không tải được đấu giá"))),
    ])
      .then(([blindboxData, auctionData]) => {
        setBlindboxes(blindboxData.items || []);
        setAuctions(auctionData.items || []);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Không kết nối được API"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : null)
      .then(setMe)
      .catch(() => setMe(null));
  }, [token]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = authMode === "register"
      ? { email: form.get("email"), password: form.get("password"), display_name: form.get("display_name") }
      : { email: form.get("email"), password: form.get("password") };
    const response = await fetch(`${API}/api/v1/auth/${authMode}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) { setError(typeof data.detail === "string" ? data.detail : "Đăng nhập thất bại"); return; }
    storeToken(data.access_token);
    setError(""); setNotice(authMode === "register" ? "Tài khoản demo đã được tạo." : "Đăng nhập thành công.");
  }

  async function logout() {
    if (token) await fetch(`${API}/api/v1/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    storeToken(""); setMe(null); setPayment(null); setNotice("Đã đăng xuất.");
  }

  async function addToCart(product: Blindbox, sku: Blindbox['skus'][number]) {
    try {
      let activeCart = cart;
      if (!activeCart) {
        const response = await fetch(`${API}/api/v1/blindboxes/carts`, { method: "POST" });
        const data = await response.json();
        if (!response.ok) throw new Error("Không tạo được giỏ hàng");
        activeCart = { cartId: data.cart_id, guestToken: data.guest_token };
        setCart(activeCart); saveCart(activeCart);
      }
      const response = await fetch(`${API}/api/v1/blindboxes/carts/${activeCart.cartId}/items?guest_token=${encodeURIComponent(activeCart.guestToken)}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sku_id: sku.id, quantity: 1 }),
      });
      if (!response.ok) throw new Error((await response.json()).detail || "Không thêm được sản phẩm");
      setCartItems((items) => {
        const existing = items.find((item) => item.skuId === sku.id);
        const next = existing
          ? items.map((item) => item.skuId === sku.id ? { ...item, quantity: item.quantity + 1 } : item)
          : [...items, { skuId: sku.id, title: product.title, skuCode: sku.sku_code, priceMinor: sku.price_minor, quantity: 1 }];
        saveCartItems(next);
        return next;
      });
      setCartOpen(true); setNotice("Đã thêm vào giỏ hàng.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Thêm vào giỏ thất bại"); }
  }

  function changeQuantity(skuId: string, delta: number) {
    setCartItems((items) => {
      const next = items.map((item) => item.skuId === skuId ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item);
      saveCartItems(next);
      return next;
    });
  }

  async function checkout() {
    if (!token) { setCartOpen(false); document.querySelector("#account")?.scrollIntoView(); setError("Vui lòng đăng nhập trước khi thanh toán."); return; }
    if (!cart || cartItems.length === 0) return;
    setCheckoutBusy(true); setError("");
    try {
      const cartResponse = await fetch(`${API}/api/v1/blindboxes/carts`, { method: "POST" });
      const cartData = await cartResponse.json();
      if (!cartResponse.ok) throw new Error("Không tạo được giỏ checkout");
      const checkoutCart = { cartId: cartData.cart_id, guestToken: cartData.guest_token };
      for (const item of cartItems) {
        const addResponse = await fetch(`${API}/api/v1/blindboxes/carts/${checkoutCart.cartId}/items?guest_token=${encodeURIComponent(checkoutCart.guestToken)}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sku_id: item.skuId, quantity: item.quantity }),
        });
        if (!addResponse.ok) throw new Error((await addResponse.json()).detail || "Không đồng bộ được giỏ hàng");
      }
      setCart(checkoutCart); saveCart(checkoutCart);
      const subtotal = cartItems.reduce((sum, item) => sum + item.priceMinor * item.quantity, 0);
      const response = await fetch(`${API}/api/v1/blindboxes/checkout`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ cart_id: checkoutCart.cartId, guest_token: checkoutCart.guestToken, shipping_address: { full_name: me?.display_name || "Buyer", line1: "Demo address", city: "Ho Chi Minh City", country: "VN" }, shipping_minor: SHIPPING_MINOR }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Thanh toán không thể khởi tạo");
      setPayment({ attemptId: data.payment_attempt_id, orderId: data.order_id, orderNumber: data.order_number });
      setNotice(`Đơn ${data.order_number} đã được đặt. Tổng dự kiến ${formatVnd(subtotal + SHIPPING_MINOR)}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Checkout thất bại"); }
    finally { setCheckoutBusy(false); }
  }

  async function simulatePayment(result: "success" | "failed" | "pending") {
    if (!payment || !token) return;
    setCheckoutBusy(true);
    const response = await fetch(`${API}/api/v1/blindboxes/payment-attempts/${payment.attemptId}/simulate`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ result }),
    });
    const data = await response.json();
    if (!response.ok) { setError(typeof data.detail === "string" ? data.detail : "Mô phỏng thanh toán thất bại"); }
    else if (result === "success") {
      setNotice(`Thanh toán mô phỏng thành công. Đơn ${payment.orderNumber} đã chuyển sang trạng thái ${data.order_status}.`);
      setCartItems([]); setCart(null); saveCart(null); saveCartItems([]); setPayment(null); setCartOpen(false);
    } else if (result === "failed") setNotice("Thanh toán mô phỏng thất bại. Bạn có thể thử lại.");
    else setNotice("Thanh toán đang ở trạng thái chờ xử lý.");
    setCheckoutBusy(false);
  }

  async function openAuction(auctionSessionId: string) {
    setSelectedAuction(auctionSessionId);
    const response = await fetch(`${API}/api/v1/auctions/${auctionSessionId}`);
    if (response.ok) setAuctionDetail(await response.json());
  }

  async function placeBid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { setError("Vui lòng đăng nhập để đặt bid."); document.querySelector("#account")?.scrollIntoView(); return; }
    const form = new FormData(event.currentTarget);
    setBidBusy(true);
    const response = await fetch(`${API}/api/v1/auctions/${selectedAuction}/bids`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount_minor: Number(form.get("amount")), idempotency_key: crypto.randomUUID() }),
    });
    const data = await response.json();
    if (!response.ok) {
      if (data.detail?.minimum_bid_minor) setError(`Bid chưa đủ. Mức tối thiểu tiếp theo: ${formatVnd(data.detail.minimum_bid_minor)}.`);
      else setError(typeof data.detail === "string" ? data.detail : "Không thể đặt bid");
    } else {
      setNotice(`Bid ${formatVnd(data.amount_minor)} đã được chấp nhận.`);
      await openAuction(selectedAuction); await loadCatalog();
    }
    setBidBusy(false);
  }

  async function openDashboard(section: string) {
    setDashboardSection(section); setDashboardOpen(true);
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [categoryResponse, buyerResponse] = await Promise.all([
        fetch(`${API}/api/v1/categories`), fetch(`${API}/api/v1/buyer/orders`, { headers }),
      ]);
      if (categoryResponse.ok) setCategories((await categoryResponse.json()).items || []);
      if (buyerResponse.ok) setBuyerOrders((await buyerResponse.json()).items || []);

      if (roles.includes("SELLER") || roles.includes("C2C_SELLER") || roles.includes("ADMIN")) {
        const response = await fetch(`${API}/api/v1/seller/listings`, { headers });
        if (response.ok) setSellerListings((await response.json()).items || []);
      }
      if (roles.includes("MODERATOR") || roles.includes("ADMIN")) {
        const response = await fetch(`${API}/api/v1/moderation/listings`, { headers });
        if (response.ok) setModerationQueue((await response.json()).items || []);
      }
      if (roles.includes("SHOP_OPERATOR") || roles.includes("ADMIN")) {
        const [inventoryResponse, orderResponse] = await Promise.all([
          fetch(`${API}/api/v1/shop/inventory`, { headers }), fetch(`${API}/api/v1/shop/orders`, { headers }),
        ]);
        if (inventoryResponse.ok) setShopInventory((await inventoryResponse.json()).items || []);
        if (orderResponse.ok) setShopOrders((await orderResponse.json()).items || []);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được dashboard");
    }
  }

  async function sellerOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${API}/api/v1/seller/onboarding`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ seller_name: form.get("seller_name"), contact_preferences: form.get("contact_preferences") }),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.detail === "string" ? data.detail : "Onboarding thất bại");
    else setNotice(`Seller profile đã tạo: ${data.onboarding_status}`);
  }

  async function createSellerListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${API}/api/v1/seller/listings`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category_id: form.get("category_id"), title: form.get("title"), description: form.get("description"), condition_code: form.get("condition_code"), defects_disclosure: form.get("defects_disclosure"), included_items: form.get("included_items") }),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.detail === "string" ? data.detail : "Tạo listing thất bại");
    else { setNotice(`Listing đã gửi duyệt: ${data.moderation_status}`); await openDashboard("seller"); }
  }

  async function reviewListing(listingId: string, decision: "approved" | "changes_requested" | "rejected") {
    const response = await fetch(`${API}/api/v1/moderation/listings/${listingId}/review`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ decision, reason: decision === "approved" ? "Thông tin listing đã đủ để xuất bản" : "Listing cần chỉnh sửa thông tin" }),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.detail === "string" ? data.detail : "Duyệt listing thất bại");
    else { setNotice(`Listing đã chuyển sang ${data.moderation_status}`); await openDashboard("moderator"); }
  }

  async function adjustInventory(skuId: string, quantityDelta: number) {
    const response = await fetch(`${API}/api/v1/shop/inventory/${skuId}/adjust`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ quantity_delta: quantityDelta, reason: quantityDelta > 0 ? "Restock qua dashboard demo" : "Điều chỉnh kho qua dashboard demo" }),
    });
    const data = await response.json();
    if (!response.ok) setError(typeof data.detail === "string" ? data.detail : "Điều chỉnh kho thất bại");
    else { setNotice(`Kho SKU đã cập nhật: ${data.available_qty} khả dụng`); await openDashboard("operator"); }
  }

  const subtotal = cartItems.reduce((sum, item) => sum + item.priceMinor * item.quantity, 0);
  const roles = me?.roles || [];

  return (
    <main>
      <header className="topbar">
        <a className="wordmark" href="#home">HYPE<span>2</span>HAND</a>
        <nav className="navigation" aria-label="Điều hướng chính">
          <a href="#blindbox">Blindbox</a><a href="#auctions">Đấu giá</a>
          {me && <button className="nav-button" onClick={() => openDashboard("buyer")}>Dashboard</button>}
          {me ? <button className="nav-button" onClick={logout}>{me.display_name} · Thoát</button> : <a href="#account">Tài khoản</a>}
          <button className="cart-button" onClick={() => setCartOpen(true)}>Giỏ {cartItems.length}</button>
        </nav>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="status-dot" /> DEMO COMMERCE MVP</p>
          <h1>Mở hộp.<br /><em>Chuyển tay.</em></h1>
          <p className="hero-description">Blindbox nguyên seal hoặc món đồ sưu tầm qua phiên đấu giá. Thanh toán đang ở chế độ mô phỏng.</p>
          <div className="hero-actions"><a className="button button-dark" href="#blindbox">Mua Blindbox <span>↗</span></a><a className="text-link" href="#auctions">Xem đấu giá <span>→</span></a></div>
        </div>
      </section>

      {error && <div className="notice error" role="alert">{error}<button onClick={() => setError("")} aria-label="Đóng">×</button></div>}
      {notice && <div className="notice success" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Đóng">×</button></div>}

      <section className="commerce-grid" id="blindbox">
        <div className="section-heading"><p className="eyebrow">BLINDBOX · B2C</p><p className="section-note">Stock được giữ trong checkout 30 phút</p></div>
        {loading ? <p className="state">Đang tải dữ liệu...</p> : blindboxes.length === 0 ? <p className="state">Chưa có Blindbox nào đang hoạt động.</p> : blindboxes.map((product) => (
          <article className="product-card" key={product.id}>
            <p className="eyebrow">{product.seal_condition} · ngẫu nhiên</p><h2>{product.title}</h2><p>{product.description}</p>
            {product.skus.map((sku) => (
              <div className="sku-row" key={sku.id}><div><strong>{sku.sku_code}</strong>{sku.variant_label && <small>{sku.variant_label}</small>}</div><b>{formatVnd(sku.price_minor)}</b><button onClick={() => addToCart(product, sku)} disabled={(sku.available_quantity ?? 0) < 1}>Thêm · còn {sku.available_quantity ?? 0}</button></div>
            ))}
          </article>
        ))}
      </section>

      <section className="commerce-grid" id="auctions">
        <div className="section-heading"><p className="eyebrow">ĐẤU GIÁ · C2C</p><p className="section-note">Bid tối thiểu được tính theo phiên</p></div>
        {loading ? <p className="state">Đang tải dữ liệu...</p> : auctions.length === 0 ? <p className="state">Chưa có phiên đấu giá.</p> : auctions.map((auction) => (
          <article className="product-card" key={auction.auction_session_id}>
            <p className="eyebrow">{auction.status.toUpperCase()}</p><h2>{auction.title}</h2>
            <p>Giá hiện tại: {formatVnd(auction.current_bid_minor || auction.starting_bid_minor)}</p>
            <p>Bid tối thiểu: {formatVnd(auction.minimum_bid_minor)}</p><p>Kết thúc: {new Date(auction.ends_at).toLocaleString("vi-VN")}</p>
            <button className="button button-dark full-button" onClick={() => openAuction(auction.auction_session_id)}>Xem & đặt bid</button>
          </article>
        ))}
      </section>

      <section className="account-panel" id="account">
        {me ? (
          <div><p className="eyebrow">TÀI KHOẢN</p><h2>{me.display_name}</h2><p>{me.email}</p><p>Vai trò: {roles.length ? roles.join(", ") : "BUYER"}</p><button className="button button-dark" onClick={() => openDashboard("buyer")}>Mở dashboard</button></div>
        ) : (
          <form onSubmit={authenticate}>
            <p className="eyebrow">{authMode === "register" ? "ĐĂNG KÝ DEMO BUYER" : "ĐĂNG NHẬP DEMO"}</p>
            {authMode === "register" && <input name="display_name" placeholder="Tên hiển thị" required minLength={2} />}
            <input name="email" type="email" placeholder="Email" required /><input name="password" type="password" placeholder="Mật khẩu 8 ký tự" required minLength={8} />
            <button className="button button-dark" type="submit">{authMode === "register" ? "Tạo tài khoản" : "Đăng nhập"}</button>
            <button className="link-button" type="button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Chưa có tài khoản? Đăng ký" : "Đã có tài khoản? Đăng nhập"}</button>
          </form>
        )}
      </section>

      {cartOpen && <aside className="drawer" aria-label="Giỏ hàng"><div className="drawer-header"><h2>Giỏ hàng</h2><button onClick={() => setCartOpen(false)}>×</button></div>
        {cartItems.length === 0 ? <p className="state">Giỏ hàng đang trống.</p> : <>{cartItems.map((item) => <div className="cart-row" key={item.skuId}><div><b>{item.title}</b><small>{item.skuCode}</small><strong>{formatVnd(item.priceMinor)}</strong></div><div className="quantity"><button onClick={() => changeQuantity(item.skuId, -1)}>−</button><span>{item.quantity}</span><button onClick={() => changeQuantity(item.skuId, 1)}>+</button></div></div>)}
        <div className="cart-total"><span>Tạm tính</span><strong>{formatVnd(subtotal)}</strong></div><div className="cart-total"><span>Vận chuyển demo</span><strong>{formatVnd(SHIPPING_MINOR)}</strong></div>
        {payment ? <div className="payment-panel"><p className="eyebrow">THANH TOÁN MÔ PHỎNG</p><p>{payment.orderNumber}</p><button className="button button-dark" disabled={checkoutBusy} onClick={() => simulatePayment("success")}>Thanh toán thành công</button><button className="button button-light" disabled={checkoutBusy} onClick={() => simulatePayment("failed")}>Mô phỏng từ chối</button></div>
        : <button className="button button-dark full-button" disabled={checkoutBusy} onClick={checkout}>{checkoutBusy ? "Đang xử lý..." : "Checkout & tạo thanh toán"}</button>}</>}</aside>}

      {auctionDetail && <dialog className="auction-dialog" open onCancel={() => setAuctionDetail(null)}><button className="dialog-close" onClick={() => setAuctionDetail(null)}>×</button><p className="eyebrow">PHIÊN ĐẤU GIÁ</p><h2>{String(auctionDetail.title)}</h2><p>{String(auctionDetail.description)}</p><p>Condition: {String(auctionDetail.condition_code)}</p><p>Giá hiện tại: {formatVnd(Number(auctionDetail.current_bid_minor || auctionDetail.starting_bid_minor))}</p>
        <form onSubmit={placeBid}><label>Giá bid tối thiểu: {formatVnd(Number(auctionDetail.minimum_bid_minor))}</label><input name="amount" type="number" min={Number(auctionDetail.minimum_bid_minor)} required /><button className="button button-dark" disabled={bidBusy || String(auctionDetail.status) !== "live"}>{bidBusy ? "Đang đặt bid..." : "Xác nhận bid"}</button></form>
        <details><summary>Lịch sử bid</summary>{Array.isArray(auctionDetail.bid_history) ? auctionDetail.bid_history.map((bid: unknown, index) => { const row = bid as { sequence_number: number; amount_minor: number }; return <p key={index}>#{row.sequence_number} · {formatVnd(row.amount_minor)}</p>; }) : null}</details>
      </dialog>}

      {dashboardOpen && me && <dialog className="dashboard-dialog" open onCancel={() => setDashboardOpen(false)}><button className="dialog-close" onClick={() => setDashboardOpen(false)}>×</button>
        <p className="eyebrow">HYPE2HAND DASHBOARD</p><h2>{me.display_name}</h2><p>Vai trò: {roles.join(", ") || "BUYER"}</p>
        <div className="dashboard-tabs">
          <button onClick={() => openDashboard("buyer")}>Buyer</button>
          {(roles.includes("SELLER") || roles.includes("C2C_SELLER") || roles.includes("ADMIN")) && <button onClick={() => openDashboard("seller")}>Seller</button>}
          {(roles.includes("MODERATOR") || roles.includes("ADMIN")) && <button onClick={() => openDashboard("moderator")}>Moderator</button>}
          {(roles.includes("SHOP_OPERATOR") || roles.includes("ADMIN")) && <button onClick={() => openDashboard("operator")}>Shop Operator</button>}
        </div>

        {dashboardSection === "buyer" && <section className="dashboard-section"><h3>Đơn Blindbox</h3>{buyerOrders.length === 0 ? <p className="state">Chưa có đơn hàng.</p> : buyerOrders.map((order) => <article className="data-row" key={String(order.id)}><div><b>{String(order.order_number)}</b><small>{String(order.status)} · {String(order.payment_status)}</small></div><strong>{formatVnd(Number(order.total_minor))}</strong></article>)}</section>}

        {dashboardSection === "seller" && <section className="dashboard-section"><h3>Seller workflow</h3>
          <form className="dashboard-form" onSubmit={sellerOnboarding}><input name="seller_name" placeholder="Tên seller" required /><input name="contact_preferences" placeholder="Cách liên hệ" /><button className="button button-dark">Tạo/kiểm tra profile</button></form>
          <form className="dashboard-form" onSubmit={createSellerListing}>
            <select name="category_id" required><option value="">Chọn danh mục</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
            <input name="title" placeholder="Tên listing" minLength={5} required /><input name="condition_code" placeholder="Tình trạng, ví dụ used_good" required /><textarea name="description" placeholder="Mô tả từ 10 ký tự" minLength={10} required /><textarea name="defects_disclosure" placeholder="Công khai khuyết điểm" /><input name="included_items" placeholder="Hạng mục đi kèm" /><button className="button button-dark">Gửi listing duyệt</button>
          </form>
          <h4>Listing của tôi</h4>{sellerListings.length === 0 ? <p className="state">Chưa có listing.</p> : sellerListings.map((listing) => <article className="data-row" key={String(listing.id)}><div><b>{String(listing.title)}</b><small>{String(listing.moderation_status)}</small></div></article>)}
        </section>}

        {dashboardSection === "moderator" && <section className="dashboard-section"><h3>Hàng chờ duyệt</h3>{moderationQueue.length === 0 ? <p className="state">Không có listing chờ duyệt.</p> : moderationQueue.map((listing) => <article className="moderation-row" key={String(listing.id)}><div><b>{String(listing.title)}</b><p>{String(listing.description)}</p><small>Condition: {String(listing.condition_code)} · {String(listing.defects_disclosure || "Không ghi khuyết điểm")}</small></div><div className="review-actions"><button className="button button-dark" onClick={() => reviewListing(String(listing.id), "approved")}>Duyệt</button><button className="button button-light" onClick={() => reviewListing(String(listing.id), "changes_requested")}>Yêu cầu sửa</button></div></article>)}</section>}

        {dashboardSection === "operator" && <section className="dashboard-section"><h3>Kho Blindbox</h3>{shopInventory.length === 0 ? <p className="state">Không có SKU.</p> : shopInventory.map((item) => <article className="data-row" key={String(item.sku_id)}><div><b>{String(item.sku_code)}</b><small>Trên tay {String(item.on_hand_qty)} · giữ {String(item.reserved_qty)} · khả dụng {String(item.available_qty)}</small></div><div className="review-actions"><button onClick={() => adjustInventory(String(item.sku_id), 1)}>+1</button><button onClick={() => adjustInventory(String(item.sku_id), -1)}>−1</button></div></article>)}
          <h4>Đơn cửa hàng</h4>{shopOrders.length === 0 ? <p className="state">Chưa có đơn.</p> : shopOrders.map((order) => <article className="data-row" key={String(order.id)}><div><b>{String(order.order_number)}</b><small>{String(order.status)} · {String(order.payment_status)}</small></div><strong>{formatVnd(Number(order.total_minor))}</strong></article>)}
        </section>}
      </dialog>}

      <footer className="footer"><span>HYPE2HAND © 2026</span><span>COLLECT WITH INTENTION.</span></footer>
    </main>
  );
}