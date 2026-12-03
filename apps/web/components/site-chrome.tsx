"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AnimatedDrawer,
  AnimatedModal,
} from "@/components/motion-primitives";
import { useStore, type PolicyKey } from "@/components/store-context";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";

const NAV_LINKS = [
  { href: "#hero", label: "Khám phá" },
  { href: "#marketplace", label: "Marketplace" },
  { href: "#blindbox", label: "Blindbox" },
  { href: "#auctions", label: "Đấu giá" },
  { href: "#journal", label: "Tạp chí" },
  { href: "#policies", label: "Chính sách" },
] as const;

const POLICY_CONTENT: Record<
  PolicyKey,
  { title: string; subtitle: string; points: string[] }
> = {
  privacy: {
    title: "Chính sách bảo mật & Dữ liệu thành viên",
    subtitle: "Bảo vệ danh tính và lịch sử giao dịch sưu tầm",
    points: [
      "Mật khẩu tài khoản được băm an toàn và phiên đăng nhập sử dụng Bearer token có thể thu hồi bất kỳ lúc nào.",
      "Thông tin địa chỉ giao hàng chỉ phục vụ xác nhận đơn hàng Blindbox và bàn giao vật phẩm sau đấu giá.",
      "Lịch sử đặt giá hiển thị theo số thứ tự phiên (#sequence), giữ riêng tư thông tin cá nhân của người tham gia.",
    ],
  },
  returns: {
    title: "Chính sách Đổi trả & Hoàn tiền",
    subtitle: "Cam kết minh bạch cho B2C Blindbox & C2C Collectibles",
    points: [
      "Blindbox B2C nguyên seal được hỗ trợ đổi mới nếu hộp bị hư hại ngoại quan nghiêm trọng trong quá trình vận chuyển (có video unbox liên tục).",
      "Sản phẩm Blindbox đã bóc seal không áp dụng hoàn trả vì lý do kết quả ngẫu nhiên không như ý.",
      "Vật phẩm C2C sai lệch tình trạng hoặc khuyết điểm so với công bố của người bán sẽ được tạm giữ thanh toán để xử lý hoàn tiền.",
    ],
  },
  disputes: {
    title: "Quy trình Giải quyết Tranh chấp",
    subtitle: "Bảo vệ công bằng giữa Người mua và Người bán",
    points: [
      "Mọi khiếu nại về tình trạng vật phẩm, phụ kiện đi kèm (included items) hoặc lỗi ẩn được tiếp nhận trong vòng 48 giờ kể từ khi nhận hàng.",
      "Đội ngũ Moderator đối chiếu hồ sơ listing đã duyệt, ảnh kiểm định ban đầu và bằng chứng bàn giao từ đơn vị vận chuyển.",
      "Kết luận phân xử được phản hồi bằng văn bản trong hệ thống và áp dụng chế tài khóa tài khoản nếu phát hiện gian lận.",
    ],
  },
  inspection: {
    title: "Quy trình Kiểm định & Công bố Ngẫu nhiên",
    subtitle: "Chuẩn mực xác thực Hype2Hand",
    points: [
      "Mỗi dòng Blindbox B2C đều công khai tỷ lệ phân bổ, tình trạng seal (sealed) và khả năng trùng lặp trước khi thanh toán.",
      "Mỗi listing C2C trước khi lên sàn hoặc mở phiên đấu giá phải vượt qua khâu kiểm duyệt thông tin tình trạng (condition_code) và khuyết điểm (defects_disclosure).",
      "Kho B2C giữ chỗ tồn kho 30 phút trong phiên checkout nhằm tránh bán quá số lượng thực tế.",
    ],
  },
};

