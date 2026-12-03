"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  CollectibleCardMotion,
  EditorialReveal,
  HeroLineReveal,
  LuxuryButtonMotion,
} from "@/components/motion-primitives";
import { useStore } from "@/components/store-context";
import { SITE_MEDIA } from "@/lib/catalog-media";
import { MOTION_TRANSITION, REDUCED_TRANSITION } from "@/lib/motion";

interface EditorialSlide {
  id: string;
  code: string;
  eyebrow: string;
  title: string;
  caption: string;
  imageSrc: string;
  imageAlt: string;
  isLcp?: boolean;
}

const EDITORIAL_SLIDES: readonly EditorialSlide[] = [
  {
    id: "studio-editions",
    code: "01",
    eyebrow: "Phiên bản Studio 2026",
    title: "Hype2Hand Signature Figure",
    caption:
      "Tuyển chọn vật phẩm sưu tầm đương đại với hồ sơ nguồn gốc và seal nguyên bản.",
    imageSrc: SITE_MEDIA.heroEditorial.src,
    imageAlt: SITE_MEDIA.heroEditorial.alt,
    isLcp: true,
  },
  {
    id: "blindbox-reveal",
    code: "02",
    eyebrow: "Blindbox B2C Nguyên Seal",
    title: "Trải nghiệm Mở hộp Minh bạch",
    caption:
      "Công khai tỷ lệ ngẫu nhiên trước khi mua, giữ tồn kho 30 phút trong lúc thanh toán.",
    imageSrc: SITE_MEDIA.blindboxSeries.unboxGlow.src,
    imageAlt: SITE_MEDIA.blindboxSeries.unboxGlow.alt,
  },
  {
    id: "heritage-auction",
    code: "03",
    eyebrow: "The Auction House C2C",
    title: "Đấu giá Đồ Sưu tầm Kiểm định",
    caption:
      "Mỗi lô đấu giá được kiểm duyệt tình trạng, khuyết điểm và cập nhật bước giá trực tiếp.",
    imageSrc: SITE_MEDIA.auctions.heroLot.src,
    imageAlt: SITE_MEDIA.auctions.heroLot.alt,
  },
];

interface FeaturedCollectionItem {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  imageSrc: string;
  imageAlt: string;
  filterQuery: string;
  targetSectionId: string;
}

const FEATURED_COLLECTIONS: readonly FeaturedCollectionItem[] = [
  {
    id: "blindbox",
    title: "Blindbox & Art Toys",
    subtitle: "Hộp mù nguyên seal từ các studio thiết kế giới hạn.",
    tag: "Phiên bản Giới hạn",
    imageSrc: SITE_MEDIA.collections.blindbox.src,
    imageAlt: SITE_MEDIA.collections.blindbox.alt,
    filterQuery: "",
    targetSectionId: "blindbox",
  },
  {
    id: "sneakers",
    title: "Sneakers & Streetwear",
    subtitle: "Những đôi giày và trang phục sưu tầm đã qua kiểm định.",
    tag: "Kiểm định Chính hãng",
    imageSrc: SITE_MEDIA.collections.sneakers.src,
    imageAlt: SITE_MEDIA.collections.sneakers.alt,
    filterQuery: "",
    targetSectionId: "marketplace",
  },
  {
    id: "accessories",
    title: "Phụ kiện & Di sản",
    subtitle: "Máy ảnh cổ, console retro và phụ kiện sưu tầm hiếm có.",
    tag: "Bộ sưu tập Di sản",
    imageSrc: SITE_MEDIA.collections.accessories.src,
    imageAlt: SITE_MEDIA.collections.accessories.alt,
    filterQuery: "",
    targetSectionId: "auctions",
  },
];

