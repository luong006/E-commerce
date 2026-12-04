"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatedModal, LuxuryButtonMotion } from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import {
  adjustShopInventory,
  createSellerListing,
  createShopShipment,
  formatVnd,
  listCollectorCatalog,
  listModerationListings,
  listSellerListings,
  listShopInventory,
  listShopOrders,
  onboardSeller,
  reviewModerationListing,
} from "@/lib/api";
import type {
  CreateShipmentResponse,
  ModerationDecision,
  ModerationListingItem,
  SellerListingItem,
  ShopInventoryItem,
  ShopOrderItem,
  CollectorCatalogItem,
} from "@/lib/types";

type AuthMode = "login" | "register";
type DashboardTab = "buyer" | "seller" | "moderator" | "operator";

const CONDITION_OPTIONS = [
  { value: "new_sealed", label: "New Sealed — Nguyên seal nhà sản xuất" },
  { value: "mint_opened", label: "Mint Opened — Đã khui kiểm, đủ phụ kiện" },
  { value: "used_like_new", label: "Like New (98%) — Trưng bày giữ gìn" },
  { value: "used_good", label: "Used Good (90%) — Có dấu hiệu sử dụng nhẹ" },
  { value: "used_fair", label: "Used Fair — Cần công khai rõ khuyết điểm" },
];

const CARRIER_OPTIONS = [
  { value: "GHN", label: "GHN — Giao Hàng Nhanh" },
  { value: "GHTK", label: "GHTK — Giao Hàng Tiết Kiệm" },
  { value: "VIETTEL_POST", label: "Viettel Post" },
  { value: "JT_EXPRESS", label: "J&T Express" },
  { value: "SPX", label: "SPX Express" },
];

function getStatusBadgeClass(status: string): string {
  const normalized = status.toLowerCase();
  if (
    normalized === "paid" ||
    normalized === "approved" ||
    normalized === "active" ||
    normalized === "ready_to_ship" ||
    normalized === "completed"
  ) {
    return "h2h-badge h2h-badge-live";
  }
  if (
    normalized === "rejected" ||
    normalized === "failed" ||
    normalized === "cancelled" ||
    normalized === "canceled"
  ) {
    return "h2h-badge h2h-badge-sold";
  }
  if (
    normalized === "pending_review" ||
    normalized === "changes_requested" ||
    normalized === "processing"
  ) {
    return "h2h-badge h2h-badge-limited";
  }
  return "h2h-badge h2h-badge-new";
}

function formatStatusLabel(status: string): string {
  const map: Record<string, string> = {
    paid: "Đã thanh toán",
    pending_payment: "Chờ thanh toán",
    processing: "Đang xử lý",
    pending_review: "Chờ kiểm duyệt",
    approved: "Đã duyệt",
    changes_requested: "Cần bổ sung",
    rejected: "Từ chối",
    active: "Đang hoạt động",
    draft: "Bản nháp",
    ready_to_ship: "Sẵn sàng giao",
  };
  return map[status] || status;
}

function getCardRarityMeta(rarity: string): {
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

function AuthFormPanel({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const { authLoading, login, register } = useStore();

  const [mode, setMode] = useState<AuthMode>("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function handleSwitchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setLocalError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError("Vui lòng nhập địa chỉ email.");
      return;
    }
    if (password.length < 8) {
      setLocalError("Mật khẩu cần tối thiểu 8 ký tự.");
      return;
    }

    if (mode === "register") {
      const trimmedName = displayName.trim();
      if (trimmedName.length < 2) {
        setLocalError("Tên hiển thị cần tối thiểu 2 ký tự.");
        return;
      }
      const ok = await register(trimmedEmail, password, trimmedName);
      if (ok) {
        setPassword("");
        onSuccess?.();
      }
      return;
    }

    const ok = await login(trimmedEmail, password);
    if (ok) {
      setPassword("");
      onSuccess?.();
    }
  }

  return (
    <div>
      <div className="h2h-pill-row" role="tablist" aria-label="Chế độ tài khoản">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          className={`h2h-pill ${mode === "login" ? "h2h-pill-active" : ""}`}
          onClick={() => handleSwitchMode("login")}
        >
          Đăng nhập
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={`h2h-pill ${mode === "register" ? "h2h-pill-active" : ""}`}
          onClick={() => handleSwitchMode("register")}
        >
          Đăng ký
        </button>
      </div>

      <form
        className="h2h-form-stack"
        style={{ marginTop: "var(--space-16)" }}
        onSubmit={(event) => void handleSubmit(event)}
      >
        {mode === "register" && (
          <label className="h2h-field">
            <span className="h2h-field-label">Tên hiển thị</span>
            <input
              className="h2h-input"
              name="display_name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ví dụ: Minh Collector"
              required
              minLength={2}
              autoComplete="name"
            />
          </label>
        )}

        <label className="h2h-field">
          <span className="h2h-field-label">Email</span>
          <input
            className="h2h-input"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="collector@hype2hand.vn"
            required
            autoComplete="email"
          />
        </label>

        <label className="h2h-field">
          <span className="h2h-field-label">Mật khẩu</span>
          <input
            className="h2h-input"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Tối thiểu 8 ký tự"
            required
            minLength={8}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
          />
        </label>

        {localError && (
          <div
            role="alert"
            style={{
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
              background: "rgba(158, 62, 44, 0.1)",
              border: "1px solid rgba(158, 62, 44, 0.35)",
              color: "var(--status-danger)",
              fontSize: 13,
            }}
          >
            {localError}
          </div>
        )}

        <LuxuryButtonMotion disabled={authLoading}>
          <button
            type="submit"
            className="h2h-btn h2h-btn-obsidian h2h-btn-full"
            disabled={authLoading}
          >
            {authLoading
              ? "Đang xác thực..."
              : mode === "login"
                ? "Đăng nhập ngay"
                : "Tạo tài khoản thành viên"}
          </button>
        </LuxuryButtonMotion>

        <button
          type="button"
          className="h2h-btn h2h-btn-ghost h2h-btn-full"
          onClick={() =>
            handleSwitchMode(mode === "login" ? "register" : "login")
          }
        >
          {mode === "login"
            ? "Chưa có tài khoản? Chuyển sang Đăng ký"
            : "Đã có tài khoản? Quay lại Đăng nhập"}
        </button>
      </form>
    </div>
  );
}

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useStore();

  function handleClose() {
    setAuthModalOpen(false);
  }

  return (
    <AnimatedModal
      open={authModalOpen}
      onClose={handleClose}
      zIndex={60}
      className="h2h-modal-card h2h-modal-card-wide h2h-modal-card-top"
      ariaLabel="Tài khoản Hype2Hand"
    >
      <div className="h2h-modal-header">
        <div>
          <span className="h2h-eyebrow">HYPE2HAND CONCIERGE ACCESS</span>
          <h2 className="h2h-modal-title">
            Đăng nhập &amp; Thành viên Hype2Hand
          </h2>
          <p className="h2h-modal-subtitle">
            Theo dõi đơn Blindbox, tham gia đấu giá C2C và mở dashboard theo
            quyền của tài khoản.
          </p>
        </div>
        <button
          type="button"
          className="h2h-close-btn"
          onClick={handleClose}
          aria-label="Đóng hộp thoại tài khoản"
        >
          ×
        </button>
      </div>

      <div
        className="h2h-grid-2"
        style={{ marginTop: "var(--space-24)", alignItems: "start" }}
      >
        <div
          style={{
            padding: "var(--space-24)",
            borderRadius: "var(--radius-md)",
            background:
              "linear-gradient(155deg, var(--color-obsidian) 0%, var(--color-deep-brown) 100%)",
            color: "var(--color-ivory)",
            border: "1px solid rgba(182, 152, 115, 0.35)",
          }}
        >
          <span
            className="h2h-eyebrow"
            style={{ color: "var(--color-champagne)" }}
          >
            LUXURY COLLECTIBLES PROTOCOL
          </span>
          <h3
            style={{
              margin: "10px 0 8px",
              fontFamily: "var(--font-serif)",
              fontSize: 22,
              lineHeight: 1.25,
            }}
          >
            Một tài khoản — Toàn quyền hệ sinh thái Hype2Hand
          </h3>
          <p
            style={{
              margin: 0,
              fontSize: 13,
              lineHeight: 1.65,
              color: "var(--color-sand)",
            }}
          >
            Theo dõi đơn Blindbox đồ cũ &amp; tái chế B2C (VietQR / COD), bộ sưu
            tập thẻ Lucky 64 và các phiên đấu giá đồ cũ C2C có ký quỹ minh bạch.
          </p>

          <div
            style={{
              marginTop: "var(--space-24)",
              display: "grid",
              gap: 10,
              fontSize: 13,
              color: "var(--color-warm-cream)",
            }}
          >
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "rgba(250, 247, 242, 0.06)",
                border: "1px solid rgba(182, 152, 115, 0.25)",
              }}
            >
              <strong style={{ color: "var(--color-champagne)" }}>Buyer</strong>
              <div>Theo dõi đơn hàng &amp; mở hộp Blindbox tương tác</div>
            </div>
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "rgba(250, 247, 242, 0.06)",
                border: "1px solid rgba(182, 152, 115, 0.25)",
              }}
            >
              <strong style={{ color: "var(--color-champagne)" }}>
                C2C Seller
              </strong>
              <div>Đăng ký hồ sơ bán hàng &amp; gửi vật phẩm kiểm định</div>
            </div>
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                background: "rgba(250, 247, 242, 0.06)",
                border: "1px solid rgba(182, 152, 115, 0.25)",
              }}
            >
              <strong style={{ color: "var(--color-champagne)" }}>
                Moderator &amp; Operator
              </strong>
              <div>Kiểm duyệt listing, điều phối tồn kho &amp; tạo vận đơn</div>
            </div>
          </div>
        </div>

        <AuthFormPanel onSuccess={handleClose} />
      </div>
    </AnimatedModal>
  );
}

