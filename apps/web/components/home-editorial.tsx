import Link from "next/link";
import { HeroLineReveal, LuxuryButtonMotion } from "@/components/motion-primitives";

export function HomeEditorial() {
  return (
    <div className="brand-landing">
      <section className="brand-landing-hero" aria-labelledby="brand-landing-title">
        <div className="brand-landing-copy">
          <span className="brand-landing-kicker">HYPE2HAND · RE-LOVED BLINDBOX &amp; C2C ARCHIVE</span>
          <h1 className="brand-landing-title h2h-serif" id="brand-landing-title">
            <HeroLineReveal index={0}>Tái sinh đồ cũ</HeroLineReveal>
            <HeroLineReveal index={1}><em>có chủ đích.</em></HeroLineReveal>
          </h1>
          <p className="brand-landing-intro">
            Hype2Hand là sàn thương mại sưu tầm bền vững dành cho Blindbox đồ cũ tuyển chọn &amp; tái chế B2C (khử khuẩn, phân hạng độ mới, đóng gói nguyên seal) cùng Đấu giá đồ cũ C2C có kiểm định minh bạch.
          </p>
          <nav className="brand-landing-destinations" aria-label="Chọn khu vực Hype2Hand">
            <LuxuryButtonMotion>
              <Link href="/blindbox" className="brand-landing-link">
                <span className="brand-landing-link-index">01</span>
                <span>Blindbox Đồ Cũ &amp; Tái Chế B2C</span>
                <span aria-hidden="true">↗</span>
              </Link>
            </LuxuryButtonMotion>
            <LuxuryButtonMotion>
              <Link href="/auctions" className="brand-landing-link">
                <span className="brand-landing-link-index">02</span>
                <span>Đấu giá Đồ Cũ Tuyển Chọn C2C</span>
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