export function LandingEditorial() {
  const { blindboxes, auctions, setSearchQuery } = useStore();
  const [slideIndex, setSlideIndex] = useState(0);
  const prefersReduced = useReducedMotion();
  const heroVisualRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroVisualRef,
    offset: ["start start", "end start"],
  });
  const parallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    prefersReduced ? [0, 0] : [0, 22]
  );

  const activeSlide = EDITORIAL_SLIDES[slideIndex] ?? EDITORIAL_SLIDES[0];
  const liveAuctionCount = auctions.filter(
    (item) => item.status === "live"
  ).length;

  function stepSlide(delta: number) {
    setSlideIndex((prev) => {
      const total = EDITORIAL_SLIDES.length;
      return (prev + delta + total) % total;
    });
  }

  function handleCollectionNavigate(item: FeaturedCollectionItem) {
    setSearchQuery(item.filterQuery);
    if (typeof document !== "undefined") {
      document
        .getElementById(item.targetSectionId)
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <>
      {/* 01. Hero Editorial */}
      <section
        id="hero"
        aria-label="Giới thiệu Hype2Hand"
        style={{
          background:
            "radial-gradient(circle at 82% 24%, rgba(182, 152, 115, 0.22), transparent 52%), linear-gradient(180deg, var(--color-warm-cream) 0%, #ebe1d0 100%)",
          borderBottom: "1px solid rgba(215, 200, 180, 0.85)",
          overflow: "hidden",
        }}
      >
        <div
          className="h2h-container"
          style={{
            paddingBlock: "clamp(48px, 6.5vw, 88px)",
          }}
        >
          <div
            className="h2h-grid-2"
            style={{
              alignItems: "center",
              gap: "clamp(28px, 5vw, 64px)",
            }}
          >
            {/* Left Copy */}
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <span className="h2h-eyebrow">
                <span
                  aria-hidden="true"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "var(--color-champagne)",
                    display: "inline-block",
                  }}
                />
                HYPE2HAND · LUXURY COLLECTIBLES
              </span>

              <h1
                className="h2h-serif"
                style={{
                  margin: 0,
                  fontSize: "clamp(44px, 5.6vw, 72px)",
                  fontWeight: 600,
                  lineHeight: 1.03,
                  letterSpacing: "-0.025em",
                  color: "var(--color-obsidian)",
                }}
              >
                <HeroLineReveal index={0}>Sưu tầm.</HeroLineReveal>
                <HeroLineReveal index={1}>Mở hộp.</HeroLineReveal>
                <HeroLineReveal index={2}>
                  <span
                    style={{
                      fontStyle: "italic",
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    Chuyển tay.
                  </span>
                </HeroLineReveal>
              </h1>

              <motion.p
                initial={
                  prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReduced
                    ? REDUCED_TRANSITION
                    : { ...MOTION_TRANSITION.editorialReveal, delay: 0.25 }
                }
                style={{
                  margin: 0,
                  maxWidth: "500px",
                  fontSize: "16px",
                  lineHeight: 1.7,
                  color: "var(--color-deep-brown)",
                }}
              >
                Điểm đến tuyển chọn cho văn hóa sưu tầm Sneakers, Streetwear,
                Blindbox B2C nguyên seal và Đấu giá C2C minh bạch tại Việt Nam.
              </motion.p>

              {/* 2 Primary CTAs */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "12px",
                  marginTop: "4px",
                }}
              >
                <LuxuryButtonMotion>
                  <a href="#marketplace" className="h2h-btn h2h-btn-obsidian">
                    Khám phá Bộ sưu tập
                  </a>
                </LuxuryButtonMotion>

                <LuxuryButtonMotion>
                  <a href="#auctions" className="h2h-btn h2h-btn-outline">
                    Sàn Đấu giá →
                  </a>
                </LuxuryButtonMotion>
              </div>

              {/* Slide Counter & Controls (01 / 03) */}
              <div
                style={{
                  marginTop: "12px",
                  paddingTop: "18px",
                  borderTop: "1px solid rgba(182, 152, 115, 0.35)",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  <span
                    className="h2h-serif"
                    style={{
                      fontSize: "15px",
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      color: "var(--color-obsidian)",
                    }}
                  >
                    {activeSlide.code} / 0{EDITORIAL_SLIDES.length}
                  </span>
                  <span
                    aria-hidden="true"
                    style={{
                      width: "40px",
                      height: "1px",
                      background: "var(--color-champagne)",
                    }}
                  />
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 500,
                      color: "var(--color-taupe)",
                    }}
                  >
                    {activeSlide.eyebrow}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {EDITORIAL_SLIDES.map((slide, idx) => {
                    const isActive = idx === slideIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        aria-label={`Xem slide ${slide.code}: ${slide.title}`}
                        aria-pressed={isActive}
                        style={{
                          padding: "4px 9px",
                          borderRadius: "var(--radius-pill)",
                          border: isActive
                            ? "1px solid var(--color-obsidian)"
                            : "1px solid var(--color-sand)",
                          background: isActive
                            ? "var(--color-obsidian)"
                            : "rgba(250, 247, 242, 0.7)",
                          color: isActive
                            ? "var(--color-ivory)"
                            : "var(--color-deep-brown)",
                          fontSize: "11px",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition:
                            "background-color 180ms ease, color 180ms ease, border-color 180ms ease",
                        }}
                      >
                        {slide.code}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => stepSlide(-1)}
                    aria-label="Slide trước"
                    className="h2h-close-btn"
                    style={{ width: 32, height: 32, fontSize: 15 }}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSlide(1)}
                    aria-label="Slide tiếp theo"
                    className="h2h-close-btn"
                    style={{ width: 32, height: 32, fontSize: 15 }}
                  >
                    →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Studio Visual with Subtle Scale-In & Restrained Parallax */}
            <div ref={heroVisualRef} style={{ position: "relative" }}>
              <motion.div
                initial={
                  prefersReduced
                    ? { opacity: 1, scale: 1 }
                    : { opacity: 0, scale: 0.96 }
                }
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  prefersReduced
                    ? REDUCED_TRANSITION
                    : MOTION_TRANSITION.editorialReveal
                }
                style={{
                  y: parallaxY,
                  position: "relative",
                  borderRadius: "20px",
                  overflow: "hidden",
                  border: "1px solid rgba(182, 152, 115, 0.45)",
                  background: "var(--color-ivory)",
                  boxShadow: "0 28px 64px rgba(20, 17, 15, 0.14)",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "4 / 3",
                  }}
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSlide.id}
                      initial={
                        prefersReduced
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0, scale: 1.02 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, scale: 0.99 }
                      }
                      transition={
                        prefersReduced
                          ? REDUCED_TRANSITION
                          : MOTION_TRANSITION.pageTransition
                      }
                      style={{
                        position: "absolute",
                        inset: 0,
                      }}
                    >
                      <Image
                        src={activeSlide.imageSrc}
                        alt={activeSlide.imageAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        quality={85}
                        preload={Boolean(activeSlide.isLcp)}
                        loading={activeSlide.isLcp ? "eager" : undefined}
                        fetchPriority={activeSlide.isLcp ? "high" : undefined}
                        style={{ objectFit: "cover" }}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div
                  style={{
                    padding: "16px 20px",
                    background: "rgba(250, 247, 242, 0.94)",
                    borderTop: "1px solid var(--color-sand)",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                  }}
                >
                  <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        fontWeight: 600,
                        color: "var(--color-obsidian)",
                      }}
                    >
                      {activeSlide.title}
                    </p>
                    <p
                      style={{
                        margin: "2px 0 0",
                        fontSize: "12px",
                        color: "var(--color-taupe)",
                      }}
                    >
                      {activeSlide.caption}
                    </p>
                  </div>
                  <span
                    className="h2h-badge h2h-badge-new"
                    style={{
                      padding: "6px 14px",
                      borderRadius: "10px",
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    {blindboxes.length} Blindbox · {auctions.length} Đấu giá
                  </span>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Collections — 3-Column Grid */}
      <section className="h2h-section h2h-section-ivory" aria-label="Bộ sưu tập nổi bật">
        <div className="h2h-container">
          <EditorialReveal>
            <div className="h2h-section-header">
              <div>
                <span className="h2h-eyebrow">FEATURED COLLECTIONS</span>
                <h2 className="h2h-section-title">Bộ sưu tập Nổi bật</h2>
                <p className="h2h-section-subtitle">
                  Khám phá những dòng vật phẩm được giới sưu tầm săn đón nhất tại
                  Hype2Hand.
                </p>
              </div>
              <a
                href="#marketplace"
                className="h2h-btn h2h-btn-outline"
                onClick={() => setSearchQuery("")}
              >
                Xem tất cả →
              </a>
            </div>
          </EditorialReveal>

          <div className="h2h-grid-3">
            {FEATURED_COLLECTIONS.map((item, idx) => (
              <EditorialReveal key={item.id} delay={idx * 0.08}>
                <CollectibleCardMotion>
                  <article
                    className="h2h-card"
                    style={{ height: "100%" }}
                  >
                    <div
                      style={{
                        position: "relative",
                        width: "100%",
                        aspectRatio: "1 / 1",
                        background: "var(--color-warm-cream)",
                        overflow: "hidden",
                      }}
                    >
                      <Image
                        src={item.imageSrc}
                        alt={item.imageAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        quality={85}
                        style={{
                          objectFit: "cover",
                          transition: "transform 280ms ease",
                        }}
                      />
                    </div>
                    <div className="h2h-card-body">
                      <span className="h2h-eyebrow">{item.tag}</span>
                      <h3
                        className="h2h-serif"
                        style={{
                          margin: "2px 0 0",
                          fontSize: "22px",
                          fontWeight: 600,
                          color: "var(--color-obsidian)",
                        }}
                      >
                        {item.title}
                      </h3>
                      <p
                        style={{
                          margin: "0 0 12px",
                          fontSize: "14px",
                          color: "var(--color-taupe)",
                          flex: 1,
                        }}
                      >
                        {item.subtitle}
                      </p>
                      <button
                        type="button"
                        className="h2h-btn h2h-btn-ghost h2h-btn-full"
                        onClick={() => handleCollectionNavigate(item)}
                      >
                        Khám phá danh mục →
                      </button>
                    </div>
                  </article>
                </CollectibleCardMotion>
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* The Auction House Contrast Strip */}
      <section
        className="h2h-section h2h-section-dark"
        aria-label="Sàn Đấu giá The Auction House"
        style={{
          borderTop: "1px solid rgba(182, 152, 115, 0.35)",
          borderBottom: "1px solid rgba(182, 152, 115, 0.35)",
        }}
      >
        <div className="h2h-container">
          <EditorialReveal>
            <div
              className="h2h-grid-2"
              style={{
                alignItems: "center",
                gap: "clamp(24px, 4vw, 56px)",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <span
                  className="h2h-eyebrow"
                  style={{ color: "var(--color-champagne)" }}
                >
                  HERITAGE LUXURY · C2C AUCTION
                </span>
                <h2
                  className="h2h-serif"
                  style={{
                    margin: 0,
                    fontSize: "clamp(32px, 4vw, 48px)",
                    fontWeight: 600,
                    lineHeight: 1.08,
                    color: "var(--color-ivory)",
                  }}
                >
                  The Auction House
                </h2>
                <p
                  style={{
                    margin: 0,
                    maxWidth: "480px",
                    fontSize: "15px",
                    lineHeight: 1.7,
                    color: "var(--color-sand)",
                  }}
                >
                  Sở hữu những phiên bản sưu tầm độc bản từ cộng đồng C2C. Mọi
                  lô hàng đều qua khâu kiểm duyệt tình trạng, công khai khuyết
                  điểm và đặt giá minh bạch theo từng bước tăng.
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "14px",
                    marginTop: "6px",
                  }}
                >
                  <LuxuryButtonMotion>
                    <a href="#auctions" className="h2h-btn h2h-btn-champagne">
                      Vào Sàn Đấu giá →
                    </a>
                  </LuxuryButtonMotion>
                  <span
                    style={{
                      fontSize: "13px",
                      color: "var(--color-champagne)",
                      fontWeight: 500,
                    }}
                  >
                    {liveAuctionCount > 0
                      ? `${liveAuctionCount} phiên đang diễn ra trực tiếp`
                      : `${auctions.length} lô sưu tầm trong danh mục`}
                  </span>
                </div>
              </div>

              <CollectibleCardMotion>
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "16 / 10",
                    borderRadius: "16px",
                    overflow: "hidden",
                    border: "1px solid rgba(182, 152, 115, 0.4)",
                    boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
                  }}
                >
                  <Image
                    src={SITE_MEDIA.auctions.heroLot.src}
                    alt={SITE_MEDIA.auctions.heroLot.alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    quality={85}
                    style={{ objectFit: "cover" }}
                  />
                </div>
              </CollectibleCardMotion>
            </div>
          </EditorialReveal>
        </div>
      </section>
    </>
  );
}
