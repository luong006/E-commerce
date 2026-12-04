"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  CollectibleCardMotion,
  EditorialReveal,
  HeroLineReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { SITE_MEDIA } from "@/lib/catalog-media";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";

const EDITORIAL_STORIES = [
  {
    code: "01",
    title: "A considered collection",
    eyebrow: "HYPE2HAND · COLLECTIBLES",
    image: SITE_MEDIA.heroEditorial,
    href: "/blindbox",
    action: "Khám phá bộ sưu tập",
  },
  {
    code: "02",
    title: "The joy of the reveal",
    eyebrow: "H2H MALL · BLINDBOX B2C",
    image: SITE_MEDIA.collections.blindbox,
    href: "/blindbox",
    action: "Vào H2H Mall",
  },
  {
    code: "03",
    title: "Objects with a past",
    eyebrow: "THE AUCTION HOUSE · C2C",
    image: SITE_MEDIA.auctions.heroLot,
    href: "/auctions",
    action: "Khám phá phiên đấu giá",
  },
] as const;

const COLLECTIONS = [
  {
    code: "01",
    name: "Midnight Collection",
    category: "BLINDBOX · B2C",
    detail: "Hộp nguyên seal, công khai SKU và cơ chế ngẫu nhiên.",
    image: SITE_MEDIA.blindboxSeries.midnight,
    href: "/blindbox",
  },
  {
    code: "02",
    name: "Retro Handhelds",
    category: "COLLECTIBLE LOTS · C2C",
    detail: "Tình trạng, khuyết điểm và bước giá hiển thị trong từng lô.",
    image: SITE_MEDIA.auctions.handheld,
    href: "/auctions",
  },
  {
    code: "03",
    name: "Collectible Cameras",
    category: "THE AUCTION HOUSE · C2C",
    detail: "Khám phá vật phẩm sưu tầm qua các phiên đấu giá đang mở.",
    image: SITE_MEDIA.auctions.camera,
    href: "/auctions",
  },
] as const;

