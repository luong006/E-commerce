import type {
  AddCartItemRequest,
  AddCartItemResponse,
  AdjustInventoryRequest,
  AdjustInventoryResponse,
  ApiMetaResponse,
  AuctionDetail,
  AuctionListResponse,
  AuthMeResponse,
  AuthTokenResponse,
  AuthorizationCheckResponse,
  BlindboxListResponse,
  BuyerOrderListResponse,
  CategoryListResponse,
  CheckoutRequest,
  CheckoutResponse,
  CollectorCardCollectionResponse,
  CollectorCatalogResponse,
  CreateCartResponse,
  CreateSellerListingRequest,
  CreateSellerListingResponse,
  CreateShipmentRequest,
  CreateShipmentResponse,
  HealthReadyResponse,
  HealthResponse,
  JournalComment,
  JournalCommentListResponse,
  JournalPost,
  LoginRequest,
  ModerationListingListResponse,
  PlaceBidRequest,
  PlaceBidResponse,
  RegisterRequest,
  ReviewModerationListingRequest,
  ReviewModerationListingResponse,
  SellerListingListResponse,
  SellerOnboardingRequest,
  SellerOnboardingResponse,
  SettleAuctionResponse,
  ShopInventoryListResponse,
  ShopOrderListResponse,
  SimulatePaymentRequest,
  SimulatePaymentResponse,
  RecommerceProduct,
  RecommerceReview,
  ShoppingCategory,
  ShoppingCheckoutResponse,
  ShoppingCartResponse,
  ShoppingProductListResponse,
  ShoppingReviewListResponse,
  AuctionRoom,
  WalletSummary,
  WalletTransactionListResponse,
} from "@/lib/types";

const PROD_API_ORIGIN = "https://e-commerce-7l62.onrender.com";

export const TOKEN_STORAGE_KEY = "h2h_access_token";
export const TOKEN_CHANGE_EVENT = "h2h-token-change";
export const CART_SESSION_STORAGE_KEY = "h2h_cart";
export const CART_ITEMS_STORAGE_KEY = "h2h_cart_items";
export const SHOPPING_CART_STORAGE_KEY = "h2h_shopping_cart";

/**
 * Resolves the API base URL.
 * - In the browser: defaults to `""` (same-origin) so `next.config.ts` rewrites
 *   proxy `/api/:path*` to Render without triggering `Disallowed CORS origin`.
 * - On the server (SSR / Route Handlers): defaults to `API_PROXY_TARGET` or the
 *   production Render origin because `fetch()` requires an absolute URL.
 */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (typeof window !== "undefined") {
    // Browser calls must stay same-origin so next.config.ts can proxy
    // `/api/:path*` to Render. A cross-origin NEXT_PUBLIC_API_BASE_URL makes the
    // browser call Render directly and fails CORS, leaving catalogs empty.
    if (!configured) return "";
    try {
      const url = new URL(configured, window.location.origin);
      return url.origin === window.location.origin
        ? configured.replace(/\/$/, "")
        : "";
    } catch {
      return "";
    }
  }
  return (
    process.env.API_PROXY_TARGET ||
    configured ||
    PROD_API_ORIGIN
  ).replace(/\/$/, "");
}

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function formatVnd(amountMinor: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amountMinor)} VND`;
}

export function getStoredToken(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(TOKEN_STORAGE_KEY) || "";
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  window.dispatchEvent(new Event(TOKEN_CHANGE_EVENT));
}

export function subscribeTokenChange(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", listener);
  window.addEventListener(TOKEN_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(TOKEN_CHANGE_EVENT, listener);
  };
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string;
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
  cache?: RequestCache;
}

function buildQueryString(
  query?: Record<string, string | number | undefined | null>
): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  if (record.detail && typeof record.detail === "object") {
    const nested = record.detail as Record<string, unknown>;
    if (typeof nested.message === "string") return nested.message;
    if (typeof nested.minimum_bid_minor === "number") {
      return `Giá bid tối thiểu tiếp theo là ${formatVnd(nested.minimum_bid_minor)}.`;
    }
  }
  if (typeof record.message === "string") return record.message;
  return fallback;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", token, body, query, signal, cache } = options;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}${buildQueryString(query)}`;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    cache,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    const fallback = `Yêu cầu thất bại (${response.status})`;
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? (payload as { detail: unknown }).detail
        : payload;
    throw new ApiError(extractErrorMessage(payload, fallback), response.status, detail);
  }

  return payload as T;
}

/* -------------------------------------------------------------------------- */
/* Meta & Health                                                              */
/* -------------------------------------------------------------------------- */