function RbacLockNotice({
  requiredRolesLabel,
  currentRoles,
}: {
  requiredRolesLabel: string;
  currentRoles: string[];
}) {
  return (
    <div
      role="status"
      style={{
        padding: "var(--space-24)",
        borderRadius: "var(--radius-md)",
        background: "var(--color-warm-cream)",
        border: "1px solid rgba(158, 62, 44, 0.35)",
        display: "grid",
        gap: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 10,
        }}
      >
        <span className="h2h-badge h2h-badge-sold">🔒 Khóa quyền RBAC</span>
        <span style={{ fontSize: 12, color: "var(--color-taupe)" }}>
          Quyền hiện tại: <strong>{currentRoles.join(", ") || "BUYER"}</strong>
        </span>
      </div>
      <p
        style={{
          margin: 0,
          fontSize: 14,
          lineHeight: 1.65,
          color: "var(--color-deep-brown)",
        }}
      >
        Tài khoản hiện tại không có role quản trị này, được Backend bảo vệ 403.
        Cần quyền <strong>{requiredRolesLabel}</strong> để truy cập và thực hiện
        thao tác trong phân hệ này.
      </p>
    </div>
  );
}

interface DashboardWorkspaceProps {
  active: boolean;
  variant: "page" | "modal";
  onRequestClose?: () => void;
}

