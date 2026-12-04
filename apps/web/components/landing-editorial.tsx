"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
    title: "Hype2Hand Signature Editions",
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
      "Mỗi lô đấu giá được kiểm duyệt 7 bước, công khai khuyết điểm và bước giá trực tiếp.",
    imageSrc: SITE_MEDIA.auctions.heroLot.src,
    imageAlt: SITE_MEDIA.auctions.heroLot.alt,
  },
];

interface FeaturedCollectionTeaser {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  imageSrc: string;
  imageAlt: string;
}

const FEATURED_COLLECTIONS: readonly FeaturedCollectionTeaser[] = [
  {
    id: "blindbox",
    title: "Blindbox & Art Toys",
    subtitle:
      "Hộp mù nguyên seal từ các studio thiết kế giới hạn, minh bạch tỷ lệ Secret.",
    tag: "Phiên bản Giới hạn",
    imageSrc: SITE_MEDIA.collections.blindbox.src,
    imageAlt: SITE_MEDIA.collections.blindbox.alt,
  },
  {
    id: "sneakers",
    title: "Sneakers & Streetwear",
    subtitle:
      "Những thiết kế streetwear và giày sưu tầm tuyển chọn chuẩn nguồn gốc.",
    tag: "Kiểm định Chính hãng",
    imageSrc: SITE_MEDIA.collections.sneakers.src,
    imageAlt: SITE_MEDIA.collections.sneakers.alt,
  },
  {
    id: "accessories",
    title: "Phụ kiện & Di sản",
    subtitle:
      "Vật phẩm trưng bày, máy ảnh cổ và phụ kiện sưu tầm phiên bản hiếm.",
    tag: "Bộ sưu tập Di sản",
    imageSrc: SITE_MEDIA.collections.accessories.src,
    imageAlt: SITE_MEDIA.collections.accessories.alt,
  },
];

const POLICY_QUICK_LINKS = [
  { key: "inspection", label: "Kiểm định 7 bước" },
  { key: "returns", label: "Đổi trả B2C vs C2C" },
  { key: "disputes", label: "Ký quỹ & Tranh chấp" },
  { key: "privacy", label: "Bảo mật dữ liệu" },
] as const;