export function SiteHeader() {
  const {
    user,
    cartCount,
    setCartDrawerOpen,
    setAuthModalOpen,
    setDashboardOpen,
    logout,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function focusMarketplaceSearch() {
    setMobileMenuOpen(false);
    if (typeof document === "undefined") return;
    const section = document.getElementById("marketplace");
    section?.scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => {
      const input = document.getElementById(
        "marketplace-search"
      ) as HTMLInputElement | null;
      input?.focus();
    }, 350);
  }

  function handleAccountClick() {
    setMobileMenuOpen(false);
    if (user) {
      setDashboardOpen(true);
    } else {
      setAuthModalOpen(true);
    }
  }

  return (
    <header className="h2h-header">
      <div className="h2h-header-inner">
        <a className="h2h-brand" href="#hero" aria-label="Hype2Hand Trang chủ">
          <span className="h2h-brand-mark" aria-hidden="true">
            ✦
          </span>
          <span className="h2h-brand-text">
            <strong>HYPE2HAND</strong>
            <small>COLLECTIBLES</small>
          </span>
        </a>

        <nav className="h2h-nav" aria-label="Điều hướng chính">
          {NAV_LINKS.map((link) => (
            <a key={link.href} className="h2h-nav-link" href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="h2h-header-actions">
          <button
            type="button"
            className="h2h-icon-btn"
            onClick={focusMarketplaceSearch}
            aria-label="Tìm kiếm vật phẩm"
            title="Tìm kiếm"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>

          <button
            type="button"
            className="h2h-account-btn"
            onClick={handleAccountClick}
            aria-label={user ? "Mở bảng điều khiển tài khoản" : "Đăng nhập tài khoản"}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
            <span className="h2h-account-label">
              {user ? user.display_name : "Tài khoản"}
            </span>
          </button>

          {user && (
            <button
              type="button"
              className="h2h-text-action h2h-desktop-only"
              onClick={() => void logout()}
            >
              Thoát
            </button>
          )}

          <button
            type="button"
            className="h2h-cart-btn"
            onClick={() => setCartDrawerOpen(true)}
            aria-label={`Mở giỏ hàng (${cartCount} sản phẩm)`}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 8h12l1 12H5L6 8Z" />
              <path d="M9 8V6a3 3 0 0 1 6 0v2" />
            </svg>
            <span>Giỏ</span>
            <span className="h2h-cart-badge">{cartCount}</span>
          </button>

          <button
            type="button"
            className="h2h-icon-btn h2h-mobile-trigger"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu điều hướng"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          </button>
        </div>
      </div>

      <AnimatedDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        className="h2h-drawer-panel"
        ariaLabel="Menu điều hướng Hype2Hand"
      >
        <div className="h2h-drawer-header">
          <div>
            <span className="h2h-eyebrow">ĐIỀU HƯỚNG</span>
            <h2 className="h2h-drawer-title">Hype2Hand</h2>
          </div>
          <button
            type="button"
            className="h2h-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
          >
            ×
          </button>
        </div>

        <nav className="h2h-mobile-nav" aria-label="Điều hướng di động">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="h2h-mobile-nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>{link.label}</span>
              <span aria-hidden="true">→</span>
            </a>
          ))}
        </nav>

        <div className="h2h-mobile-actions">
          <button
            type="button"
            className="h2h-btn h2h-btn-obsidian h2h-btn-full"
            onClick={handleAccountClick}
          >
            {user ? `Dashboard · ${user.display_name}` : "Đăng nhập / Đăng ký"}
          </button>
          <button
            type="button"
            className="h2h-btn h2h-btn-outline h2h-btn-full"
            onClick={() => {
              setMobileMenuOpen(false);
              setCartDrawerOpen(true);
            }}
          >
            Mở giỏ hàng ({cartCount})
          </button>
          {user && (
            <button
              type="button"
              className="h2h-btn h2h-btn-ghost h2h-btn-full"
              onClick={() => {
                setMobileMenuOpen(false);
                void logout();
              }}
            >
              Đăng xuất
            </button>
          )}
        </div>
      </AnimatedDrawer>
    </header>
  );
}

