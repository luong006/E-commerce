"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  addBlindboxCartItem,
  ApiError,
  CART_ITEMS_STORAGE_KEY,
  CART_SESSION_STORAGE_KEY,
  checkoutBlindbox,
  confirmBlindboxCodOrder,
  createBlindboxCart,
  deleteBlindboxCartItem,
  getAuctionDetail,
  getMe,
  getStoredToken,
  listAuctions,
  listBlindboxes,
  listCollectorCards,
  listBuyerOrders,
  listCategories,
  loginAccount,
  logoutAccount,
  registerAccount,
  setStoredToken,
  simulateBlindboxPayment,
  subscribeTokenChange,
  updateBlindboxCartItem,
} from "@/lib/api";
import type {
  AuctionDetail,
  AuctionSummary,
  AuthMeResponse,
  BlindboxProduct,
  BlindboxSku,
  BuyerOrderItem,
  CategoryItem,
  CheckoutResponse,
  LocalCartItem,
  StoredCartSession,
} from "@/lib/types";

export type { LocalCartItem } from "@/lib/types";
export type AuctionListItem = AuctionSummary;

export type PolicyKey = "privacy" | "returns" | "disputes" | "inspection";

export interface NoticeState {
  type: "success" | "error" | "info";
  message: string;
}

const WISHLIST_STORAGE_KEY = "h2h_wishlist";
const DEFAULT_SHIPPING_MINOR = 30000;

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  if (
    value === null ||
    value === undefined ||
    (Array.isArray(value) && value.length === 0)
  ) {
    window.localStorage.removeItem(key);
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}

function getServerTokenSnapshot(): string {
  return "";
}

export interface StoreContextValue {
  /* Catalog & Auctions */
  blindboxes: BlindboxProduct[];
  auctions: AuctionSummary[];
  categories: CategoryItem[];
  loadingCatalog: boolean;
  loadingAuctions: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  refreshAuctions: () => Promise<void>;

  /* Auth & User */
  token: string;
  user: AuthMeResponse | null;
  authLoading: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<boolean>;
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<boolean>;
  logout: () => Promise<void>;

  /* Dashboard */
  dashboardOpen: boolean;
  setDashboardOpen: (open: boolean) => void;

