import Link from "next/link";
import { HeroLineReveal, LuxuryButtonMotion } from "@/components/motion-primitives";

export function HomeEditorial() {
  return (
    <div className="brand-landing">
      <section className="brand-landing-hero" aria-labelledby="brand-landing-title">
        <div className="brand-landing-copy">
          <span className="brand-landing-kicker">HYPE2HAND · CONTEMPORARY COLLECTING</span>
          <h1 className="brand-landing-title h2h-serif" id="brand-landing-title">
            <HeroLineReveal index={0}>Sưu tầm có</HeroLineReveal>
            <HeroLineReveal index={1}><em>chủ đích.</em></HeroLineReveal>
          </h1>
          <p className="brand-landing-intro">
            Hype2Hand là không gian dành cho văn hóa sưu tầm đương đại, nơi mỗi trải nghiệm được xây dựng với sự rõ ràng, trân trọng và có chủ đích.
          </p>
          <nav className="brand-landing-destinations" aria-label="Chọn khu vực Hype2Hand">
            <LuxuryButtonMotion>
              <Link href="/blindbox" className="brand-landing-link">
                <span className="brand-landing-link-index">01</span>
                <span>Blindbox</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </LuxuryButtonMotion>
            <LuxuryButtonMotion>
              <Link href="/auctions" className="brand-landing-link">
                <span className="brand-landing-link-index">02</span>
                <span>Đấu giá</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </LuxuryButtonMotion>
          </nav>
        </div>
        <div className="brand-landing-mark" aria-hidden="true">
          <span className="brand-landing-mark-outline">H2H</span>
          <span className="brand-landing-mark-caption">HYPE2HAND<br />EST. 2026</span>
        </div>
        <span className="brand-landing-index" aria-hidden="true">A HOUSE FOR COLLECTING CULTURE</span>
      </section>
    </div>
  );
}