export function LandingEditorial() {
  const { user, setAuthModalOpen, blindboxes, auctions } = useStore();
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
            paddingBlock: "clamp(48px, 6.5vw, 84px)",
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
                  fontSize: "clamp(40px, 5.2vw, 66px)",
                  fontWeight: 600,
                  lineHeight: 1.05,
                  letterSpacing: "-0.025em",
                  color: "var(--color-obsidian)",
                }}
              >
                <HeroLineReveal index={0}>Mở hộp Chuẩn Seal.</HeroLineReveal>
                <HeroLineReveal index={1}>
                  <span
                    style={{
                      fontStyle: "italic",
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    Đấu giá Đích thực.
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
                    : { ...MOTION_TRANSITION.editorialReveal, delay: 0.2 }
                }
                style={{
                  margin: 0,
                  maxWidth: "510px",
                  fontSize: "16px",
                  lineHeight: 1.7,
                  color: "var(--color-deep-brown)",
                }}
              >
                Triết lý sưu tầm của Hype2Hand đặt tính nguyên bản lên hàng đầu:
                tách biệt rõ ràng giữa Sàn Blindbox B2C nguyên seal minh bạch tỷ
                lệ và Sàn Đấu giá C2C kiểm định 7 bước tại Việt Nam.
              </motion.p>

              {/* Primary CTAs */}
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
                  <Link href="/blindbox" className="h2h-btn h2h-btn-obsidian">
                    Vào Sàn Blindbox
                  </Link>
                </LuxuryButtonMotion>

                <LuxuryButtonMotion>
                  <Link href="/auctions" className="h2h-btn h2h-btn-outline">
                    Vào Sàn Đấu Giá →
                  </Link>
                </LuxuryButtonMotion>

                {!user && (
                  <LuxuryButtonMotion>
                    <button
                      type="button"
                      className="h2h-btn h2h-btn-champagne"
                      onClick={() => setAuthModalOpen(true)}
                    >
                      Đăng nhập / Tham gia
                    </button>
                  </LuxuryButtonMotion>
                )}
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

            {/* Right Studio Visual */}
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

      {/* 02. Two Business Pillars: B2C E-tailer vs C2C Market Creator */}
      <section
        className="h2h-section h2h-section-ivory"
        aria-label="Hai trụ cột kinh doanh Hype2Hand"
      >
        <div className="h2h-container">
          <EditorialReveal>
            <div className="h2h-section-header">
              <div>
                <span className="h2h-eyebrow">DUAL COMMERCE ARCHITECTURE</span>
                <h2 className="h2h-section-title">Hai Trụ Cột Kinh Doanh</h2>
                <p className="h2h-section-subtitle">
                  Tách biệt rạch ròi giữa bán lẻ Blindbox trực tiếp từ kho studio
                  B2C và sàn đấu giá C2C có kiểm định giữa các nhà sưu tầm.
                </p>
              </div>
            </div>
          </EditorialReveal>

          <div className="h2h-grid-2">
            {/* Pillar 1: B2C E-tailer */}
            <EditorialReveal delay={0.04}>
              <CollectibleCardMotion>
                <article
                  className="h2h-card"
                  style={{
                    height: "100%",
                    background:
                      "linear-gradient(160deg, var(--color-ivory) 0%, var(--color-warm-cream) 100%)",
                  }}
                >
                  <div
                    className="h2h-card-body"
                    style={{ padding: "32px", gap: "14px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                      }}
                    >
                      <span className="h2h-eyebrow">B2C E-TAILER</span>
                      <span className="h2h-badge h2h-badge-new">
                        Kho Studio Hype2Hand
                      </span>
                    </div>

                    <h3
                      className="h2h-serif"
                      style={{
                        margin: 0,
                        fontSize: "28px",
                        fontWeight: 600,
                        color: "var(--color-obsidian)",
                      }}
                    >
                      Khu Blindbox Nguyên Seal
                    </h3>

                    <p
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        lineHeight: 1.7,
                        color: "var(--color-deep-brown)",
                      }}
                    >
                      Hype2Hand trực tiếp nhập khẩu, đóng gói nguyên seal nhà sản
                      xuất và vận hành kho chuẩn. Người mua xem minh bạch bảng tỷ
                      lệ ngẫu nhiên trước khi đặt hàng và mở hộp ngay sau thanh
                      toán.
                    </p>

                    <ul
                      style={{
                        margin: "4px 0 8px",
                        paddingLeft: "18px",
                        display: "grid",
                        gap: "6px",
                        fontSize: "13px",
                        color: "var(--color-taupe)",
                      }}
                    >
                      <li>100% nguyên seal B2C — nói không với cân hộp hay tráo box</li>
                      <li>Công khai tỷ lệ rơi nhân vật thường & Secret</li>
                      <li>Giữ chỗ tồn kho 30 phút và 5 phương thức thanh toán VN</li>
                    </ul>

                    <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                      <Link
                        href="/blindbox"
                        className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                      >
                        Vào Sàn Blindbox →
                      </Link>
                    </div>
                  </div>
                </article>
              </CollectibleCardMotion>
            </EditorialReveal>

            {/* Pillar 2: C2C Market Creator */}
            <EditorialReveal delay={0.1}>
              <CollectibleCardMotion>
                <article
                  className="h2h-card"
                  style={{
                    height: "100%",
                    background:
                      "linear-gradient(160deg, #1b1714 0%, var(--color-deep-brown) 100%)",
                    borderColor: "rgba(182, 152, 115, 0.4)",
                    color: "var(--color-ivory)",
                  }}
                >
                  <div
                    className="h2h-card-body"
                    style={{ padding: "32px", gap: "14px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                      }}
                    >
                      <span
                        className="h2h-eyebrow"
                        style={{ color: "var(--color-champagne)" }}
                      >
                        C2C MARKET CREATOR
                      </span>
                      <span
                        className="h2h-badge h2h-badge-limited"
                        style={{
                          color: "var(--color-champagne)",
                          borderColor: "rgba(182, 152, 115, 0.5)",
                        }}
                      >
                        Kiểm định 7 bước
                      </span>
                    </div>

                    <h3
                      className="h2h-serif"
                      style={{
                        margin: 0,
                        fontSize: "28px",
                        fontWeight: 600,
                        color: "var(--color-ivory)",
                      }}
                    >
                      Khu Đấu Giá Đồ Sưu Tầm
                    </h3>

                    <p
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        lineHeight: 1.7,
                        color: "var(--color-sand)",
                      }}
                    >
                      Sàn giao dịch C2C cho cộng đồng nhà sưu tầm. Mọi phiên đấu
                      giá đều qua Moderator tiền kiểm tình trạng, công khai
                      khuyết điểm và bảo vệ bằng cơ chế ký quỹ minh bạch.
                    </p>

                    <ul
                      style={{
                        margin: "4px 0 8px",
                        paddingLeft: "18px",
                        display: "grid",
                        gap: "6px",
                        fontSize: "13px",
                        color: "var(--color-sand)",
                      }}
                    >
                      <li>Kiểm định 7 bước & chuẩn hóa mã tình trạng vật phẩm</li>
                      <li>Đặt giá theo bước tăng tối thiểu, cập nhật trực tiếp</li>
                      <li>Ký quỹ giao dịch C2C trước khi giải ngân cho người bán</li>
                    </ul>

                    <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                      <Link
                        href="/auctions"
                        className="h2h-btn h2h-btn-champagne h2h-btn-full"
                      >
                        Vào Sàn Đấu Giá →
                      </Link>
                    </div>
                  </div>
                </article>
              </CollectibleCardMotion>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* 03. Featured Collections (3 Teaser Cards) */}
      <section
        className="h2h-section h2h-section-cream"
        aria-label="Bộ sưu tập nổi bật"
      >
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
              <Link href="/blindbox" className="h2h-btn h2h-btn-outline">
                Vào Sàn Blindbox →
              </Link>
            </div>
          </EditorialReveal>

          <div className="h2h-grid-3">
            {FEATURED_COLLECTIONS.map((item, idx) => (
              <EditorialReveal key={item.id} delay={idx * 0.08}>
                <CollectibleCardMotion>
                  <article className="h2h-card" style={{ height: "100%" }}>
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
                      <Link
                        href="/blindbox"
                        className="h2h-btn h2h-btn-ghost h2h-btn-full"
                      >
                        Khám phá danh mục →
                      </Link>
                    </div>
                  </article>
                </CollectibleCardMotion>
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 04. Dark Band — The Auction House Teaser */}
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
                  lô hàng đều qua khâu kiểm duyệt 7 bước, công khai khuyết điểm
                  và đặt giá minh bạch theo từng bước tăng.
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
                    <Link href="/auctions" className="h2h-btn h2h-btn-champagne">
                      Vào Sàn Đấu Giá →
                    </Link>
                  </LuxuryButtonMotion>
                  <span
                    style={{
                      fontSize: "13px",
                      color: "var(--color-champagne)",
                      fontWeight: 500,
                    }}
                  >
                    {liveAuctionCount > 0
                      ? `${liveAuctionCount} phiên đang diễn ra trực tiếp (${auctions.length} tổng phiên)`
                      : `${auctions.length} phiên sưu tầm trong danh mục`}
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

      {/* 05. Compact Trust & Journal Strip */}
      <section
        className="h2h-section h2h-section-ivory"
        aria-label="Kiểm định, Chính sách và Hype2Hand Journal"
      >
        <div className="h2h-container">
          <div className="h2h-grid-2">
            {/* Trust & Policies Teaser */}
            <EditorialReveal delay={0.04}>
              <div
                className="h2h-card"
                style={{
                  height: "100%",
                  background: "var(--color-warm-cream)",
                }}
              >
                <div
                  className="h2h-card-body"
                  style={{ padding: "28px", gap: "14px" }}
                >
                  <span className="h2h-eyebrow">TRUST & POLICIES</span>
                  <h2
                    className="h2h-serif"
                    style={{
                      margin: 0,
                      fontSize: "26px",
                      fontWeight: 600,
                      color: "var(--color-obsidian)",
                    }}
                  >
                    Kiểm định 7 bước & Chính sách Bảo chứng
                  </h2>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      lineHeight: 1.7,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    Minh bạch chuẩn mực vận hành cho cả 2 mô hình: quy trình
                    legit check 7 bước, đổi trả B2C vs C2C, ký quỹ tranh chấp và
                    bảo mật dữ liệu người sưu tầm.
                  </p>

                  <div className="h2h-pill-row" style={{ marginTop: "4px" }}>
                    {POLICY_QUICK_LINKS.map((item) => (
                      <Link
                        key={item.key}
                        href={`/policies?tab=${item.key}`}
                        className="h2h-pill"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>

                  <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                    <Link
                      href="/policies"
                      className="h2h-btn h2h-btn-obsidian h2h-btn-full"
                    >
                      Xem Kiểm định & Chính sách →
                    </Link>
                  </div>
                </div>
              </div>
            </EditorialReveal>

            {/* Journal Teaser */}
            <EditorialReveal delay={0.1}>
              <div className="h2h-card" style={{ height: "100%" }}>
                <div
                  className="h2h-card-body"
                  style={{ padding: "28px", gap: "14px" }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                    }}
                  >
                    <span className="h2h-eyebrow">HYPE2HAND JOURNAL</span>
                    <span className="h2h-badge h2h-badge-new">
                      05 Chuyên đề
                    </span>
                  </div>

                  <h2
                    className="h2h-serif"
                    style={{
                      margin: 0,
                      fontSize: "26px",
                      fontWeight: 600,
                      color: "var(--color-obsidian)",
                    }}
                  >
                    Tạp chí Văn hóa Sưu tầm Đương đại
                  </h2>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      lineHeight: 1.7,
                      color: "var(--color-deep-brown)",
                    }}
                  >
                    Đọc trọn bộ 5 bài chuyên đề về Legit Check Sneaker, Streetwear
                    Archive, tâm lý học Blindbox B2C, kinh tế học đấu giá C2C và
                    thanh toán số tại Việt Nam.
                  </p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      padding: "12px",
                      borderRadius: "10px",
                      background: "var(--color-warm-cream)",
                      border: "1px solid var(--color-sand)",
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        width: 68,
                        height: 52,
                        borderRadius: "8px",
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      <Image
                        src={SITE_MEDIA.journals[0].src}
                        alt={SITE_MEDIA.journals[0].alt}
                        fill
                        sizes="68px"
                        quality={75}
                        style={{ objectFit: "cover" }}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <span
                        className="h2h-eyebrow"
                        style={{ fontSize: "10px" }}
                      >
                        MỚI NHẤT · NO. 01 – NO. 05
                      </span>
                      <p
                        style={{
                          margin: "2px 0 0",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--color-obsidian)",
                        }}
                      >
                        Từ Tem Hộp UV đến Ký Quỹ Đấu Giá C2C Minh Bạch
                      </p>
                    </div>
                  </div>

                  <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                    <Link
                      href="/journal"
                      className="h2h-btn h2h-btn-outline h2h-btn-full"
                    >
                      Đọc 5 bài chuyên đề Journal →
                    </Link>
                  </div>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>
    </>
  );
}