  /* Cart & Checkout */
  cartSession: StoredCartSession | null;
  cartItems: LocalCartItem[];
  cartCount: number;
  cartSubtotalMinor: number;
  shippingMinor: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: BlindboxProduct, sku: BlindboxSku) => Promise<void>;
  buyNow: (
    product: BlindboxProduct,
    sku: BlindboxSku,
    quantity?: number
  ) => Promise<void>;
  updateCartQty: (skuId: string, delta: number) => void;
  removeFromCart: (skuId: string) => void;
  clearCart: () => void;

  checkoutLoading: boolean;
  checkoutResult: CheckoutResponse | null;
  checkoutPaymentMethod: "cod" | "bank_transfer";
  submitCheckout: (
    shippingAddress: Record<string, unknown>,
    paymentMethod?: "cod" | "bank_transfer"
  ) => Promise<CheckoutResponse | null>;
  clearCheckoutResult: () => void;
  confirmPayment: () => Promise<boolean>;
  collectorCards: import("@/lib/types").CollectorCardItem[];
  refreshCollectorCards: () => Promise<void>;

  /* Orders & Blindbox Reveal */
  buyerOrders: BuyerOrderItem[];
  refreshBuyerOrders: () => Promise<void>;
  revealOrder: BuyerOrderItem | null;
  setRevealOrder: (order: BuyerOrderItem | null) => void;
  openRevealForOrderIdOrLatest: (orderId?: string) => void;

  /* Wishlist */
  wishlistIds: string[];
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (id: string, label?: string) => void;

  /* Search */
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  /* Auction Detail */
  selectedAuctionId: string | null;
  setSelectedAuctionId: (id: string | null) => void;
  auctionDetail: AuctionDetail | null;
  loadingAuctionDetail: boolean;
  openAuctionDetail: (auctionSessionId: string) => Promise<void>;
  closeAuctionDetail: () => void;

  /* Policies */
  activePolicyKey: PolicyKey | null;
  setActivePolicyKey: (key: PolicyKey | null) => void;
  openPolicy: (key: PolicyKey) => void;

  /* Toast / Notice */
  notice: NoticeState | null;
  notify: (type: NoticeState["type"], message: string) => void;
  clearNotice: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const token = useSyncExternalStore(
    subscribeTokenChange,
    getStoredToken,
    getServerTokenSnapshot
  );

  const [blindboxes, setBlindboxes] = useState<BlindboxProduct[]>([]);
  const [auctions, setAuctions] = useState<AuctionSummary[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingAuctions, setLoadingAuctions] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [user, setUser] = useState<AuthMeResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);

  const [cartSession, setCartSession] = useState<StoredCartSession | null>(null);
  const [cartItems, setCartItems] = useState<LocalCartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutResult, setCheckoutResult] =
    useState<CheckoutResponse | null>(null);
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<
    "cod" | "bank_transfer"
  >("cod");
  const [buyerOrders, setBuyerOrders] = useState<BuyerOrderItem[]>([]);
  const [revealOrder, setRevealOrder] = useState<BuyerOrderItem | null>(null);

  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [collectorCards, setCollectorCards] = useState<import("@/lib/types").CollectorCardItem[]>([]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const savedSession = readJsonStorage<StoredCartSession | null>(
        CART_SESSION_STORAGE_KEY,
        null
      );
      const savedItems = readJsonStorage<LocalCartItem[]>(
        CART_ITEMS_STORAGE_KEY,
        []
      );
      const savedWishlist = readJsonStorage<string[]>(
        WISHLIST_STORAGE_KEY,
        []
      );
      if (savedSession) setCartSession(savedSession);
      if (savedItems.length > 0) setCartItems(savedItems);
      if (savedWishlist.length > 0) setWishlistIds(savedWishlist);
    });
    return () => {
      active = false;
    };
  }, []);

  const [selectedAuctionId, setSelectedAuctionId] = useState<string | null>(
    null
  );
  const [auctionDetail, setAuctionDetail] = useState<AuctionDetail | null>(
    null
  );
  const [loadingAuctionDetail, setLoadingAuctionDetail] = useState(false);

  const [activePolicyKey, setActivePolicyKey] = useState<PolicyKey | null>(
    null
  );
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const notify = useCallback((type: NoticeState["type"], message: string) => {
    setNotice({ type, message });
  }, []);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      setNotice((current) => (current === notice ? null : current));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const pageLimit = 100;
      const [firstPage, categoryRes] = await Promise.all([
        listBlindboxes({ limit: pageLimit, offset: 0 }),
        listCategories().catch(() => ({ items: [] })),
      ]);
      const allItems: BlindboxProduct[] = [...(firstPage.items || [])];
      if (allItems.length === pageLimit) {
        let offset = pageLimit;
        for (let page = 1; page < 20; page += 1) {
          const nextPage = await listBlindboxes({ limit: pageLimit, offset });
          const nextItems = nextPage.items || [];
          allItems.push(...nextItems);
          if (nextItems.length < pageLimit) break;
          offset += pageLimit;
        }
      }
      setBlindboxes(allItems);
      if (categoryRes.items.length > 0) {
        setCategories(categoryRes.items);
      }
      setCatalogError(null);
    } catch (reason) {
      setCatalogError(
        reason instanceof Error
          ? reason.message
          : "Không tải được dữ liệu sản phẩm"
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshAuctions = useCallback(async () => {
    setLoadingAuctions(true);
    try {
      const allItems: AuctionSummary[] = [];
      for (let offset = 0; offset < 200; offset += 100) {
        const auctionRes = await listAuctions({ limit: 100, offset });
        const page = auctionRes.items || [];
        allItems.push(...page);
        if (page.length < 100) break;
      }
      setAuctions(allItems);
    } catch (reason) {
      setCatalogError((prev) =>
        prev ||
        (reason instanceof Error
          ? reason.message
          : "Không tải được phiên đấu giá")
      );
    } finally {
      setLoadingAuctions(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    void refreshAuctions();
  }, [refreshCatalog, refreshAuctions]);

  const refreshBuyerOrders = useCallback(async () => {
    if (!token) {
      setBuyerOrders([]);
      return;
    }
    try {
      const res = await listBuyerOrders(token);
      setBuyerOrders(res.items || []);
    } catch {
      // Keep existing orders if transient network error occurs
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setBuyerOrders([]);
      setCollectorCards([]);
      return;
    }
    const controller = new AbortController();
    getMe(token, controller.signal)
      .then((me) => {
        setUser(me);
        return Promise.all([
          listBuyerOrders(token, controller.signal).then((res) => setBuyerOrders(res.items || [])).catch(() => null),
          listCollectorCards(token).then((res) => setCollectorCards(res.items || [])).catch(() => null),
        ]);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) {
          setStoredToken("");
        }
        setUser(null);
      });
    return () => controller.abort();
  }, [token]);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthLoading(true);
      try {
        const res = await loginAccount({ email, password });
        setUser({
          user_id: res.user_id,
          display_name: res.display_name,
          email: email.trim(),
          roles: res.roles,
        });
        setStoredToken(res.access_token);
        setAuthModalOpen(false);
        notify("success", `Chào mừng ${res.display_name} quay trở lại.`);
        return true;
      } catch (reason) {
        notify(
          "error",
          reason instanceof Error ? reason.message : "Đăng nhập thất bại"
        );
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [notify]
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<boolean> => {
      setAuthLoading(true);
      try {
        const res = await registerAccount({
          email,
          password,
          display_name: displayName,
        });
        setUser({
          user_id: res.user_id,
          display_name: res.display_name,
          email: email.trim(),
          roles: res.roles,
        });
        setStoredToken(res.access_token);
        setAuthModalOpen(false);
        notify("success", `Tài khoản ${res.display_name} đã được tạo.`);
        return true;
      } catch (reason) {
        notify(
          "error",
          reason instanceof Error ? reason.message : "Đăng ký thất bại"
        );
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [notify]
  );

  const logout = useCallback(async () => {
    if (token) {
      await logoutAccount(token).catch(() => null);
    }
    setStoredToken("");
    setUser(null);
    setBuyerOrders([]);
    setCollectorCards([]);
    setCheckoutResult(null);
    setCheckoutPaymentMethod("cod");
    setDashboardOpen(false);
    notify("info", "Đã đăng xuất khỏi tài khoản.");
  }, [notify, token]);

  const requireBlindboxAuth = useCallback((): boolean => {
    if (!user || !token) {
      setCartDrawerOpen(false);
      setAuthModalOpen(true);
      notify(
        "info",
        "Vui lòng đăng nhập hoặc đăng ký để đặt hàng Blindbox"
      );
      return false;
    }
    return true;
  }, [notify, token, user]);

  const syncSkuToCart = useCallback(
    async (
      product: BlindboxProduct,
      sku: BlindboxSku,
      quantity: number
    ): Promise<boolean> => {
      const normalizedQty = Math.max(1, Math.floor(quantity));

      try {
        let activeSession = cartSession;
        if (!activeSession) {
          const created = await createBlindboxCart();
          activeSession = {
            cartId: created.cart_id,
            guestToken: created.guest_token,
          };
          setCartSession(activeSession);
          writeJsonStorage(CART_SESSION_STORAGE_KEY, activeSession);
        }

        try {
          await addBlindboxCartItem(
            activeSession.cartId,
            activeSession.guestToken,
            { sku_id: sku.id, quantity: normalizedQty }
          );
        } catch (err) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 401)) {
            const recreated = await createBlindboxCart();
            activeSession = {
              cartId: recreated.cart_id,
              guestToken: recreated.guest_token,
            };
            setCartSession(activeSession);
            writeJsonStorage(CART_SESSION_STORAGE_KEY, activeSession);
            await addBlindboxCartItem(
              activeSession.cartId,
              activeSession.guestToken,
              { sku_id: sku.id, quantity: normalizedQty }
            );
          } else {
            throw err;
          }
        }

        setCartItems((prev) => {
          const existing = prev.find((item) => item.skuId === sku.id);
          const next = existing
            ? prev.map((item) =>
                item.skuId === sku.id
                  ? { ...item, quantity: item.quantity + normalizedQty }
                  : item
              )
            : [
                ...prev,
                {
                  skuId: sku.id,
                  title: product.title,
                  slug: product.slug,
                  categorySlug: product.category_slug,
                  categoryName: product.category_name,
                  skuCode: sku.sku_code,
                  variantLabel: sku.variant_label,
                  priceMinor: sku.price_minor,
                  quantity: normalizedQty,
                },
              ];
          writeJsonStorage(CART_ITEMS_STORAGE_KEY, next);
          return next;
        });

        return true;
      } catch (reason) {
        notify(
          "error",
          reason instanceof Error ? reason.message : "Thêm vào giỏ hàng thất bại"
        );
        return false;
      }
    },
    [cartSession, notify]
  );

  const addToCart = useCallback(
    async (product: BlindboxProduct, sku: BlindboxSku) => {
      const added = await syncSkuToCart(product, sku, 1);
      if (!added) return;
      setCartDrawerOpen(true);
      notify("success", `Đã thêm ${product.title} vào giỏ hàng.`);
    },
    [notify, syncSkuToCart]
  );

  const buyNow = useCallback(
    async (product: BlindboxProduct, sku: BlindboxSku, quantity = 1) => {
      const added = await syncSkuToCart(product, sku, quantity);
      if (!added) return;
      setCheckoutResult(null);
      setCartDrawerOpen(true);
      notify("success", `Đã chọn ${product.title} — sẵn sàng thanh toán.`);
    },
    [notify, syncSkuToCart]
  );

  const updateCartQty = useCallback((skuId: string, delta: number) => {
    const activeSession = cartSession;
    setCartItems((prev) => {
      const next = prev
        .map((item) => item.skuId === skuId ? { ...item, quantity: item.quantity + delta } : item)
        .filter((item) => item.quantity > 0);
      writeJsonStorage(CART_ITEMS_STORAGE_KEY, next);
      const changed = next.find((item) => item.skuId === skuId);
      if (activeSession) {
        void updateBlindboxCartItem(activeSession.cartId, activeSession.guestToken, skuId, changed?.quantity ?? 0).catch((reason) => {
          notify("error", reason instanceof Error ? reason.message : "Không thể cập nhật giỏ hàng");
        });
      }
      return next;
    });
  }, [cartSession, notify]);

  const removeFromCart = useCallback((skuId: string) => {
    const activeSession = cartSession;
    setCartItems((prev) => {
      const next = prev.filter((item) => item.skuId !== skuId);
      writeJsonStorage(CART_ITEMS_STORAGE_KEY, next);
      if (activeSession) {
        void deleteBlindboxCartItem(activeSession.cartId, activeSession.guestToken, skuId).catch((reason) => {
          notify("error", reason instanceof Error ? reason.message : "Không thể xóa sản phẩm");
        });
      }
      return next;
    });
  }, [cartSession, notify]);

  const clearCart = useCallback(() => {
    setCartItems([]);
    setCartSession(null);
    writeJsonStorage(CART_ITEMS_STORAGE_KEY, []);
    writeJsonStorage(CART_SESSION_STORAGE_KEY, null);
  }, []);

  const submitCheckout = useCallback(
    async (
      shippingAddress: Record<string, unknown>,
      paymentMethod?: "cod" | "bank_transfer"
    ): Promise<CheckoutResponse | null> => {
      if (!requireBlindboxAuth() || !token) {
        return null;
      }
      if (cartItems.length === 0) {
        notify("error", "Giỏ hàng đang trống.");
        return null;
      }

      const resolvedMethod = paymentMethod ?? "cod";
      setCheckoutPaymentMethod(resolvedMethod);
      setCheckoutLoading(true);
      try {
        const freshCart = await createBlindboxCart();
        const checkoutSession: StoredCartSession = {
          cartId: freshCart.cart_id,
          guestToken: freshCart.guest_token,
        };
        for (const item of cartItems) {
          await addBlindboxCartItem(
            checkoutSession.cartId,
            checkoutSession.guestToken,
            { sku_id: item.skuId, quantity: item.quantity }
          );
        }
        setCartSession(checkoutSession);
        writeJsonStorage(CART_SESSION_STORAGE_KEY, checkoutSession);

        const checkout = await checkoutBlindbox(token, {
          cart_id: checkoutSession.cartId,
          guest_token: checkoutSession.guestToken,
          shipping_address: shippingAddress,
          payment_method: resolvedMethod,
        });

        const enrichedCheckout: CheckoutResponse = {
          ...checkout,
          paymentMethod: resolvedMethod,
        };
        setCheckoutResult(enrichedCheckout);
        notify("success", `Đã tạo đơn ${checkout.order_number}.`);
        return enrichedCheckout;
      } catch (reason) {
        notify(
          "error",
          reason instanceof Error ? reason.message : "Không thể tạo đơn thanh toán"
        );
        return null;
      } finally {
        setCheckoutLoading(false);
      }
    },
    [cartItems, notify, requireBlindboxAuth, token]
  );

  const clearCheckoutResult = useCallback(() => {
    setCheckoutResult(null);
  }, []);

  const refreshCollectorCards = useCallback(async () => {
    if (!token) return;
    try {
      const response = await listCollectorCards(token);
      setCollectorCards(response.items || []);
    } catch {
      setCollectorCards([]);
    }
  }, [token]);

  const confirmPayment = useCallback(async (): Promise<boolean> => {
    if (!token || !checkoutResult) return false;
    try {
      if ((checkoutResult.paymentMethod ?? checkoutPaymentMethod) === "cod") {
        const confirmed = await confirmBlindboxCodOrder(token, checkoutResult.order_id);
        setCheckoutResult((current) => current ? {
          ...current,
          status: confirmed.order_status,
          payment_status: confirmed.payment_status,
        } : current);
        await refreshBuyerOrders();
        notify("success", "Đơn COD đã xác nhận; tiền sẽ thu khi giao hàng.");
        return true;
      }
      await simulateBlindboxPayment(token, checkoutResult.payment_attempt_id, { result: "success" });
      setCheckoutResult((current) => current ? {
        ...current,
        status: "paid",
        payment_status: "paid",
      } : current);
      await Promise.all([refreshBuyerOrders(), refreshCollectorCards()]);
      notify("success", "Thanh toán thành công — đã nhận thẻ sưu tầm.");
      return true;
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể xác nhận thanh toán");
      return false;
    }
  }, [checkoutPaymentMethod, checkoutResult, notify, refreshBuyerOrders, refreshCollectorCards, token]);

  const openRevealForOrderIdOrLatest = useCallback(
    (orderId?: string) => {
      const match =
        (orderId && buyerOrders.find((o) => o.id === orderId)) ||
        (checkoutResult &&
          buyerOrders.find((o) => o.id === checkoutResult.order_id)) ||
        buyerOrders.find((o) => o.payment_status === "paid") ||
        buyerOrders[0] ||
        (checkoutResult
          ? {
              id: checkoutResult.order_id,
              order_number: checkoutResult.order_number,
              status: checkoutResult.status,
              payment_status: checkoutResult.payment_status,
              total_minor: checkoutResult.total_minor,
              currency_code: checkoutResult.currency_code,
            }
          : null);

      if (match) {
        setRevealOrder(match);
      }
      setCartDrawerOpen(false);
      if (typeof document !== "undefined") {
        document
          .getElementById("blindbox")
          ?.scrollIntoView({ behavior: "smooth" });
      }
    },
    [buyerOrders, checkoutResult]
  );

  const isWishlisted = useCallback(
    (id: string) => wishlistIds.includes(id),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (id: string, label?: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
        writeJsonStorage(WISHLIST_STORAGE_KEY, next);
        notify(
          "info",
          exists
            ? `Đã bỏ yêu thích${label ? ` ${label}` : ""}.`
            : `Đã lưu${label ? ` ${label}` : ""} vào danh sách yêu thích.`
        );
        return next;
      });
    },
    [notify]
  );

  const openAuctionDetail = useCallback(
    async (auctionSessionId: string) => {
      setSelectedAuctionId(auctionSessionId);
      setLoadingAuctionDetail(true);
      try {
        const detail = await getAuctionDetail(auctionSessionId);
        setAuctionDetail(detail);
      } catch (reason) {
        notify(
          "error",
          reason instanceof Error
            ? reason.message
            : "Không tải được chi tiết phiên đấu giá"
        );
      } finally {
        setLoadingAuctionDetail(false);
      }
    },
    [notify]
  );

  const closeAuctionDetail = useCallback(() => {
    setSelectedAuctionId(null);
    setAuctionDetail(null);
  }, []);

  const openPolicy = useCallback(
    (key: PolicyKey) => {
      setActivePolicyKey(key);
      router.push(`/policies?tab=${key}`);
    },
    [router]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotalMinor = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + item.priceMinor * item.quantity,
        0
      ),
    [cartItems]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      blindboxes,
      auctions,
      categories,
      loadingCatalog,
      loadingAuctions,
      catalogError,
      refreshCatalog,
      refreshAuctions,
      token,
      user,
      authLoading,
      authModalOpen,
      setAuthModalOpen,
      login,
      register,
      logout,
      dashboardOpen,
      setDashboardOpen,
      cartSession,
      cartItems,
      cartCount,
      cartSubtotalMinor,
      shippingMinor: cartSubtotalMinor > 500000 ? 0 : DEFAULT_SHIPPING_MINOR,
      cartDrawerOpen,
      setCartDrawerOpen,
      addToCart,
      buyNow,
      updateCartQty,
      removeFromCart,
      clearCart,
      checkoutLoading,
      checkoutResult,
      checkoutPaymentMethod,
      submitCheckout,
      clearCheckoutResult,
      confirmPayment,
      collectorCards,
      refreshCollectorCards,
      buyerOrders,
      refreshBuyerOrders,
      revealOrder,
      setRevealOrder,
      openRevealForOrderIdOrLatest,
      wishlistIds,
      isWishlisted,
      toggleWishlist,
      searchQuery,
      setSearchQuery,
      selectedAuctionId,
      setSelectedAuctionId,
      auctionDetail,
      loadingAuctionDetail,
      openAuctionDetail,
      closeAuctionDetail,
      activePolicyKey,
      setActivePolicyKey,
      openPolicy,
      notice,
      notify,
      clearNotice,
    }),
    [
      blindboxes,
      auctions,
      categories,
      loadingCatalog,
      loadingAuctions,
      catalogError,
      refreshCatalog,
      refreshAuctions,
      token,
      user,
      authLoading,
      authModalOpen,
      login,
      register,
      logout,
      dashboardOpen,
      cartSession,
      cartItems,
      cartCount,
      cartSubtotalMinor,
      cartDrawerOpen,
      addToCart,
      buyNow,
      updateCartQty,
      removeFromCart,
      clearCart,
      checkoutLoading,
      checkoutResult,
      checkoutPaymentMethod,
      submitCheckout,
      clearCheckoutResult,
      confirmPayment,
      collectorCards,
      refreshCollectorCards,
      buyerOrders,
      refreshBuyerOrders,
      revealOrder,
      openRevealForOrderIdOrLatest,
      wishlistIds,
      isWishlisted,
      toggleWishlist,
      searchQuery,
      selectedAuctionId,
      auctionDetail,
      loadingAuctionDetail,
      openAuctionDetail,
      closeAuctionDetail,
      activePolicyKey,
      openPolicy,
      notice,
      notify,
      clearNotice,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