function DashboardWorkspace({
  active,
  variant,
  onRequestClose,
}: DashboardWorkspaceProps) {
  const {
    user,
    token,
    categories,
    logout,
    buyerOrders,
    refreshBuyerOrders,
    collectorCards,
    refreshCollectorCards,
    openRevealForOrderIdOrLatest,
    notify,
  } = useStore();

  const [activeTab, setActiveTab] = useState<DashboardTab>("buyer");
  const [loadingData, setLoadingData] = useState(false);
  const [collectorCatalog, setCollectorCatalog] = useState<CollectorCatalogItem[]>([]);

  // Seller states
  const [sellerName, setSellerName] = useState("");
  const [contactPrefs, setContactPrefs] = useState("");
  const [onboardingInfo, setOnboardingInfo] = useState<{
    sellerProfileId?: string;
    onboardingStatus: string;
  } | null>(null);
  const [sellerListings, setSellerListings] = useState<SellerListingItem[]>([]);
  const [listingCategoryId, setListingCategoryId] = useState("");
  const [listingTitle, setListingTitle] = useState("");
  const [listingCondition, setListingCondition] = useState("used_good");
  const [listingDescription, setListingDescription] = useState("");
  const [listingDefects, setListingDefects] = useState("");
  const [listingIncluded, setListingIncluded] = useState("");
  const [submittingOnboarding, setSubmittingOnboarding] = useState(false);
  const [submittingListing, setSubmittingListing] = useState(false);

  // Moderator states
  const [moderationListings, setModerationListings] = useState<
    ModerationListingItem[]
  >([]);
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Operator states
  const [shopInventory, setShopInventory] = useState<ShopInventoryItem[]>([]);
  const [shopOrders, setShopOrders] = useState<ShopOrderItem[]>([]);
  const [adjustingSkuId, setAdjustingSkuId] = useState<string | null>(null);
  const [carrierByOrder, setCarrierByOrder] = useState<Record<string, string>>(
    {}
  );
  const [trackingByOrder, setTrackingByOrder] = useState<
    Record<string, string>
  >({});
  const [shipmentResultByOrder, setShipmentResultByOrder] = useState<
    Record<string, CreateShipmentResponse>
  >({});
  const [creatingShipmentOrderId, setCreatingShipmentOrderId] = useState<
    string | null
  >(null);

  const roles = user?.roles || [];
  const isSeller =
    roles.includes("SELLER") ||
    roles.includes("C2C_SELLER") ||
    roles.includes("ADMIN");
  const isModerator = roles.includes("MODERATOR") || roles.includes("ADMIN");
  const isOperator = roles.includes("SHOP_OPERATOR") || roles.includes("ADMIN");

  const effectiveOnboardingStatus =
    onboardingInfo?.onboardingStatus ||
    (isSeller ? "active" : "not_submitted");

  const fetchTabResources = useCallback(
    async (tab?: DashboardTab) => {
      if (!token) return;
      setLoadingData(true);
      try {
        await Promise.all([refreshBuyerOrders(), refreshCollectorCards()]);

        if (!tab || tab === "seller") {
          const res = await listSellerListings(token).catch(() => null);
          if (res) setSellerListings(res.items || []);
        }
        if ((!tab || tab === "moderator") && isModerator) {
          const res = await listModerationListings(token).catch(() => null);
          if (res) setModerationListings(res.items || []);
        }
        if ((!tab || tab === "operator") && isOperator) {
          const [invRes, ordRes] = await Promise.all([
            listShopInventory(token).catch(() => null),
            listShopOrders(token).catch(() => null),
          ]);
          if (invRes) setShopInventory(invRes.items || []);
          if (ordRes) setShopOrders(ordRes.items || []);
        }
        if (!tab || tab === "buyer") {
          const res = await listCollectorCatalog().catch(() => null);
          if (res) setCollectorCatalog(res.items || []);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [isModerator, isOperator, refreshBuyerOrders, refreshCollectorCards, token]
  );

  useEffect(() => {
    if (!active || !token) return;
    let cancelled = false;
    const syncInitial = async () => {
      await Promise.all([refreshBuyerOrders(), refreshCollectorCards()]);
      if (cancelled) return;
      const sellerRes = await listSellerListings(token).catch(() => null);
      if (!cancelled && sellerRes) setSellerListings(sellerRes.items || []);
      if (isModerator) {
        const modRes = await listModerationListings(token).catch(() => null);
        if (!cancelled && modRes) setModerationListings(modRes.items || []);
      }
      if (isOperator) {
        const [invRes, ordRes] = await Promise.all([
          listShopInventory(token).catch(() => null),
          listShopOrders(token).catch(() => null),
        ]);
        if (!cancelled && invRes) setShopInventory(invRes.items || []);
        if (!cancelled && ordRes) setShopOrders(ordRes.items || []);
      }
      const collRes = await listCollectorCatalog().catch(() => null);
      if (!cancelled && collRes) setCollectorCatalog(collRes.items || []);
    };
    void syncInitial();
    return () => {
      cancelled = true;
    };
  }, [active, token, isModerator, isOperator, refreshBuyerOrders, refreshCollectorCards]);

  function handleSelectTab(tab: DashboardTab) {
    setActiveTab(tab);
    void fetchTabResources(tab);
  }

  async function submitSellerOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const trimmedName = sellerName.trim();
    if (trimmedName.length < 2) {
      notify("error", "Tên gian hàng người bán cần tối thiểu 2 ký tự.");
      return;
    }

    setSubmittingOnboarding(true);
    try {
      const res = await onboardSeller(token, {
        seller_name: trimmedName,
        contact_preferences: contactPrefs.trim() || null,
      });
      setOnboardingInfo({
        sellerProfileId: res.seller_profile_id,
        onboardingStatus: res.onboarding_status,
      });
      notify(
        "success",
        `Đã gửi hồ sơ Seller · Trạng thái: ${res.onboarding_status}`
      );
      await fetchTabResources("seller");
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Đăng ký Seller thất bại";
      if (message.toLowerCase().includes("already exists")) {
        setOnboardingInfo({
          onboardingStatus: isSeller ? "active" : "pending_review",
        });
        notify(
          "info",
          isSeller
            ? "Hồ sơ Seller của bạn đã được kích hoạt (active)."
            : "Hồ sơ Seller đã tồn tại và đang chờ duyệt (pending_review)."
        );
      } else {
        notify("error", message);
      }
    } finally {
      setSubmittingOnboarding(false);
    }
  }

  async function handleCreateSellerListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;

    const resolvedCategoryId = listingCategoryId || categories[0]?.id || "";
    if (!resolvedCategoryId) {
      notify("error", "Chưa có danh mục sản phẩm khả dụng.");
      return;
    }
    if (listingTitle.trim().length < 5) {
      notify("error", "Tiêu đề vật phẩm cần tối thiểu 5 ký tự.");
      return;
    }
    if (listingDescription.trim().length < 10) {
      notify("error", "Mô tả chi tiết cần tối thiểu 10 ký tự.");
      return;
    }

    setSubmittingListing(true);
    try {
      const res = await createSellerListing(token, {
        category_id: resolvedCategoryId,
        title: listingTitle.trim(),
        description: listingDescription.trim(),
        condition_code: listingCondition,
        defects_disclosure: listingDefects.trim() || null,
        included_items: listingIncluded.trim() || null,
      });
      notify(
        "success",
        `Đã gửi listing kiểm duyệt (${res.moderation_status}).`
      );
      setListingTitle("");
      setListingDescription("");
      setListingDefects("");
      setListingIncluded("");
      await fetchTabResources("seller");
    } catch (reason) {
      notify(
        "error",
        reason instanceof Error ? reason.message : "Không thể tạo listing C2C"
      );
    } finally {
      setSubmittingListing(false);
    }
  }

  async function handleReviewModerationListing(
    listingId: string,
    decision: ModerationDecision
  ) {
    if (!token) return;
    const rawReason = (reviewReasons[listingId] || "").trim();
    const fallbackReason =
      decision === "approved"
        ? "Đạt chuẩn kiểm định mô tả và tình trạng Hype2Hand."
        : decision === "changes_requested"
          ? "Vui lòng bổ sung ảnh rõ nét và mô tả chi tiết khuyết điểm."
          : "Không đáp ứng tiêu chuẩn xác thực vật phẩm sưu tầm.";

    const finalReason = rawReason.length >= 3 ? rawReason : fallbackReason;
    if (rawReason.length > 0 && rawReason.length < 3) {
      notify("error", "Lý do kiểm duyệt cần tối thiểu 3 ký tự.");
      return;
    }

    setReviewingId(listingId);
    try {
      const res = await reviewModerationListing(token, listingId, {
        decision,
        reason: finalReason,
      });
      notify(
        "success",
        `Listing #${res.listing_id.slice(0, 8)} đã chuyển sang ${formatStatusLabel(res.moderation_status)}.`
      );
      await fetchTabResources("moderator");
    } catch (reason) {
      notify(
        "error",
        reason instanceof Error ? reason.message : "Kiểm duyệt listing thất bại"
      );
    } finally {
      setReviewingId(null);
    }
  }

  async function handleAdjustShopInventory(skuId: string, delta: number) {
    if (!token) return;
    setAdjustingSkuId(skuId);
    try {
      const res = await adjustShopInventory(token, skuId, {
        quantity_delta: delta,
        reason:
          delta > 0
            ? "Nhập bổ sung tồn kho từ Operator Dashboard"
            : "Điều chỉnh giảm tồn kho từ Operator Dashboard",
      });
      setShopInventory((prev) =>
        prev.map((item) =>
          item.sku_id === skuId
            ? {
                ...item,
                on_hand_qty: res.on_hand_qty,
                available_qty: res.available_qty,
              }
            : item
        )
      );
      notify(
        "success",
        `Cập nhật kho SKU thành công · Khả dụng: ${res.available_qty}`
      );
    } catch (reason) {
      notify(
        "error",
        reason instanceof Error ? reason.message : "Điều chỉnh tồn kho thất bại"
      );
    } finally {
      setAdjustingSkuId(null);
    }
  }

  async function handleCreateShopShipment(
    event: FormEvent<HTMLFormElement>,
    order: ShopOrderItem
  ) {
    event.preventDefault();
    if (!token) return;

    const carrierCode = carrierByOrder[order.id] || "GHN";
    const trackingNumber = (trackingByOrder[order.id] || "").trim();
    if (trackingNumber.length < 3) {
      notify("error", "Vui lòng nhập mã vận đơn (tối thiểu 3 ký tự).");
      return;
    }

    setCreatingShipmentOrderId(order.id);
    try {
      const res = await createShopShipment(token, order.id, {
        carrier_code: carrierCode,
        tracking_number: trackingNumber,
      });
      setShipmentResultByOrder((prev) => ({
        ...prev,
        [order.id]: res,
      }));
      notify(
        "success",
        res.idempotent
          ? `Đơn ${order.order_number} đã có vận đơn ${res.tracking_number}.`
          : `Đã tạo vận đơn ${res.tracking_number} cho đơn ${order.order_number}.`
      );
      await fetchTabResources("operator");
    } catch (reason) {
      notify(
        "error",
        reason instanceof Error ? reason.message : "Tạo vận đơn thất bại"
      );
    } finally {
      setCreatingShipmentOrderId(null);
    }
  }

  const tabs: Array<{ id: DashboardTab; label: string; restricted?: boolean }> =
    [
      { id: "buyer", label: "Đơn mua (Buyer)" },
      { id: "seller", label: "Kênh bán C2C (Seller)" },
      {
        id: "moderator",
        label: "Kiểm duyệt (Moderator)",
        restricted: !isModerator,
      },
      {
        id: "operator",
        label: "Kho & Vận đơn (Operator)",
        restricted: !isOperator,
      },
    ];

  if (!user) return null;

  const HeaderTitleTag = variant === "page" ? "h1" : "h2";

  return (
    <div>
      <div
        className="h2h-modal-header"
        style={
          variant === "page"
            ? {
                padding: "var(--space-24)",
                borderRadius: "var(--radius-lg)",
                background: "var(--color-warm-cream)",
                border: "1px solid var(--color-sand)",
                marginBottom: "var(--space-16)",
                flexWrap: "wrap",
              }
            : undefined
        }
      >
        <div>
          <span className="h2h-eyebrow">HỒ SƠ &amp; PHÂN QUYỀN TÀI KHOẢN</span>
          <HeaderTitleTag
            className={
              variant === "page" ? "h2h-section-title" : "h2h-modal-title"
            }
            style={
              variant === "page"
                ? { fontSize: "clamp(26px, 3vw, 36px)", marginTop: 6 }
                : undefined
            }
          >
            {user.display_name}
          </HeaderTitleTag>
          <div
            className="h2h-pill-row"
            style={{ marginTop: 10, alignItems: "center" }}
          >
            <span
              style={{
                fontSize: 13,
                color: "var(--color-taupe)",
                marginRight: 4,
              }}
            >
              {user.email}
            </span>
            {(roles.length > 0 ? roles : ["BUYER"]).map((role) => (
              <span key={role} className="h2h-badge h2h-badge-limited">
                {role}
              </span>
            ))}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="h2h-btn h2h-btn-outline"
            style={{ minHeight: 38, padding: "6px 14px" }}
            onClick={() => void fetchTabResources(activeTab)}
            disabled={loadingData}
          >
            {loadingData ? "Đang tải..." : "Làm mới"}
          </button>
          {variant === "page" && (
            <button
              type="button"
              className="h2h-btn h2h-btn-ghost"
              style={{
                minHeight: 38,
                padding: "6px 14px",
                color: "var(--status-danger)",
              }}
              onClick={() => void logout()}
            >
              Đăng xuất
            </button>
          )}
          {onRequestClose && (
            <button
              type="button"
              className="h2h-close-btn"
              onClick={onRequestClose}
              aria-label="Đóng Dashboard"
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div
        className="h2h-tab-row"
        role="tablist"
        aria-label="Phân hệ Dashboard"
        style={{
          paddingBottom: "var(--space-16)",
          borderBottom: "1px solid var(--color-sand)",
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`h2h-pill ${activeTab === tab.id ? "h2h-pill-active" : ""}`}
            onClick={() => handleSelectTab(tab.id)}
          >
            {tab.label}
            {tab.restricted ? " · Khóa RBAC" : ""}
          </button>
        ))}

        {variant === "modal" && (
          <button
            type="button"
            className="h2h-pill"
            onClick={() => void logout()}
            style={{
              marginLeft: "auto",
              borderColor: "rgba(158, 62, 44, 0.45)",
              color: "var(--status-danger)",
            }}
          >
            Đăng xuất
          </button>
        )}
      </div>

      {/* TAB 1: BUYER */}
      {activeTab === "buyer" && (
        <div style={{ display: "grid", gap: "var(--space-16)" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  fontFamily: "var(--font-serif)",
                  fontSize: 20,
                }}
              >
                Đơn mua &amp; Mở hộp Blindbox
              </h3>
              <p
                style={{
                  margin: "4px 0 0",
                  fontSize: 13,
                  color: "var(--color-taupe)",
                }}
              >
                Các đơn Blindbox đồ cũ &amp; tái chế đã thanh toán (<code>paid</code>)
                có thể mở hộp trực tiếp và nhận thẻ sưu tầm Lucky 64.
              </p>
            </div>
            <span className="h2h-badge h2h-badge-new">
              {buyerOrders.length} đơn hàng
            </span>
          </div>

          {buyerOrders.length === 0 ? (
            <div className="h2h-empty-state">
              <p style={{ margin: "0 0 14px" }}>
                Bạn chưa có đơn hàng nào. Khám phá bộ sưu tập Blindbox đồ cũ &amp;
                tái chế hoặc phiên đấu giá C2C để bắt đầu.
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <Link href="/blindbox" className="h2h-btn h2h-btn-obsidian">
                  Vào Sàn Blindbox →
                </Link>
                <Link href="/auctions" className="h2h-btn h2h-btn-outline">
                  Xem Sàn Đấu giá
                </Link>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {buyerOrders.map((order) => {
                const isPaid = order.payment_status === "paid";
                return (
                  <div
                    key={order.id}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 16,
                      padding: "16px 18px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--color-warm-cream)",
                      border: "1px solid var(--color-sand)",
                    }}
                  >
                    <div style={{ display: "grid", gap: 6 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ fontSize: 15 }}>
                          {order.order_number}
                        </strong>
                        <span
                          className={getStatusBadgeClass(order.payment_status)}
                        >
                          {formatStatusLabel(order.payment_status)}
                        </span>
                        <span className={getStatusBadgeClass(order.status)}>
                          {formatStatusLabel(order.status)}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: "var(--color-deep-brown)",
                        }}
                      >
                        Tổng thanh toán:{" "}
                        <strong>{formatVnd(order.total_minor)}</strong>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      {isPaid ? (
                        <LuxuryButtonMotion>
                          <button
                            type="button"
                            className="h2h-btn h2h-btn-champagne"
                            onClick={() => {
                              onRequestClose?.();
                              openRevealForOrderIdOrLatest(order.id);
                            }}
                          >
                            Mở hộp Blindbox →
                          </button>
                        </LuxuryButtonMotion>
                      ) : (
                        <span
                          style={{
                            fontSize: 12,
                            color: "var(--color-taupe)",
                          }}
                        >
                          Hoàn tất thanh toán để mở hộp
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bộ sưu tập Thẻ đã mở (`collectorCards`) */}
          <div
            style={{
              marginTop: "var(--space-8)",
              padding: "18px 20px",
              borderRadius: "var(--radius-md)",
              background: "var(--color-warm-cream)",
              border: "1px solid rgba(182, 152, 115, 0.45)",
              display: "grid",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div>
                <span className="h2h-eyebrow">H2H COLLECTOR SERIES</span>
                <h3
                  style={{
                    margin: "4px 0 0",
                    fontFamily: "var(--font-serif)",
                    fontSize: 20,
                  }}
                >
                  Bộ sưu tập Thẻ đã mở ({collectorCards.length})
                </h3>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: 13,
                    color: "var(--color-taupe)",
                  }}
                >
                  Thẻ sưu tầm Lucky 64 được backend cấp phát tự động sau khi
                  đơn Blindbox hoàn tất thanh toán.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="h2h-badge h2h-badge-limited">
                  {collectorCards.length} thẻ đã nhận
                </span>
                <Link
                  href="/blindbox/cards-preview"
                  className="h2h-text-action"
                  onClick={() => onRequestClose?.()}
                >
                  Xem bảng tỷ lệ Lucky 64 →
                </Link>
              </div>
            </div>

            {collectorCards.length === 0 ? (
              <div
                style={{
                  padding: "16px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--color-ivory)",
                  border: "1px dashed rgba(182, 152, 115, 0.55)",
                  fontSize: 13,
                  color: "var(--color-deep-brown)",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <span>
                  Chưa có thẻ sưu tầm nào. Thanh toán đơn Blindbox để nhận ngay
                  thẻ ngẫu nhiên từ server.
                </span>
                <Link
                  href="/blindbox"
                  className="h2h-btn h2h-btn-outline"
                  style={{ minHeight: 36, padding: "6px 14px" }}
                  onClick={() => onRequestClose?.()}
                >
                  Mua Blindbox ngay →
                </Link>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(min(100%, 240px), 1fr))",
                  gap: 12,
                }}
              >
                {collectorCards.map((card) => {
                  const rarityMeta = getCardRarityMeta(card.rarity);
                  const serialDisplay = card.serial_prefix
                    ? `${card.serial_prefix}-${String(card.card_number).padStart(3, "0")}`
                    : `#${String(card.card_number).padStart(3, "0")}`;
                  return (
                    <div
                      key={card.id}
                      style={{
                        padding: "14px 16px",
                        borderRadius: "var(--radius-md)",
                        background: "var(--color-ivory)",
                        border: "1px solid var(--color-sand)",
                        display: "grid",
                        gap: 8,
                        alignContent: "start",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 9px",
                            borderRadius: "999px",
                            background: rarityMeta.bg,
                            color: rarityMeta.color,
                            border: `1px solid ${rarityMeta.border}`,
                          }}
                        >
                          {rarityMeta.label}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "var(--radius-pill)",
                            background: "var(--color-warm-cream)",
                            border: "1px solid var(--color-sand)",
                            color: "var(--color-deep-brown)",
                          }}
                        >
                          #{String(card.card_number).padStart(2, "0")} · {serialDisplay}
                        </span>
                      </div>

                      <strong
                        className="h2h-serif"
                        style={{
                          fontSize: 17,
                          lineHeight: 1.25,
                          color: "var(--color-obsidian)",
                        }}
                      >
                        {card.title}
                      </strong>

                      {card.wish_message ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: 12.5,
                            lineHeight: 1.5,
                            fontStyle: "italic",
                            color: "var(--color-deep-brown)",
                          }}
                        >
                          “{card.wish_message}”
                        </p>
                      ) : (
                        <div
                          style={{
                            fontSize: 12,
                            color: "var(--color-taupe)",
                          }}
                        >
                          {card.market_rarity || card.set_code || "H2H Collector Series"}
                        </div>
                      )}

                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--color-taupe)",
                          paddingTop: 6,
                          borderTop: "1px solid rgba(215, 200, 180, 0.65)",
                        }}
                      >
                        Nhận lúc:{" "}
                        {new Date(card.acquired_at).toLocaleString("vi-VN")}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

          {/* TAB 2: SELLER */}
          {activeTab === "seller" && (
            <div style={{ display: "grid", gap: "var(--space-24)" }}>
              {/* Onboarding Status Card */}
              <div
                style={{
                  padding: "18px 20px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-warm-cream)",
                  border: "1px solid var(--color-sand)",
                  display: "grid",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div>
                    <span className="h2h-eyebrow">HỒ SƠ NGƯỜI BÁN C2C</span>
                    <h3
                      style={{
                        margin: "4px 0 0",
                        fontFamily: "var(--font-serif)",
                        fontSize: 19,
                      }}
                    >
                      Trạng thái kích hoạt Seller
                    </h3>
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <span style={{ fontSize: 12, color: "var(--color-taupe)" }}>
                      onboarding_status:
                    </span>
                    <span
                      className={getStatusBadgeClass(effectiveOnboardingStatus)}
                    >
                      {effectiveOnboardingStatus}
                    </span>
                  </div>
                </div>

                {onboardingInfo?.sellerProfileId && (
                  <div style={{ fontSize: 12, color: "var(--color-taupe)" }}>
                    Mã hồ sơ:{" "}
                    <code>{onboardingInfo.sellerProfileId}</code>
                  </div>
                )}

                <form
                  onSubmit={(event) => void submitSellerOnboarding(event)}
                  className="h2h-grid-2"
                  style={{ alignItems: "end" }}
                >
                  <label className="h2h-field">
                    <span className="h2h-field-label">
                      Tên người bán / Studio sưu tầm
                    </span>
                    <input
                      className="h2h-input"
                      value={sellerName}
                      onChange={(e) => setSellerName(e.target.value)}
                      placeholder="Ví dụ: Saigon Grail Archive"
                      required
                      minLength={2}
                    />
                  </label>

                  <label className="h2h-field">
                    <span className="h2h-field-label">
                      Kênh liên hệ ưu tiên
                    </span>
                    <input
                      className="h2h-input"
                      value={contactPrefs}
                      onChange={(e) => setContactPrefs(e.target.value)}
                      placeholder="Zalo / Telegram / SĐT liên hệ"
                    />
                  </label>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <button
                      type="submit"
                      className="h2h-btn h2h-btn-outline"
                      disabled={submittingOnboarding}
                    >
                      {submittingOnboarding
                        ? "Đang gửi hồ sơ..."
                        : "Đăng ký / Kiểm tra hồ sơ Seller"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Create Seller Listing */}
              <div
                style={{
                  padding: "18px 20px",
                  borderRadius: "var(--radius-md)",
                  background: "#ffffff",
                  border: "1px solid var(--color-sand)",
                }}
              >
                <span className="h2h-eyebrow">ĐĂNG VẬT PHẨM ĐẤU GIÁ C2C</span>
                <h3
                  style={{
                    margin: "4px 0 8px",
                    fontFamily: "var(--font-serif)",
                    fontSize: 19,
                  }}
                >
                  Tạo Listing gửi Kiểm duyệt
                </h3>
                {!isSeller && effectiveOnboardingStatus !== "active" && (
                  <p
                    style={{
                      margin: "0 0 12px",
                      fontSize: 13,
                      color: "var(--color-taupe)",
                    }}
                  >
                    Lưu ý: Hệ thống chỉ cho phép gửi listing khi{" "}
                    <code>onboarding_status</code> đạt trạng thái{" "}
                    <code>active</code>.
                  </p>
                )}

                <form
                  onSubmit={(event) => void handleCreateSellerListing(event)}
                  className="h2h-form-stack"
                  style={{ marginTop: "var(--space-16)" }}
                >
                  <div className="h2h-grid-2">
                    <label className="h2h-field">
                      <span className="h2h-field-label">Danh mục</span>
                      <select
                        className="h2h-select"
                        value={listingCategoryId || categories[0]?.id || ""}
                        onChange={(e) => setListingCategoryId(e.target.value)}
                        required
                      >
                        {categories.length === 0 ? (
                          <option value="">Đang tải danh mục...</option>
                        ) : (
                          categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))
                        )}
                      </select>
                    </label>

                    <label className="h2h-field">
                      <span className="h2h-field-label">
                        Tình trạng vật phẩm
                      </span>
                      <select
                        className="h2h-select"
                        value={listingCondition}
                        onChange={(e) => setListingCondition(e.target.value)}
                        required
                      >
                        {CONDITION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="h2h-field">
                    <span className="h2h-field-label">
                      Tiêu đề vật phẩm (tối thiểu 5 ký tự)
                    </span>
                    <input
                      className="h2h-input"
                      value={listingTitle}
                      onChange={(e) => setListingTitle(e.target.value)}
                      placeholder="Ví dụ: Nike SB Dunk Low Jarritos Size 42 Fullbox"
                      required
                      minLength={5}
                    />
                  </label>

                  <label className="h2h-field">
                    <span className="h2h-field-label">
                      Mô tả & nguồn gốc (tối thiểu 10 ký tự)
                    </span>
                    <textarea
                      className="h2h-textarea"
                      value={listingDescription}
                      onChange={(e) => setListingDescription(e.target.value)}
                      placeholder="Mô tả lịch sử sở hữu, hóa đơn, chi tiết bảo quản..."
                      required
                      minLength={10}
                    />
                  </label>

                  <div className="h2h-grid-2">
                    <label className="h2h-field">
                      <span className="h2h-field-label">
                        Công khai khuyết điểm (tuỳ chọn)
                      </span>
                      <input
                        className="h2h-input"
                        value={listingDefects}
                        onChange={(e) => setListingDefects(e.target.value)}
                        placeholder="Ví dụ: Hộp móp nhẹ góc phải, giày chưa chạm đất"
                      />
                    </label>

                    <label className="h2h-field">
                      <span className="h2h-field-label">
                        Phụ kiện đi kèm (tuỳ chọn)
                      </span>
                      <input
                        className="h2h-input"
                        value={listingIncluded}
                        onChange={(e) => setListingIncluded(e.target.value)}
                        placeholder="Box gốc, dây phụ, tag kiểm định"
                      />
                    </label>
                  </div>

                  <div>
                    <button
                      type="submit"
                      className="h2h-btn h2h-btn-obsidian"
                      disabled={submittingListing}
                    >
                      {submittingListing
                        ? "Đang gửi kiểm duyệt..."
                        : "Gửi listing kiểm duyệt"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Seller Listings */}
              <div>
                <h3
                  style={{
                    margin: "0 0 12px",
                    fontFamily: "var(--font-serif)",
                    fontSize: 19,
                  }}
                >
                  Danh sách Listing của bạn ({sellerListings.length})
                </h3>
                {sellerListings.length === 0 ? (
                  <div className="h2h-empty-state">
                    Chưa có listing C2C nào được gửi từ tài khoản này.
                  </div>
                ) : (
                  <div>
                    {sellerListings.map((item) => (
                      <div className="h2h-data-row" key={item.id}>
                        <div>
                          <strong>{item.title}</strong>
                          <div
                            style={{
                              fontSize: 12,
                              color: "var(--color-taupe)",
                              marginTop: 2,
                            }}
                          >
                            Trạng thái xuất bản: {formatStatusLabel(item.status)}
                          </div>
                        </div>
                        <span
                          className={getStatusBadgeClass(item.moderation_status)}
                        >
                          {formatStatusLabel(item.moderation_status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: MODERATOR */}
          {activeTab === "moderator" && (
            <div style={{ display: "grid", gap: "var(--space-16)" }}>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "var(--font-serif)",
                    fontSize: 20,
                  }}
                >
                  Hàng chờ Kiểm duyệt C2C (Moderation Queue)
                </h3>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: 13,
                    color: "var(--color-taupe)",
                  }}
                >
                  Dành cho tài khoản <code>MODERATOR</code> hoặc{" "}
                  <code>ADMIN</code>. Xác minh thông tin tình trạng & khuyết
                  điểm trước khi đưa lên sàn.
                </p>
              </div>

              {!isModerator ? (
                <RbacLockNotice
                  requiredRolesLabel="MODERATOR hoặc ADMIN"
                  currentRoles={roles}
                />
              ) : moderationListings.length === 0 ? (
                <div className="h2h-empty-state">
                  Hiện không có listing nào đang chờ kiểm duyệt (
                  <code>pending_review</code>).
                </div>
              ) : (
                <div style={{ display: "grid", gap: 14 }}>
                  {moderationListings.map((item) => {
                    const busy = reviewingId === item.id;
                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: "16px 18px",
                          borderRadius: "var(--radius-md)",
                          background: "var(--color-warm-cream)",
                          border: "1px solid var(--color-sand)",
                          display: "grid",
                          gap: 12,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: 12,
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: 16 }}>
                              {item.title}
                            </strong>
                            <div
                              style={{
                                fontSize: 13,
                                color: "var(--color-deep-brown)",
                                marginTop: 4,
                              }}
                            >
                              Tình trạng: <strong>{item.condition_code}</strong>{" "}
                              · Khuyết điểm:{" "}
                              {item.defects_disclosure || "Không ghi nhận"}
                            </div>
                          </div>
                          <span
                            className={getStatusBadgeClass(
                              item.moderation_status
                            )}
                          >
                            {formatStatusLabel(item.moderation_status)}
                          </span>
                        </div>

                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            color: "var(--color-deep-brown)",
                            lineHeight: 1.55,
                          }}
                        >
                          {item.description}
                        </p>

                        <label className="h2h-field">
                          <span className="h2h-field-label">
                            Lý do kiểm duyệt / Ghi chú phản hồi cho Seller
                          </span>
                          <input
                            className="h2h-input"
                            value={reviewReasons[item.id] ?? ""}
                            onChange={(e) =>
                              setReviewReasons((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="Nhập lý do duyệt, yêu cầu bổ sung hoặc từ chối..."
                          />
                        </label>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 10,
                          }}
                        >
                          <button
                            type="button"
                            className="h2h-btn h2h-btn-obsidian"
                            disabled={busy}
                            onClick={() =>
                              void handleReviewModerationListing(
                                item.id,
                                "approved"
                              )
                            }
                          >
                            Duyệt (Approved)
                          </button>
                          <button
                            type="button"
                            className="h2h-btn h2h-btn-outline"
                            disabled={busy}
                            onClick={() =>
                              void handleReviewModerationListing(
                                item.id,
                                "changes_requested"
                              )
                            }
                          >
                            Yêu cầu sửa (Changes)
                          </button>
                          <button
                            type="button"
                            className="h2h-btn h2h-btn-ghost"
                            style={{ color: "var(--status-danger)" }}
                            disabled={busy}
                            onClick={() =>
                              void handleReviewModerationListing(
                                item.id,
                                "rejected"
                              )
                            }
                          >
                            Từ chối (Rejected)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: OPERATOR */}
          {activeTab === "operator" && (
            <div style={{ display: "grid", gap: "var(--space-24)" }}>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "var(--font-serif)",
                    fontSize: 20,
                  }}
                >
                  Điều phối Kho Blindbox & Vận đơn Cửa hàng
                </h3>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: 13,
                    color: "var(--color-taupe)",
                  }}
                >
                  Dành cho tài khoản <code>SHOP_OPERATOR</code> hoặc{" "}
                  <code>ADMIN</code>.
                </p>
              </div>

              {!isOperator ? (
                <RbacLockNotice
                  requiredRolesLabel="SHOP_OPERATOR hoặc ADMIN"
                  currentRoles={roles}
                />
              ) : (
                <>
                  {/* Shop Inventory */}
                  <div>
                    <h4
                      style={{
                        margin: "0 0 10px",
                        fontFamily: "var(--font-serif)",
                        fontSize: 17,
                      }}
                    >
                      Tồn kho Blindbox ({shopInventory.length} SKU)
                    </h4>
                    {shopInventory.length === 0 ? (
                      <div className="h2h-empty-state">
                        Chưa có dữ liệu tồn kho SKU.
                      </div>
                    ) : (
                      <div className="h2h-sku-list" style={{ marginTop: 0 }}>
                        {shopInventory.map((item) => {
                          const busy = adjustingSkuId === item.sku_id;
                          return (
                            <div className="h2h-sku-item" key={item.sku_id}>
                              <div>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <strong>{item.sku_code}</strong>
                                  <span
                                    className={getStatusBadgeClass(item.status)}
                                  >
                                    {item.status}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 13,
                                    color: "var(--color-taupe)",
                                    marginTop: 4,
                                  }}
                                >
                                  Thực tế (On-hand):{" "}
                                  <strong>{item.on_hand_qty}</strong> · Đang giữ:{" "}
                                  <strong>{item.reserved_qty}</strong> · Khả
                                  dụng: <strong>{item.available_qty}</strong>
                                </div>
                              </div>

                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  className="h2h-btn h2h-btn-outline"
                                  style={{ minHeight: 38, padding: "6px 14px" }}
                                  disabled={busy || item.available_qty <= 0}
                                  onClick={() =>
                                    void handleAdjustShopInventory(
                                      item.sku_id,
                                      -1
                                    )
                                  }
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  className="h2h-btn h2h-btn-obsidian"
                                  style={{ minHeight: 38, padding: "6px 14px" }}
                                  disabled={busy}
                                  onClick={() =>
                                    void handleAdjustShopInventory(
                                      item.sku_id,
                                      1
                                    )
                                  }
                                >
                                  +1
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="h2h-divider" />

                  {/* Shop Orders & Shipments */}
                  <div>
                    <h4
                      style={{
                        margin: "0 0 10px",
                        fontFamily: "var(--font-serif)",
                        fontSize: 17,
                      }}
                    >
                      Đơn hàng & Tạo Vận đơn ({shopOrders.length})
                    </h4>
                    {shopOrders.length === 0 ? (
                      <div className="h2h-empty-state">
                        Chưa có đơn hàng cửa hàng nào.
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 12 }}>
                        {shopOrders.map((order) => {
                          const canShip =
                            order.status === "paid" ||
                            order.status === "processing";
                          const shipmentResult =
                            shipmentResultByOrder[order.id];
                          const busy = creatingShipmentOrderId === order.id;

                          return (
                            <div
                              key={order.id}
                              style={{
                                padding: "14px 16px",
                                borderRadius: "var(--radius-md)",
                                background: "var(--color-warm-cream)",
                                border: "1px solid var(--color-sand)",
                                display: "grid",
                                gap: 10,
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                  gap: 8,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <strong>{order.order_number}</strong>
                                  <span
                                    className={getStatusBadgeClass(
                                      order.status
                                    )}
                                  >
                                    {formatStatusLabel(order.status)}
                                  </span>
                                  <span
                                    className={getStatusBadgeClass(
                                      order.payment_status
                                    )}
                                  >
                                    {formatStatusLabel(order.payment_status)}
                                  </span>
                                </div>
                                <strong>{formatVnd(order.total_minor)}</strong>
                              </div>

                              {shipmentResult && (
                                <div
                                  style={{
                                    padding: "8px 12px",
                                    borderRadius: "var(--radius-sm)",
                                    background: "rgba(47, 107, 85, 0.1)",
                                    border: "1px solid rgba(47, 107, 85, 0.35)",
                                    fontSize: 13,
                                    color: "var(--status-success)",
                                  }}
                                >
                                  Vận đơn:{" "}
                                  <strong>
                                    {shipmentResult.tracking_number}
                                  </strong>{" "}
                                  · Trạng thái:{" "}
                                  {formatStatusLabel(shipmentResult.status)}
                                </div>
                              )}

                              <form
                                onSubmit={(event) =>
                                  void handleCreateShopShipment(event, order)
                                }
                                style={{
                                  display: "grid",
                                  gridTemplateColumns:
                                    "repeat(auto-fit, minmax(160px, 1fr))",
                                  gap: 10,
                                  alignItems: "center",
                                }}
                              >
                                <select
                                  className="h2h-select"
                                  value={carrierByOrder[order.id] || "GHN"}
                                  onChange={(e) =>
                                    setCarrierByOrder((prev) => ({
                                      ...prev,
                                      [order.id]: e.target.value,
                                    }))
                                  }
                                  disabled={!canShip || busy}
                                  aria-label={`Đơn vị vận chuyển cho ${order.order_number}`}
                                >
                                  {CARRIER_OPTIONS.map((carrier) => (
                                    <option
                                      key={carrier.value}
                                      value={carrier.value}
                                    >
                                      {carrier.label}
                                    </option>
                                  ))}
                                </select>

                                <input
                                  className="h2h-input"
                                  value={trackingByOrder[order.id] || ""}
                                  onChange={(e) =>
                                    setTrackingByOrder((prev) => ({
                                      ...prev,
                                      [order.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Mã vận đơn, vd: GHN-H2H-001"
                                  disabled={!canShip || busy}
                                  required={canShip}
                                />

                                <button
                                  type="submit"
                                  className="h2h-btn h2h-btn-obsidian"
                                  style={{ minHeight: 42, padding: "8px 16px" }}
                                  disabled={!canShip || busy}
                                >
                                  {busy
                                    ? "Đang tạo..."
                                    : canShip
                                      ? "Tạo vận đơn"
                                      : "Chưa thanh toán"}
                                </button>
                              </form>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
    </div>
  );
}

export function DashboardPageView() {
  const { user, setAuthModalOpen } = useStore();

  return (
    <section className="h2h-section h2h-section-ivory" id="dashboard">
      <div className="h2h-container">
        {!user ? (
          <div
            className="h2h-card"
            style={{
              padding: "clamp(24px, 3vw, 40px)",
              background: "var(--color-warm-cream)",
            }}
          >
            <div className="h2h-grid-2" style={{ alignItems: "start" }}>
              <div
                style={{
                  padding: "var(--space-24)",
                  borderRadius: "var(--radius-md)",
                  background:
                    "linear-gradient(155deg, var(--color-obsidian) 0%, var(--color-deep-brown) 100%)",
                  color: "var(--color-ivory)",
                  border: "1px solid rgba(182, 152, 115, 0.35)",
                  display: "grid",
                  gap: 14,
                }}
              >
                <span
                  className="h2h-eyebrow"
                  style={{ color: "var(--color-champagne)" }}
                >
                  HYPE2HAND COLLECTOR WORKSPACE
                </span>
                <h1
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(26px, 3vw, 34px)",
                    lineHeight: 1.2,
                  }}
                >
                  Đăng nhập để vào Không gian Tài khoản
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontSize: 14,
                    lineHeight: 1.65,
                    color: "var(--color-sand)",
                  }}
                >
                  Theo dõi đơn mua &amp; mở hộp Blindbox, đăng ký kênh bán C2C
                  Seller, hoặc truy cập phân hệ Kiểm duyệt (Moderator) &amp;
                  Kho vận (Operator) theo đúng phân quyền RBAC.
                </p>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    paddingTop: 6,
                  }}
                >
                  <button
                    type="button"
                    className="h2h-btn h2h-btn-champagne"
                    onClick={() => setAuthModalOpen(true)}
                  >
                    Mở hộp thoại Đăng nhập
                  </button>
                  <Link
                    href="/blindbox"
                    className="h2h-btn h2h-btn-outline"
                    style={{
                      color: "var(--color-ivory)",
                      borderColor: "rgba(215, 200, 180, 0.35)",
                    }}
                  >
                    Khám phá Blindbox →
                  </Link>
                  <Link
                    href="/auctions"
                    className="h2h-btn h2h-btn-outline"
                    style={{
                      color: "var(--color-ivory)",
                      borderColor: "rgba(215, 200, 180, 0.35)",
                    }}
                  >
                    Xem Đấu giá →
                  </Link>
                </div>
              </div>

              <div
                style={{
                  padding: "var(--space-24)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-ivory)",
                  border: "1px solid var(--color-sand)",
                }}
              >
                <AuthFormPanel />
              </div>
            </div>
          </div>
        ) : (
          <DashboardWorkspace active={Boolean(user)} variant="page" />
        )}
      </div>
    </section>
  );
}

export function RoleDashboardModal() {
  const { user, dashboardOpen, setDashboardOpen } = useStore();

  return (
    <AnimatedModal
      open={dashboardOpen && Boolean(user)}
      onClose={() => setDashboardOpen(false)}
      className="h2h-modal-card h2h-modal-card-wide"
      ariaLabel="Hype2Hand Role Dashboard"
    >
      <DashboardWorkspace
        active={dashboardOpen && Boolean(user)}
        variant="modal"
        onRequestClose={() => setDashboardOpen(false)}
      />
    </AnimatedModal>
  );
}
