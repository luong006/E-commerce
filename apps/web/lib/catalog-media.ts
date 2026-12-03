/**
 * Hype2Hand Curated Media Mapping
 * Maps backend Blindbox slugs/series, Auction lots, and Categories (which do not
 * currently include image URLs in the API response) to static studio assets
 * in `apps/web/public/images/`.
 */

export interface MediaAsset {
  src: string;
  alt: string;
}

export interface ProductMediaSet {
  primary: MediaAsset;
  secondary?: MediaAsset;
  gallery: MediaAsset[];
}

export const SITE_MEDIA = {
  heroEditorial: {
    src: "/images/hero-editorial.png",
    alt: "Vật phẩm sưu tầm Hype2Hand trên nền studio kem ấm sang trọng",
  },
  collections: {
    blindbox: {
      src: "/images/collection-blindbox.png",
      alt: "Bộ sưu tập Blindbox & Designer Toys tuyển chọn",
    },
    sneakers: {
      src: "/images/collection-sneakers.png",
      alt: "Bộ sưu tập Sneakers giới hạn tại Hype2Hand",
    },
    accessories: {
      src: "/images/collection-accessories.png",
      alt: "Bộ sưu tập phụ kiện và đồ sưu tầm cao cấp",
    },
  },
  blindboxSeries: {
    midnight: {
      src: "/images/blindbox-midnight.png",
      alt: "Midnight Collection Blindbox Series",
    },
    spring: {
      src: "/images/blindbox-spring.png",
      alt: "Spring Garden Blindbox Series",
    },
    unboxGlow: {
      src: "/images/blindbox-unbox-glow.png",
      alt: "Hộp Blindbox phát sáng mở hé khi unbox",
    },
  },
  auctions: {
    heroLot: {
      src: "/images/auction-hero-lot.png",
      alt: "Phiên đấu giá di sản tại Hype2Hand Auction House",
    },
    handheld: {
      src: "/images/auction-handheld.png",
      alt: "Máy chơi game cầm tay retro phiên bản sưu tầm",
    },
    camera: {
      src: "/images/auction-camera.png",
      alt: "Máy ảnh phim cổ điển sưu tầm",
    },
  },
  journals: [
    {
      src: "/images/journal-1.png",
      alt: "Bài viết tạp chí sưu tầm Hype2Hand số 01",
    },
    {
      src: "/images/journal-2.png",
      alt: "Bài viết tạp chí sưu tầm Hype2Hand số 02",
    },
    {
      src: "/images/journal-3.png",
      alt: "Bài viết tạp chí sưu tầm Hype2Hand số 03",
    },
    {
      src: "/images/journal-4.png",
      alt: "Bài viết tạp chí sưu tầm Hype2Hand số 04",
    },
    {
      src: "/images/journal-5.png",
      alt: "Bài viết tạp chí sưu tầm Hype2Hand số 05",
    },
  ],
} as const;

export const ALL_CATALOG_IMAGE_PATHS: readonly string[] = [
  SITE_MEDIA.heroEditorial.src,
  SITE_MEDIA.collections.blindbox.src,
  SITE_MEDIA.collections.sneakers.src,
  SITE_MEDIA.collections.accessories.src,
  SITE_MEDIA.blindboxSeries.midnight.src,
  SITE_MEDIA.blindboxSeries.spring.src,
  SITE_MEDIA.blindboxSeries.unboxGlow.src,
  SITE_MEDIA.auctions.heroLot.src,
  SITE_MEDIA.auctions.handheld.src,
  SITE_MEDIA.auctions.camera.src,
  ...SITE_MEDIA.journals.map((item) => item.src),
];

function normalizeText(parts: Array<string | null | undefined>): string {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .toLowerCase();
}