export function getHealth(signal?: AbortSignal) {
  return apiRequest<HealthResponse>("/health", { signal, cache: "no-store" });
}

export function getHealthReady(signal?: AbortSignal) {
  return apiRequest<HealthReadyResponse>("/health/ready", {
    signal,
    cache: "no-store",
  });
}

export function getApiMeta(signal?: AbortSignal) {
  return apiRequest<ApiMetaResponse>("/api/v1", { signal });
}

/* -------------------------------------------------------------------------- */
/* Auth                                                                       */
/* -------------------------------------------------------------------------- */

export function registerAccount(payload: RegisterRequest) {
  return apiRequest<AuthTokenResponse>("/api/v1/auth/register", {
    method: "POST",
    body: payload,
  });
}

export function loginAccount(payload: LoginRequest) {
  return apiRequest<AuthTokenResponse>("/api/v1/auth/login", {
    method: "POST",
    body: payload,
  });
}

export function getMe(token: string, signal?: AbortSignal) {
  return apiRequest<AuthMeResponse>("/api/v1/auth/me", {
    token,
    signal,
    cache: "no-store",
  });
}

export function logoutAccount(token: string) {
  return apiRequest<void>("/api/v1/auth/logout", {
    method: "POST",
    token,
  });
}

/* -------------------------------------------------------------------------- */
/* Blindbox                                                                   */
/* -------------------------------------------------------------------------- */

export function listBlindboxes(
  params?: { limit?: number; offset?: number },
  signal?: AbortSignal
) {
  return apiRequest<BlindboxListResponse>("/api/v1/blindboxes", {
    query: { limit: params?.limit, offset: params?.offset },
    signal,
    cache: "no-store",
  });
}

export function createBlindboxCart() {
  return apiRequest<CreateCartResponse>("/api/v1/blindboxes/carts", {
    method: "POST",
  });
}

export function addBlindboxCartItem(
  cartId: string,
  guestToken: string,
  payload: AddCartItemRequest
) {
  return apiRequest<AddCartItemResponse>(
    `/api/v1/blindboxes/carts/${encodeURIComponent(cartId)}/items`,
    {
      method: "POST",
      query: { guest_token: guestToken },
      body: payload,
    }
  );
}

export function updateBlindboxCartItem(cartId: string, guestToken: string, skuId: string, quantity: number) {
  return apiRequest<{ cart_id: string; sku_id: string; quantity: number }>(
    `/api/v1/blindboxes/carts/${encodeURIComponent(cartId)}/items/${encodeURIComponent(skuId)}`,
    { method: "PATCH", query: { guest_token: guestToken, quantity } }
  );
}

export function deleteBlindboxCartItem(cartId: string, guestToken: string, skuId: string) {
  return apiRequest<void>(
    `/api/v1/blindboxes/carts/${encodeURIComponent(cartId)}/items/${encodeURIComponent(skuId)}`,
    { method: "DELETE", query: { guest_token: guestToken } }
  );
}

export function checkoutBlindbox(token: string, payload: CheckoutRequest) {
  return apiRequest<CheckoutResponse>("/api/v1/blindboxes/checkout", {
    method: "POST",
    token,
    body: payload,
  });
}

export function listCollectorCatalog(signal?: AbortSignal) {
  return apiRequest<CollectorCatalogResponse>(
    "/api/v1/blindboxes/cards/catalog",
    { signal, cache: "no-store" }
  );
}

export function listCollectorCards(token: string) {
  return apiRequest<CollectorCardCollectionResponse>(
    "/api/v1/blindboxes/cards/collection",
    { method: "GET", token, cache: "no-store" }
  );
}

