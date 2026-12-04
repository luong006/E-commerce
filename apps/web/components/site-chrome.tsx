"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedDrawer } from "@/components/motion-primitives";
import { useStore, type PolicyKey } from "@/components/store-context";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";
import { useShoppingStore } from "@/components/shopping-store";

const NAV_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/blindbox", label: "Blindbox" },
  { href: "/shopping", label: "Mua sắm" },
  { href: "/auctions", label: "Đấu giá" },
  { href: "/journal", label: "Journal" },
  { href: "/policies", label: "Chính sách" },
] as const;

const POLICY_LINKS: ReadonlyArray<{ key: PolicyKey; label: string }> = [
  { key: "inspection", label: "Quy trình kiểm định" },
  { key: "returns", label: "Đổi trả & Hoàn tiền" },
  { key: "disputes", label: "Giải quyết tranh chấp" },
  { key: "privacy", label: "Chính sách bảo mật" },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const {
    user,
    cartCount,
    setCartDrawerOpen,
    setAuthModalOpen,
    logout,
  } = useStore();
  const shoppingCart = useShoppingStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDashboardActive = isRouteActive(pathname, "/dashboard");

  return (
    <>
      <header className={`h2h-header${pathname.startsWith("/auctions") ? " h2h-header-auction" : ""}`}>
        <div className="h2h-header-inner">
          <Link className="h2h-brand" href="/" aria-label="Hype2Hand Trang chủ">
            <span className="h2h-brand-mark" aria-hidden="true">
              ✦
            </span>
            <span className="h2h-brand-text">
              <strong>HYPE2HAND</strong>
              <small>COLLECTIBLES</small>
            </span>
          </Link>

          <nav className="h2h-nav" aria-label="Điều hướng chính">
            {NAV_LINKS.map((link) => {
              const active = isRouteActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={
                    active ? "h2h-nav-link h2h-nav-link-active" : "h2h-nav-link"
                  }
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="h2h-header-actions">
            <Link
              href="/blindbox"
              className="h2h-icon-btn h2h-desktop-only"
              aria-label="Tìm kiếm vật phẩm trên Sàn Blindbox"
              title="Tìm kiếm trên Sàn Blindbox"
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
            </Link>

            {user ? (
              <Link
                href="/dashboard"
                className={`h2h-account-btn h2h-desktop-only${
                  isDashboardActive ? " h2h-account-btn-active" : ""
                }`}
                aria-label={`Mở Dashboard tài khoản ${user.display_name}`}
                aria-current={isDashboardActive ? "page" : undefined}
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
                <span className="h2h-account-label">{user.display_name}</span>
              </Link>
            ) : (
              <button
                type="button"
                className="h2h-account-btn h2h-desktop-only"
                onClick={() => setAuthModalOpen(true)}
                aria-label="Đăng nhập hoặc đăng ký tài khoản"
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
                <span className="h2h-account-label">Tài khoản</span>
              </button>
            )}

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
              onClick={() => pathname.startsWith("/shopping") ? shoppingCart.openDrawer() : setCartDrawerOpen(true)}
              aria-label={`Mở giỏ hàng (${pathname.startsWith("/shopping") ? shoppingCart.count : cartCount} sản phẩm)`}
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
              <span className="h2h-cart-badge">{pathname.startsWith("/shopping") ? shoppingCart.count : cartCount}</span>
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
      </header>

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
          {NAV_LINKS.map((link) => {
            const active = isRouteActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  active
                    ? "h2h-mobile-nav-link h2h-mobile-nav-link-active"
                    : "h2h-mobile-nav-link"
                }
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>{link.label}</span>
                <span aria-hidden="true">→</span>
              </Link>
            );
          })}
        </nav>

        <div className="h2h-mobile-actions">
          {user ? (
            <Link
              href="/dashboard"
              className="h2h-btn h2h-btn-obsidian h2h-btn-full"
              onClick={() => setMobileMenuOpen(false)}
            >
              Dashboard · {user.display_name}
            </Link>
          ) : (
            <button
              type="button"
              className="h2h-btn h2h-btn-obsidian h2h-btn-full"
              onClick={() => {
                setMobileMenuOpen(false);
                setAuthModalOpen(true);
              }}
            >
              Đăng nhập / Đăng ký
            </button>
          )}

          <button
            type="button"
            className="h2h-btn h2h-btn-outline h2h-btn-full"
            onClick={() => {
              setMobileMenuOpen(false);
              if (pathname.startsWith("/shopping")) shoppingCart.openDrawer();
              else setCartDrawerOpen(true);
            }}
          >
            Mở giỏ hàng ({pathname.startsWith("/shopping") ? shoppingCart.count : cartCount})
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
    </>
  );
}

export function SiteFooter() {
  const { setActivePolicyKey } = useStore();

  return (
    <footer className="h2h-footer">
      <div className="h2h-footer-grid">
        <div className="h2h-footer-brand">
          <Link href="/" className="h2h-brand" aria-label="Hype2Hand Trang chủ">
            <span className="h2h-brand-mark" aria-hidden="true">
              ✦
            </span>
            <span className="h2h-brand-text">
              <strong>HYPE2HAND</strong>
              <small>COLLECTIBLES</small>
            </span>
          </Link>
          <p className="h2h-footer-copy">
            Hype2Hand — sàn Blindbox đồ cũ tuyển chọn &amp; tái chế B2C cùng Đấu giá đồ cũ C2C có kiểm định, khử khuẩn UV-C và minh bạch tình trạng.
          </p>
        </div>

        <div className="h2h-footer-col">
          <p className="h2h-footer-heading">Khám phá</p>
          <Link href="/">Trang chủ Editorial</Link>
          <Link href="/blindbox">Sàn Blindbox Đồ Cũ &amp; Tái Chế B2C</Link>
          <Link href="/shopping">Mua sắm đồ 2Hand &amp; tái chế</Link>
          <Link href="/auctions">Sàn Đấu giá Đồ Cũ C2C</Link>
          <Link href="/journal">Hype2Hand Journal</Link>
          <Link href="/dashboard">Tài khoản & Dashboard</Link>
        </div>

        <div className="h2h-footer-col">
          <p className="h2h-footer-heading">Chính sách & Bảo chứng</p>
          {POLICY_LINKS.map((item) => (
            <Link
              key={item.key}
              href={`/policies?tab=${item.key}`}
              onClick={() => setActivePolicyKey(item.key)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="h2h-footer-bottom">
        <span>HYPE2HAND © 2026 · RE-LOVED. CURATED. PRESERVED.</span>
        <span>BLINDBOX B2C (VIETQR / COD) · ĐẤU GIÁ ĐỒ CŨ C2C KÝ QUỸ</span>
      </div>
    </footer>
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
