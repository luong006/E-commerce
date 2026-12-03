import {
  AuctionDetailModal,
  AuctionSection,
} from "@/components/auction-section";
import {
  AuthModal,
  RoleDashboardModal,
} from "@/components/auth-dashboard-modal";
import {
  BlindboxRevealModal,
  BlindboxSection,
} from "@/components/blindbox-section";
import { CartDrawer } from "@/components/cart-drawer";
import { JournalAndPoliciesSection } from "@/components/journal-policies-section";
import { LandingEditorial } from "@/components/landing-editorial";
import { MarketplaceSection } from "@/components/marketplace-section";
import {
  NoticeBanner,
  SiteFooter,
  SiteHeader,
} from "@/components/site-chrome";
import { StoreProvider } from "@/components/store-context";

export default function HomePage() {
  return (
    <StoreProvider>
      <SiteHeader />

      <main>
        <LandingEditorial />
        <MarketplaceSection />
        <BlindboxSection />
        <AuctionSection />
        <JournalAndPoliciesSection />
      </main>

      <SiteFooter />
      <CartDrawer />
      <BlindboxRevealModal />
      <AuctionDetailModal />
      <AuthModal />
      <RoleDashboardModal />
      <NoticeBanner />
    </StoreProvider>
  );
}