export function HomeEditorial() {
  const { auctions, setAuthModalOpen, user } = useStore();
  const [storyIndex, setStoryIndex] = useState(0);
  const prefersReduced = useReducedMotion();
  const story = EDITORIAL_STORIES[storyIndex] ?? EDITORIAL_STORIES[0];
  const liveAuctionCount = auctions.filter((auction) => auction.status === "live").length;

  function moveStory(delta: number) {
    setStoryIndex((current) => (current + delta + EDITORIAL_STORIES.length) % EDITORIAL_STORIES.length);
  }

  return (
    <div className="home-editorial">
      <section className="home-hero" aria-label="Hype2Hand editorial">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <span className="home-kicker">HYPE2HAND · OBJECTS WORTH KEEPING</span>
            <h1 className="home-title h2h-serif">
              <HeroLineReveal index={0}>Sưu tầm có</HeroLineReveal>
              <HeroLineReveal index={1}>
                <em>chủ đích.</em>
              </HeroLineReveal>
            </h1>
            <p className="home-intro">
              Khám phá Blindbox nguyên seal từ H2H Mall và vật phẩm tuyển chọn trong các phiên đấu giá C2C.
              Mỗi hành trình bắt đầu từ một món đồ khiến bạn muốn dừng lại lâu hơn.
            </p>
            <div className="home-actions">
              <LuxuryButtonMotion>
                <Link href="/blindbox" className="h2h-btn h2h-btn-obsidian">
                  Vào H2H Mall <span aria-hidden="true">↗</span>
                </Link>
              </LuxuryButtonMotion>
              <LuxuryButtonMotion>
                <Link href="/auctions" className="h2h-btn h2h-btn-outline">
                  The Auction House <span aria-hidden="true">→</span>
                </Link>
              </LuxuryButtonMotion>
              {!user && (
                <button className="home-account-link" onClick={() => setAuthModalOpen(true)}>
                  Đăng nhập / Tham gia
                </button>
              )}
            </div>
            <div className="home-story-controls" aria-label="Chọn câu chuyện nổi bật">
              <span className="home-story-count">{story.code} <i>/</i> 03</span>
              <span className="home-story-name">{story.eyebrow}</span>
              <div className="home-story-buttons">
                {EDITORIAL_STORIES.map((item, index) => (
                  <button
                    aria-label={`Xem câu chuyện ${item.code}: ${item.title}`}
                    aria-pressed={index === storyIndex}
                    className={index === storyIndex ? "is-active" : ""}
                    key={item.code}
                    onClick={() => setStoryIndex(index)}
                  >
                    {item.code}
                  </button>
                ))}
                <button aria-label="Câu chuyện trước" onClick={() => moveStory(-1)}>←</button>
                <button aria-label="Câu chuyện tiếp theo" onClick={() => moveStory(1)}>→</button>
              </div>
            </div>
          </div>

          <div className="home-hero-art">
            <motion.div
              animate={{ opacity: 1, scale: 1 }}
              className="home-hero-image"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 1.025 }}
              key={story.code}
              transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.pageTransition}
            >
                <Image
                  alt={story.image.alt}
                  fill
                  priority={storyIndex === 0}
                  sizes="(max-width: 760px) 100vw, 56vw"
                  src={story.image.src}
                  style={{ objectFit: "cover" }}
                />
                <div className="home-image-caption">
                  <span>{story.code} / 03 · {story.eyebrow}</span>
                  <strong>{story.title}</strong>
                  <Link href={story.href}>{story.action} <span aria-hidden="true">↗</span></Link>
                </div>
            </motion.div>
            <span className="home-art-index" aria-hidden="true">H2H / 2026</span>
          </div>
        </div>
      </section>

      <section className="home-collections" aria-labelledby="home-collections-title">
        <div className="home-section-heading">
          <div>
            <span className="home-kicker">SELECTED OBJECTS · VOL. 01</span>
            <h2 className="h2h-serif" id="home-collections-title">Những thế giới để bước vào</h2>
          </div>
          <p>Chọn một lối khám phá. Mỗi sàn có câu chuyện, vật phẩm và cách giao dịch riêng.</p>
        </div>
        <div className="home-collection-grid">
          {COLLECTIONS.map((item) => (
            <EditorialReveal key={item.code} delay={Number(item.code) * 0.05}>
              <CollectibleCardMotion>
                <Link className="home-collection" href={item.href}>
                  <div className="home-collection-image">
                    <Image alt={item.image.alt} fill sizes="(max-width: 760px) 100vw, 33vw" src={item.image.src} />
                    <span>{item.code}</span>
                  </div>
                  <div className="home-collection-copy">
                    <span className="home-kicker">{item.category}</span>
                    <h3 className="h2h-serif">{item.name}</h3>
                    <p>{item.detail}</p>
                    <span className="home-collection-link">Khám phá <span aria-hidden="true">↗</span></span>
                  </div>
                </Link>
              </CollectibleCardMotion>
            </EditorialReveal>
          ))}
        </div>
      </section>

      <section className="home-auction" aria-labelledby="home-auction-title">
        <div className="home-auction-inner">
          <EditorialReveal>
            <div className="home-auction-copy">
              <span className="home-kicker">THE AUCTION HOUSE · C2C</span>
              <h2 className="h2h-serif" id="home-auction-title">Objects with a past.<br /><em>Stories still unfolding.</em></h2>
              <p>Khám phá các lô đang mở, xem tình trạng và khuyết điểm được công khai trước khi đặt giá.</p>
              <div className="home-auction-meta">
                <strong>{liveAuctionCount.toString().padStart(2, "0")}</strong>
                <span>phiên đang diễn ra</span>
              </div>
              <Link className="h2h-btn h2h-btn-champagne" href="/auctions">Vào Auction House <span aria-hidden="true">→</span></Link>
            </div>
          </EditorialReveal>
          <EditorialReveal delay={0.1}>
            <Link aria-label="Xem các phiên đấu giá C2C" className="home-auction-image" href="/auctions">
              <Image alt={SITE_MEDIA.auctions.heroLot.alt} fill sizes="(max-width: 760px) 100vw, 50vw" src={SITE_MEDIA.auctions.heroLot.src} />
              <span>CURATED LOTS · HYPE2HAND</span>
            </Link>
          </EditorialReveal>
        </div>
      </section>
    </div>
  );
}