export function SiteFooter() {
  const { activePolicyKey, setActivePolicyKey } = useStore();
  const activePolicy = activePolicyKey ? POLICY_CONTENT[activePolicyKey] : null;

  function openPolicy(key: PolicyKey) {
    setActivePolicyKey(key);
  }

  return (
    <>
      <footer className="h2h-footer" id="policies">
        <div className="h2h-footer-grid">
          <div className="h2h-footer-brand">
            <div className="h2h-brand">
              <span className="h2h-brand-mark" aria-hidden="true">
                ✦
              </span>
              <span className="h2h-brand-text">
                <strong>HYPE2HAND</strong>
                <small>COLLECTIBLES</small>
              </span>
            </div>
            <p className="h2h-footer-copy">
              Sàn giao dịch tuyển chọn cho văn hóa sưu tầm đương đại: Blindbox
              nguyên seal B2C, vật phẩm di sản và đấu giá C2C minh bạch.
            </p>
          </div>

          <div className="h2h-footer-col">
            <p className="h2h-footer-heading">Khám phá</p>
            <a href="#marketplace">Marketplace tuyển chọn</a>
            <a href="#blindbox">Blindbox Studio</a>
            <a href="#auctions">Phòng đấu giá</a>
            <a href="#journal">Tạp chí sưu tầm</a>
          </div>

          <div className="h2h-footer-col">
            <p className="h2h-footer-heading">Chính sách & Bảo chứng</p>
            <button type="button" onClick={() => openPolicy("inspection")}>
              Quy trình kiểm định
            </button>
            <button type="button" onClick={() => openPolicy("returns")}>
              Đổi trả & Hoàn tiền
            </button>
            <button type="button" onClick={() => openPolicy("disputes")}>
              Giải quyết tranh chấp
            </button>
            <button type="button" onClick={() => openPolicy("privacy")}>
              Chính sách bảo mật
            </button>
          </div>
        </div>

        <div className="h2h-footer-bottom">
          <span>HYPE2HAND © 2026 · DISCOVER. COLLECT. PRESERVE.</span>
          <span>CHẾ ĐỘ DEMO THANH TOÁN MÔ PHỎNG</span>
        </div>
      </footer>

      <AnimatedModal
        open={Boolean(activePolicy)}
        onClose={() => setActivePolicyKey(null)}
        className="h2h-modal-card"
        ariaLabel={activePolicy?.title || "Chính sách Hype2Hand"}
      >
        {activePolicy && (
          <div>
            <div className="h2h-modal-header">
              <div>
                <span className="h2h-eyebrow">CHÍNH SÁCH HYPE2HAND</span>
                <h2 className="h2h-modal-title">{activePolicy.title}</h2>
                <p className="h2h-modal-subtitle">{activePolicy.subtitle}</p>
              </div>
              <button
                type="button"
                className="h2h-close-btn"
                onClick={() => setActivePolicyKey(null)}
                aria-label="Đóng chính sách"
              >
                ×
              </button>
            </div>
            <ul className="h2h-policy-list">
              {activePolicy.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <div className="h2h-modal-footer">
              <button
                type="button"
                className="h2h-btn h2h-btn-obsidian"
                onClick={() => setActivePolicyKey(null)}
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </>
  );
}

export function NoticeBanner() {
  const { notice, clearNotice } = useStore();
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {notice ? (
        <motion.div
          key={`${notice.type}-${notice.message}`}
          className={`h2h-notice h2h-notice-${notice.type}`}
          role={notice.type === "error" ? "alert" : "status"}
          initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
          transition={
            prefersReduced
              ? REDUCED_TRANSITION
              : MOTION_TRANSITION.productCardHover
          }
        >
          <span>{notice.message}</span>
          <button
            type="button"
            className="h2h-notice-close"
            onClick={clearNotice}
            aria-label="Đóng thông báo"
          >
            ×
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
