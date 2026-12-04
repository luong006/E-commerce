"use client";

import type { ReactNode } from "react";
import { AuctionDetailModal } from "@/components/auction-section";
import { AuthModal } from "@/components/auth-dashboard-modal";
import { BlindboxRevealModal } from "@/components/blindbox-section";
import { CartDrawer } from "@/components/cart-drawer";
import { MotionProvider } from "@/components/motion-primitives";
import {
  NoticeBanner,
  SiteFooter,
  SiteHeader,
} from "@/components/site-chrome";
import { StoreProvider } from "@/components/store-context";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <StoreProvider>
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
        <CartDrawer />
        <AuthModal />
        <BlindboxRevealModal />
        <AuctionDetailModal />
        <NoticeBanner />
      </StoreProvider>
    </MotionProvider>
  );
}
