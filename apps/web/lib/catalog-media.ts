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
  packaging: {
    box3d: {
      src: "/images/packaging-3d.jpg",
      alt: "Hộp Blindbox Hype2Hand Re-Loved 3D nguyên seal kèm tem niêm phong",
    },
    dieline: {
      src: "/images/packaging-dieline.jpg",
      alt: "Thiết kế khuôn cắt dieline bao bì Hype2Hand Re-Loved Blindbox",
    },
  },
  categories: {
    jewelry: {
      src: "/images/cat-jewelry.jpg",
      alt: "Trang sức bạc & phụ kiện tái chế tuyển chọn",
    },
    toys: {
      src: "/images/cat-toys.jpg",
      alt: "Đồ chơi retro & mô hình sưu tầm vintage",
    },
    fashion: {
      src: "/images/cat-fashion.jpg",
      alt: "Thời trang vintage & áo khoác tuyển chọn",
    },
    leatherDenim: {
      src: "/images/cat-leather-denim.jpg",
      alt: "Túi denim patchwork & đồ da tái chế",
    },
    watches: {
      src: "/images/cat-watches.jpg",
      alt: "Đồng hồ cơ cổ điển & kính mắt vintage",
    },
    tech: {
      src: "/images/cat-tech.jpg",
      alt: "Máy ảnh phim & đồ công nghệ retro",
    },
    ceramics: {
      src: "/images/cat-ceramics.jpg",
      alt: "Gốm sứ nghệ thuật & đồ decor hoài cổ",
    },
    books: {
      src: "/images/cat-books.jpg",
      alt: "Sách cũ tuyển chọn, đĩa than LP & băng cassette",
    },
    pets: {
      src: "/images/cat-pets.jpg",
      alt: "Phụ kiện thú cưng tái chế thân thiện môi trường",
    },
    keepsake: {
      src: "/images/cat-keepsake.jpg",
      alt: "Kỷ vật Secret & quà tái sinh thủ công",
    },
  },
  collections: {
    blindbox: {
      src: "/images/packaging-3d.jpg",
      alt: "Bộ sưu tập Blindbox Đồ Cũ & Tái Chế Hype2Hand",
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
      src: "/images/packaging-3d.jpg",
      alt: "Hộp Blindbox Hype2Hand Re-Loved nguyên seal",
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
  SITE_MEDIA.packaging.box3d.src,
  SITE_MEDIA.packaging.dieline.src,
  SITE_MEDIA.categories.jewelry.src,
  SITE_MEDIA.categories.toys.src,
  SITE_MEDIA.categories.fashion.src,
  SITE_MEDIA.categories.leatherDenim.src,
  SITE_MEDIA.categories.watches.src,
  SITE_MEDIA.categories.tech.src,
  SITE_MEDIA.categories.ceramics.src,
  SITE_MEDIA.categories.books.src,
  SITE_MEDIA.categories.pets.src,
  SITE_MEDIA.categories.keepsake.src,
  SITE_MEDIA.collections.sneakers.src,
  SITE_MEDIA.collections.accessories.src,
  SITE_MEDIA.blindboxSeries.midnight.src,
  SITE_MEDIA.blindboxSeries.spring.src,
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

const CATEGORY_SLUG_MEDIA_MAP: Record<string, MediaAsset> = {
  "trang-suc-tai-che": SITE_MEDIA.categories.jewelry,
  "do-choi-retro": SITE_MEDIA.categories.toys,
  "thoi-trang-vintage": SITE_MEDIA.categories.fashion,
  "tui-denim-da-tai-che": SITE_MEDIA.categories.leatherDenim,
  "dong-ho-kinh-mat": SITE_MEDIA.categories.watches,
  "cong-nghe-retro": SITE_MEDIA.categories.tech,
  "gom-su-decor": SITE_MEDIA.categories.ceramics,
  "sach-bang-dia-cu": SITE_MEDIA.categories.books,
  "phu-kien-thu-cung-xanh": SITE_MEDIA.categories.pets,
  "ky-vat-qua-tai-sinh": SITE_MEDIA.categories.keepsake,
};

const CATEGORY_KEYWORD_RULES: Array<{
  asset: MediaAsset;
  keywords: readonly string[];
}> = [
  {
    asset: SITE_MEDIA.categories.jewelry,
    keywords: [
      "trang-suc-tai-che",
      "trang sức",
      "bạc 925",
      "bạc thái",
      "nhẫn",
      "vòng cổ",
      "hoa tai",
      "lắc tay",
      "khuy măng sét",
      "trâm cài",
      "jewelry",
      "silver",
      "ring",
      "necklace",
      "charm",
    ],
  },
  {
    asset: SITE_MEDIA.categories.tech,
    keywords: [
      "cong-nghe-retro",
      "công nghệ retro",
      "pentax",
      "game boy",
      "gba",
      "handheld",
      "console",
      "camera",
      "máy ảnh",
      "walkman",
      "discman",
      "tamagotchi",
      "polaroid",
      "ipod",
      "máy tính casio",
      "film",
      "lens",
    ],
  },
  {
    asset: SITE_MEDIA.categories.watches,
    keywords: [
      "dong-ho-kinh-mat",
      "đồng hồ",
      "kính mắt",
      "kính râm",
      "seiko",
      "ray-ban",
      "casio",
      "watch",
      "eyewear",
      "sunglasses",
    ],
  },
  {
    asset: SITE_MEDIA.categories.leatherDenim,
    keywords: [
      "tui-denim-da-tai-che",
      "denim",
      "patchwork",
      "túi",
      "da thuộc",
      "da tái chế",
      "ví da",
      "thắt lưng",
      "levi",
      "bag",
      "tote",
      "leather",
    ],
  },
  {
    asset: SITE_MEDIA.categories.toys,
    keywords: [
      "do-choi-retro",
      "đồ chơi",
      "gundam",
      "mô hình",
      "robot",
      "xe sắt",
      "tomica",
      "figure",
      "lego",
      "búp bê",
      "toy",
    ],
  },
  {
    asset: SITE_MEDIA.categories.ceramics,
    keywords: [
      "gom-su-decor",
      "gốm",
      "sứ",
      "lái thiêu",
      "bát tràng",
      "chu đậu",
      "bình hoa",
      "decor",
      "ceramic",
      "porcelain",
      "đèn dầu",
      "chân nến",
    ],
  },
  {
    asset: SITE_MEDIA.categories.books,
    keywords: [
      "sach-bang-dia-cu",
      "sách",
      "băng",
      "đĩa than",
      "đĩa lp",
      "đĩa cd",
      "băng đĩa",
      "vinyl",
      "cassette",
      "tạp chí",
      "book",
      "record",
    ],
  },
  {
    asset: SITE_MEDIA.categories.pets,
    keywords: [
      "phu-kien-thu-cung-xanh",
      "thú cưng",
      "vòng cổ thú cưng",
      "dây dắt",
      "đồ chơi chó mèo",
      "pet",
    ],
  },
  {
    asset: SITE_MEDIA.categories.keepsake,
    keywords: [
      "ky-vat-qua-tai-sinh",
      "kỷ vật",
      "quà tái sinh",
      "bùa may mắn",
      "hộp nhạc",
      "bưu thiếp",
      "tem thư",
      "secret",
      "keepsake",
    ],
  },
  {
    asset: SITE_MEDIA.categories.fashion,
    keywords: [
      "thoi-trang-vintage",
      "thời trang",
      "bomber",
      "áo khoác",
      "sơ mi",
      "jacket",
      "khăn lụa",
      "len",
      "fashion",
      "vintage",
    ],
  },
];

function matchCategoryAsset(
  categorySlug?: string | null,
  haystack?: string
): MediaAsset | null {
  const normalizedSlug = categorySlug?.trim().toLowerCase();
  if (normalizedSlug && CATEGORY_SLUG_MEDIA_MAP[normalizedSlug]) {
    return CATEGORY_SLUG_MEDIA_MAP[normalizedSlug];
  }
  const text = normalizeText([normalizedSlug, haystack]);
  if (!text) return null;

  for (const [slug, asset] of Object.entries(CATEGORY_SLUG_MEDIA_MAP)) {
    if (text.includes(slug)) {
      return asset;
    }
  }
  for (const rule of CATEGORY_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return rule.asset;
    }
  }
  return null;
}

export function resolveBlindboxMedia(input: {
  slug?: string | null;
  title?: string | null;
  seriesName?: string | null;
  description?: string | null;
  categorySlug?: string | null;
  categoryName?: string | null;
}): ProductMediaSet {
  const titleLabel = input.title?.trim() || "Hype2Hand Blindbox";
  const haystack = normalizeText([
    input.categorySlug,
    input.categoryName,
    input.slug,
    input.title,
    input.seriesName,
    input.description,
  ]);

  const matchedCategory = matchCategoryAsset(input.categorySlug, haystack);
  if (matchedCategory) {
    const primary: MediaAsset = {
      src: matchedCategory.src,
      alt: titleLabel,
    };
    const secondary: MediaAsset = SITE_MEDIA.packaging.box3d;
    return {
      primary,
      secondary,
      gallery: [primary, secondary, SITE_MEDIA.packaging.dieline],
    };
  }

  const fallbackPrimary: MediaAsset = {
    src: SITE_MEDIA.packaging.box3d.src,
    alt: titleLabel,
  };
  return {
    primary: fallbackPrimary,
    secondary: SITE_MEDIA.packaging.dieline,
    gallery: [fallbackPrimary, SITE_MEDIA.packaging.dieline],
  };
}

export function resolveAuctionMedia(input: {
  title?: string | null;
  description?: string | null;
  conditionCode?: string | null;
  includedItems?: string | null;
  categorySlug?: string | null;
}): ProductMediaSet {
  const haystack = normalizeText([
    input.categorySlug,
    input.title,
    input.description,
    input.conditionCode,
    input.includedItems,
  ]);
  const titleLabel = input.title?.trim() || "Phiên đấu giá Hype2Hand";

  const matchedCategory = matchCategoryAsset(input.categorySlug, haystack);
  if (matchedCategory) {
    const primary: MediaAsset = {
      src: matchedCategory.src,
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
  const matched = matchCategoryAsset(slugOrName, slugOrName);
  if (matched) return matched;

  const key = slugOrName.toLowerCase();
  if (key.includes("sneaker")) return SITE_MEDIA.collections.sneakers;
  if (key.includes("accessor")) return SITE_MEDIA.collections.accessories;
  if (key.includes("collectible") || key.includes("sưu tầm") || key.includes("auction")) {
    return SITE_MEDIA.auctions.heroLot;
  }
  return SITE_MEDIA.packaging.box3d;
}

export function getJournalMedia(index: number): MediaAsset {
  const normalized =
    ((index % SITE_MEDIA.journals.length) + SITE_MEDIA.journals.length) %
    SITE_MEDIA.journals.length;
  return SITE_MEDIA.journals[normalized];
}