export function simulateBlindboxPayment(
  token: string,
  attemptId: string,
  payload: SimulatePaymentRequest
) {
  return apiRequest<SimulatePaymentResponse>(
    `/api/v1/blindboxes/payment-attempts/${encodeURIComponent(attemptId)}/simulate`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
}

export function confirmBlindboxCodOrder(token: string, orderId: string) {
  return apiRequest<{ order_id: string; order_number: string; order_status: string; payment_status: string; payment_method: string }>(
    `/api/v1/blindboxes/orders/${encodeURIComponent(orderId)}/confirm-cod`,
    { method: "POST", token }
  );
}

/* -------------------------------------------------------------------------- */
/* Auctions                                                                   */
/* -------------------------------------------------------------------------- */

export function listAuctions(
  params?: { limit?: number; offset?: number },
  signal?: AbortSignal
) {
  return apiRequest<AuctionListResponse>("/api/v1/auctions", {
    query: { limit: params?.limit, offset: params?.offset },
    signal,
    cache: "no-store",
  });
}

export function getAuctionDetail(auctionSessionId: string, signal?: AbortSignal) {
  return apiRequest<AuctionDetail>(
    `/api/v1/auctions/${encodeURIComponent(auctionSessionId)}`,
    {
      signal,
      cache: "no-store",
    }
  );
}

export function placeAuctionBid(
  token: string,
  auctionSessionId: string,
  payload: PlaceBidRequest
) {
  return apiRequest<PlaceBidResponse>(
    `/api/v1/auctions/${encodeURIComponent(auctionSessionId)}/bids`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
}

export function settleAuction(token: string, auctionSessionId: string) {
  return apiRequest<SettleAuctionResponse>(
    `/api/v1/auctions/${encodeURIComponent(auctionSessionId)}/settle`,
    {
      method: "POST",
      token,
    }
  );
}

/* -------------------------------------------------------------------------- */
/* Categories & Role Workflows                                                */
/* -------------------------------------------------------------------------- */

export function listCategories(signal?: AbortSignal) {
  return apiRequest<CategoryListResponse>("/api/v1/categories", { signal });
}

export function listBuyerOrders(token: string, signal?: AbortSignal) {
  return apiRequest<BuyerOrderListResponse>("/api/v1/buyer/orders", {
    token,
    signal,
    cache: "no-store",
  });
}

export function onboardSeller(token: string, payload: SellerOnboardingRequest) {
  return apiRequest<SellerOnboardingResponse>("/api/v1/seller/onboarding", {
    method: "POST",
    token,
    body: payload,
  });
}

export function createSellerListing(
  token: string,
  payload: CreateSellerListingRequest
) {
  return apiRequest<CreateSellerListingResponse>("/api/v1/seller/listings", {
    method: "POST",
    token,
    body: payload,
  });
}

export function listSellerListings(token: string, signal?: AbortSignal) {
  return apiRequest<SellerListingListResponse>("/api/v1/seller/listings", {
    token,
    signal,
    cache: "no-store",
  });
}

export function listModerationListings(token: string, signal?: AbortSignal) {
  return apiRequest<ModerationListingListResponse>("/api/v1/moderation/listings", {
    token,
    signal,
    cache: "no-store",
  });
}

export function reviewModerationListing(
  token: string,
  listingId: string,
  payload: ReviewModerationListingRequest
) {
  return apiRequest<ReviewModerationListingResponse>(
    `/api/v1/moderation/listings/${encodeURIComponent(listingId)}/review`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
}

export function listShopInventory(token: string, signal?: AbortSignal) {
  return apiRequest<ShopInventoryListResponse>("/api/v1/shop/inventory", {
    token,
    signal,
    cache: "no-store",
  });
}

export function adjustShopInventory(
  token: string,
  skuId: string,
  payload: AdjustInventoryRequest
) {
  return apiRequest<AdjustInventoryResponse>(
    `/api/v1/shop/inventory/${encodeURIComponent(skuId)}/adjust`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
}

export function listShopOrders(token: string, signal?: AbortSignal) {
  return apiRequest<ShopOrderListResponse>("/api/v1/shop/orders", {
    token,
    signal,
    cache: "no-store",
  });
}

export function createShopShipment(
  token: string,
  orderId: string,
  payload: CreateShipmentRequest
) {
  return apiRequest<CreateShipmentResponse>(
    `/api/v1/shop/orders/${encodeURIComponent(orderId)}/shipment`,
    {
      method: "POST",
      token,
      body: payload,
    }
  );
}

/* -------------------------------------------------------------------------- */
/* Authorization Checks                                                       */
/* -------------------------------------------------------------------------- */

export function checkShopAuthorization(token: string, signal?: AbortSignal) {
  return apiRequest<AuthorizationCheckResponse>(
    "/api/v1/shop/authorization-check",
    { token, signal, cache: "no-store" }
  );
}

export function checkModerationAuthorization(
  token: string,
  signal?: AbortSignal
) {
  return apiRequest<AuthorizationCheckResponse>(
    "/api/v1/moderation/authorization-check",
    { token, signal, cache: "no-store" }
  );
}

export function checkAdminAuthorization(token: string, signal?: AbortSignal) {
  return apiRequest<AuthorizationCheckResponse>(
    "/api/v1/admin/authorization-check",
    { token, signal, cache: "no-store" }
  );
}

/* -------------------------------------------------------------------------- */
/* Shopping & Auction Rooms                                                   */
/* -------------------------------------------------------------------------- */

export function listShoppingCategories(signal?: AbortSignal) {
  return apiRequest<{ items: ShoppingCategory[] }>("/api/v1/shopping/categories", { signal, cache: "no-store" });
}

export function listShoppingProducts(params?: { category?: string; min_price?: number; max_price?: number; search?: string; sort?: "newest" | "price_asc" | "price_desc" | "rating"; limit?: number; offset?: number }, signal?: AbortSignal) {
  return apiRequest<ShoppingProductListResponse>("/api/v1/shopping/products", {
    query: params,
    signal,
    cache: "no-store",
  });
}

export function getShoppingProduct(productId: string, signal?: AbortSignal) {
  return apiRequest<RecommerceProduct>(`/api/v1/shopping/products/${encodeURIComponent(productId)}`, { signal, cache: "no-store" });
}

export function listShoppingProductReviews(productId: string, params?: { stars?: number; limit?: number; offset?: number }, signal?: AbortSignal) {
  return apiRequest<ShoppingReviewListResponse>(`/api/v1/shopping/products/${encodeURIComponent(productId)}/reviews`, {
    query: params,
    signal,
    cache: "no-store",
  });
}

export function addShoppingCartItem(payload: { cart_id: string; guest_token: string; product_id: string; quantity: number }) {
  return apiRequest<{ cart_id: string; product_id: string; quantity: number }>("/api/v1/shopping/cart/items", { method: "POST", body: payload });
}

export function getShoppingCart(cartId: string, guestToken: string) {
  return apiRequest<ShoppingCartResponse>("/api/v1/shopping/cart", { query: { cart_id: cartId, guest_token: guestToken }, cache: "no-store" });
}

export function updateShoppingCartItem(cartId: string, guestToken: string, productId: string, quantity: number) {
  return apiRequest<{ product_id: string; quantity: number }>(
    `/api/v1/shopping/cart/items/${encodeURIComponent(productId)}`,
    { method: "PATCH", query: { cart_id: cartId }, body: { guest_token: guestToken, quantity } }
  );
}

export function deleteShoppingCartItem(cartId: string, guestToken: string, productId: string) {
  return apiRequest<void>(
    `/api/v1/shopping/cart/items/${encodeURIComponent(productId)}`,
    { method: "DELETE", query: { cart_id: cartId, guest_token: guestToken } }
  );
}

export function checkoutShopping(token: string, payload: { cart_id: string; guest_token: string; shipping_address: Record<string, unknown>; shipping_minor?: number; payment_method: "cod" | "bank_transfer" | "wallet"; selected_product_ids?: string[] }) {
  return apiRequest<ShoppingCheckoutResponse>("/api/v1/shopping/checkout", { method: "POST", token, body: payload });
}

export function confirmShoppingOrder(token: string, orderId: string) {
  return apiRequest<{ order_id: string; order_number: string; order_status: string; payment_status: string; payment_method: string }>(
    `/api/v1/shopping/orders/${encodeURIComponent(orderId)}/confirm`, { method: "POST", token }
  );
}

export function createShoppingReview(token: string, productId: string, payload: { stars: number; comment: string }) {
  return apiRequest<RecommerceReview>(`/api/v1/shopping/products/${encodeURIComponent(productId)}/reviews`, { method: "POST", token, body: payload });
}

export function listAuctionRooms(signal?: AbortSignal) {
  return apiRequest<{ items: AuctionRoom[]; limit: number; offset: number }>("/api/v1/auctions/rooms", { signal, cache: "no-store" });
}

export function getAuctionRoom(roomId: string, signal?: AbortSignal) {
  return apiRequest<AuctionRoom>(`/api/v1/auctions/rooms/${encodeURIComponent(roomId)}`, { signal, cache: "no-store" });
}

export function joinAuctionRoom(token: string, roomId: string) {
  return apiRequest<{ participant_id: string; status: string; entry_deposit_minor: number; confirmation_required: boolean; session_pass_used?: boolean }>(`/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/join`, { method: "POST", token });
}

export function confirmAuctionRoomEntryDeposit(token: string, roomId: string) {
  return apiRequest<{ participant_id: string; status: string; payment_mode: string }>(`/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/entry-deposit/confirm`, { method: "POST", token });
}

export function tickAuctionRoom(token: string, roomId: string) {
  return apiRequest<{ room_id: string; room_status: string; current_position: number; event: Record<string, unknown> | null }>(`/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/tick`, { method: "POST", token });
}

export function confirmAuctionLotDeposit(token: string, roomId: string, position: number) {
  return apiRequest<{ room_lot_id: string; status: string; next_position: number; payment_mode: string }>(
    `/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/lots/${position}/product-deposit/confirm`, { method: "POST", token }
  );
}

export function getMyAuctionRoomParticipation(token: string, roomId: string) {
  return apiRequest<{ participant_id?: string; status: string; entry_deposit_minor: number; deposit_paid_at?: string | null; deposit_refunded_at?: string | null }>(
    `/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/me`, { token, cache: "no-store" }
  );
}

/* -------------------------------------------------------------------------- */
/* Journal & Wallet                                                           */
/* -------------------------------------------------------------------------- */

export function listJournal(params?: { limit?: number; offset?: number }, signal?: AbortSignal) {
  return apiRequest<{ items: JournalPost[]; limit: number; offset: number }>(
    "/api/v1/journal",
    { query: params, signal, cache: "no-store" },
  );
}

export function listJournalComments(postId: string, signal?: AbortSignal) {
  return apiRequest<JournalCommentListResponse>(
    `/api/v1/journal/${encodeURIComponent(postId)}/comments`,
    { signal, cache: "no-store" },
  );
}

export function createJournalComment(token: string, postId: string, body: string) {
  return apiRequest<JournalComment>(
    `/api/v1/journal/${encodeURIComponent(postId)}/comments`,
    { method: "POST", token, body: { body } },
  );
}

export function toggleJournalLike(token: string, postId: string) {
  return apiRequest<{ liked: boolean; like_count: number }>(
    `/api/v1/journal/${encodeURIComponent(postId)}/like`,
    { method: "POST", token },
  );
}

export function recordJournalView(postId: string) {
  return apiRequest<{ view_count: number }>(
    `/api/v1/journal/${encodeURIComponent(postId)}/view`,
    { method: "POST" },
  );
}

export function getJournalLikes(token: string) {
  return apiRequest<{ post_ids: string[] }>("/api/v1/journal/liked", {
    token,
    cache: "no-store",
  });
}

export function getJournalSubscription(token: string) {
  return apiRequest<{ subscribed: boolean; subscriber_count: number }>(
    "/api/v1/journal/subscription",
    { token, cache: "no-store" },
  );
}

export function subscribeJournal(token: string) {
  return apiRequest<{ subscribed: boolean; subscriber_count: number }>(
    "/api/v1/journal/subscribe",
    { method: "POST", token },
  );
}

export function unsubscribeJournal(token: string) {
  return apiRequest<{ subscribed: boolean; subscriber_count: number }>(
    "/api/v1/journal/subscribe",
    { method: "DELETE", token },
  );
}

export function getWallet(token: string, signal?: AbortSignal) {
  return apiRequest<WalletSummary>("/api/v1/wallet", {
    token,
    signal,
    cache: "no-store",
  });
}

export function topUpWallet(token: string, amountMinor: number) {
  return apiRequest<WalletSummary>("/api/v1/wallet/topup", {
    method: "POST",
    token,
    body: { amount_minor: amountMinor },
  });
}

export function withdrawWallet(token: string, amountMinor: number) {
  return apiRequest<WalletSummary>("/api/v1/wallet/withdraw", {
    method: "POST",
    token,
    body: { amount_minor: amountMinor },
  });
}

export function listWalletTransactions(token: string, signal?: AbortSignal) {
  return apiRequest<WalletTransactionListResponse>("/api/v1/wallet/transactions", {
    token,
    signal,
    cache: "no-store",
  });
}

export function payBlindboxWithWallet(token: string, orderId: string) {
  return apiRequest<{ order_id: string; order_number: string; order_status: string; payment_status: string; payment_method?: string; idempotent?: boolean }>(
    `/api/v1/blindboxes/orders/${encodeURIComponent(orderId)}/pay-wallet`,
    { method: "POST", token },
  );
}

export function payShoppingWithWallet(token: string, orderId: string) {
  return apiRequest<{ order_id: string; order_number: string; order_status: string; payment_status: string; payment_method?: string; idempotent?: boolean }>(
    `/api/v1/shopping/orders/${encodeURIComponent(orderId)}/pay-wallet`,
    { method: "POST", token },
  );
}

export function refundAuctionRoomEntry(token: string, roomId: string) {
  return apiRequest<{ participant_id: string; status: string; refunded_minor: number; idempotent?: boolean }>(
    `/api/v1/auctions/rooms/${encodeURIComponent(roomId)}/entry-deposit/refund`,
    { method: "POST", token },
  );
}