export function resolveBlindboxMedia(input: {
  slug?: string | null;
  title?: string | null;
  seriesName?: string | null;
  description?: string | null;
}): ProductMediaSet {
  const haystack = normalizeText([
    input.slug,
    input.title,
    input.seriesName,
    input.description,
  ]);
  const titleLabel = input.title?.trim() || "Hype2Hand Blindbox";

  if (haystack.includes("midnight") || haystack.includes("đêm")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.blindboxSeries.midnight.src,
      alt: titleLabel,
    };
    const secondary: MediaAsset = {
      src: SITE_MEDIA.blindboxSeries.unboxGlow.src,
      alt: `${titleLabel} — Khoảnh khắc mở hộp`,
    };
    return {
      primary,
      secondary,
      gallery: [primary, secondary, SITE_MEDIA.collections.blindbox],
    };
  }

  if (haystack.includes("spring") || haystack.includes("garden") || haystack.includes("xuân")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.blindboxSeries.spring.src,
      alt: titleLabel,
    };
    const secondary: MediaAsset = {
      src: SITE_MEDIA.blindboxSeries.unboxGlow.src,
      alt: `${titleLabel} — Khoảnh khắc mở hộp`,
    };
    return {
      primary,
      secondary,
      gallery: [primary, secondary, SITE_MEDIA.collections.blindbox],
    };
  }

  if (haystack.includes("sneaker") || haystack.includes("giày")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.collections.sneakers.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.blindboxSeries.unboxGlow,
      gallery: [primary, SITE_MEDIA.blindboxSeries.unboxGlow],
    };
  }

  if (haystack.includes("accessor") || haystack.includes("phụ kiện")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.collections.accessories.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.blindboxSeries.unboxGlow,
      gallery: [primary, SITE_MEDIA.blindboxSeries.unboxGlow],
    };
  }

  const primary: MediaAsset = {
    src: SITE_MEDIA.collections.blindbox.src,
    alt: titleLabel,
  };
  return {
    primary,
    secondary: SITE_MEDIA.blindboxSeries.unboxGlow,
    gallery: [primary, SITE_MEDIA.blindboxSeries.unboxGlow],
  };
}

export function resolveAuctionMedia(input: {
  title?: string | null;
  description?: string | null;
  conditionCode?: string | null;
  includedItems?: string | null;
}): ProductMediaSet {
  const haystack = normalizeText([
    input.title,
    input.description,
    input.conditionCode,
    input.includedItems,
  ]);
  const titleLabel = input.title?.trim() || "Phiên đấu giá Hype2Hand";

  if (
    haystack.includes("handheld") ||
    haystack.includes("console") ||
    haystack.includes("game") ||
    haystack.includes("retro")
  ) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.auctions.handheld.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.auctions.heroLot,
      gallery: [primary, SITE_MEDIA.auctions.heroLot],
    };
  }

  if (
    haystack.includes("camera") ||
    haystack.includes("máy ảnh") ||
    haystack.includes("lens") ||
    haystack.includes("film")
  ) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.auctions.camera.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.auctions.heroLot,
      gallery: [primary, SITE_MEDIA.auctions.heroLot],
    };
  }

  if (haystack.includes("sneaker") || haystack.includes("giày")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.collections.sneakers.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.auctions.heroLot,
      gallery: [primary, SITE_MEDIA.auctions.heroLot],
    };
  }

  if (haystack.includes("blindbox") || haystack.includes("figure") || haystack.includes("toy")) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.collections.blindbox.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.auctions.heroLot,
      gallery: [primary, SITE_MEDIA.auctions.heroLot],
    };
  }

  if (
    haystack.includes("accessor") ||
    haystack.includes("watch") ||
    haystack.includes("phụ kiện") ||
    haystack.includes("đồng hồ")
  ) {
    const primary: MediaAsset = {
      src: SITE_MEDIA.collections.accessories.src,
      alt: titleLabel,
    };
    return {
      primary,
      secondary: SITE_MEDIA.auctions.heroLot,
      gallery: [primary, SITE_MEDIA.auctions.heroLot],
    };
  }

  const primary: MediaAsset = {
    src: SITE_MEDIA.auctions.heroLot.src,
    alt: titleLabel,
  };
  return {
    primary,
    gallery: [primary],
  };
}

export function resolveCategoryMedia(slugOrName: string): MediaAsset {
  const key = slugOrName.toLowerCase();
  if (key.includes("blindbox")) return SITE_MEDIA.collections.blindbox;
  if (key.includes("sneaker")) return SITE_MEDIA.collections.sneakers;
  if (key.includes("accessor")) return SITE_MEDIA.collections.accessories;
  if (key.includes("collectible") || key.includes("sưu tầm") || key.includes("auction")) {
    return SITE_MEDIA.auctions.heroLot;
  }
  return SITE_MEDIA.heroEditorial;
}

export function getJournalMedia(index: number): MediaAsset {
  const normalized =
    ((index % SITE_MEDIA.journals.length) + SITE_MEDIA.journals.length) %
    SITE_MEDIA.journals.length;
  return SITE_MEDIA.journals[normalized];
}
