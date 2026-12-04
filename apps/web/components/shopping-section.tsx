"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store-context";
import { useShoppingStore } from "@/components/shopping-store";
import { listShoppingCategories, listShoppingProducts, formatVnd } from "@/lib/api";
import type { RecommerceProduct, ShoppingCategory } from "@/lib/types";

const QUICK_CATEGORIES = [
  { slug: "thoi-trang-vintage", label: "Thời trang", mark: "01", image: "/images/cat-fashion.jpg" },
  { slug: "tui-denim-da-tai-che", label: "Túi & phụ kiện", mark: "02", image: "/images/cat-leather-denim.jpg" },
  { slug: "do-choi-retro", label: "Đồ chơi", mark: "03", image: "/images/cat-toys.jpg" },
  { slug: "trang-suc-tai-che", label: "Trang sức", mark: "04", image: "/images/cat-jewelry.jpg" },
  { slug: "cong-nghe-retro", label: "Công nghệ", mark: "05", image: "/images/cat-tech.jpg" },
  { slug: "dong-ho-kinh-mat", label: "Đồng hồ & kính", mark: "06", image: "/images/cat-watches.jpg" },
  { slug: "gom-su-decor", label: "Nhà & decor", mark: "07", image: "/images/cat-ceramics.jpg" },
  { slug: "sach-bang-dia-cu", label: "Sách & đĩa", mark: "08", image: "/images/cat-books.jpg" },
  { slug: "phu-kien-thu-cung-xanh", label: "Thú cưng", mark: "09", image: "/images/cat-pets.jpg" },
  { slug: "ky-vat-qua-tai-sinh", label: "Kỷ vật", mark: "10", image: "/images/cat-keepsake.jpg" },
];

export function ShoppingSection() {
  const { notify } = useStore();
  const { count, addProduct } = useShoppingStore();
  const [categories, setCategories] = useState<ShoppingCategory[]>([]);
  const [products, setProducts] = useState<RecommerceProduct[]>([]);
  const [popularProducts, setPopularProducts] = useState<RecommerceProduct[]>([]);
  const [newestProducts, setNewestProducts] = useState<RecommerceProduct[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedLabel = useMemo(() => categories.find((item) => item.slug === category)?.name, [categories, category]);
  const hasRatedProducts = popularProducts.some((product) => product.review_count > 0);
  async function loadCatalog(filters?: { category?: string; search?: string; min_price?: number; max_price?: number }, includeRails = false) {
    setLoading(true);
    try {
      const [categoryResult, productResult] = await Promise.all([
        listShoppingCategories(),
        listShoppingProducts({ ...filters, sort: "newest", limit: 100, offset: 0 }),
      ]);
      let catalogItems = productResult.items;
      if (productResult.total > catalogItems.length) {
        const nextPage = await listShoppingProducts({ ...filters, sort: "newest", limit: 100, offset: 100 });
        catalogItems = [...catalogItems, ...nextPage.items];
      }
      setCategories(categoryResult.items);
      setProducts(catalogItems);
      if (includeRails) {
        const [ratingResult, latestResult] = await Promise.all([
          listShoppingProducts({ sort: "rating", limit: 6, offset: 0 }),
          listShoppingProducts({ sort: "newest", limit: 6, offset: 0 }),
        ]);
        setPopularProducts(ratingResult.items);
        setNewestProducts(latestResult.items);
      }
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được catalog Mua sắm.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => { void loadCatalog(undefined, true); });
  }, []);

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const min = minimum.trim() ? Number(minimum) : undefined;
    const max = maximum.trim() ? Number(maximum) : undefined;
    if ((min !== undefined && (!Number.isFinite(min) || min < 0)) || (max !== undefined && (!Number.isFinite(max) || max < 0)) || (min !== undefined && max !== undefined && min > max)) {
      notify("error", "Khoảng giá chưa hợp lệ.");
      return;
    }
    void loadCatalog({ category: category || undefined, search: query.trim() || undefined, min_price: min, max_price: max });
  }

  function chooseCategory(slug: string) {
    setCategory(slug);
    void loadCatalog({ category: slug || undefined, search: query.trim() || undefined });
    document.getElementById("shopping-products")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="shopping-page">
      <section className="shopping-campaign h2h-container">
        <div className="shopping-campaign-main">
          <div className="shopping-campaign-copy">
            <span className="shopping-campaign-kicker">H2H MUA SẮM · RE-LOVED MARKET</span>
            <h1>Món đồ cũ,<br /><em>chặng đời mới.</em></h1>
            <p>Đồ đã qua sử dụng và vật liệu tái chế, tình trạng và khuyết điểm được công khai trước khi bạn chọn.</p>
            <a className="h2h-btn h2h-btn-obsidian" href="#shopping-products">Khám phá sản phẩm</a>
          </div>
          <div className="shopping-campaign-visual" aria-label="Bộ sưu tập đồ tái sử dụng Hype2Hand">
            <Image src="/images/cat-fashion.jpg" alt="Thời trang đã qua sử dụng được tuyển chọn" fill priority sizes="(max-width: 760px) 100vw, 52vw" />
            <span className="shopping-campaign-seal">H2H<br />RE-LOVED</span>
            <div className="shopping-campaign-caption"><span>SECOND LIFE EDITION</span><strong>Chọn món đáng giữ lại</strong></div>
          </div>
        </div>
        <div className="shopping-campaign-side">
          <Link href="#shopping-products" className="shopping-promo-tile shopping-promo-fashion">
            <Image src="/images/collection-sneakers.png" alt="Thời trang secondhand được tuyển chọn" fill sizes="(max-width: 760px) 100vw, 24vw" />
            <span>THỜI TRANG 2HAND</span><strong>Tìm món hợp gu</strong>
          </Link>
          <Link href="#shopping-categories" className="shopping-promo-tile shopping-promo-reuse">
            <Image src="/images/collection-accessories.png" alt="Phụ kiện tái sử dụng" fill sizes="(max-width: 760px) 100vw, 24vw" />
            <span>TÁI SỬ DỤNG · TÁI SINH</span><strong>Khám phá danh mục</strong>
          </Link>
        </div>
      </section>

      <section className="shopping-shortcuts h2h-container" aria-label="Lối tắt mua sắm">
        <a href="#shopping-categories"><span className="shopping-shortcut-mark">01</span><strong>Danh mục đồ cũ</strong><small>Tìm theo nhóm sản phẩm</small></a>
        <a href="#shopping-products"><span className="shopping-shortcut-mark">02</span><strong>Hàng mới lên kệ</strong><small>Món đồ đang có sẵn</small></a>
        <a href="#shopping-products"><span className="shopping-shortcut-mark">03</span><strong>Đồ tái sinh</strong><small>Vật liệu được dùng lại</small></a>
        <Link href="/shopping/cart" className="shopping-shortcut-cart" aria-label={`Mở giỏ Mua sắm, ${count} món`}>
          <span className="shopping-shortcut-mark">04</span><strong>Giỏ hàng</strong><small>{count} món · xem tổng tiền</small>
        </Link>
      </section>

      <section id="shopping-categories" className="shopping-category-section h2h-container">
        <div className="shopping-section-heading"><div><span className="h2h-eyebrow">BROWSE BY CATEGORY</span><h2>Danh mục sản phẩm</h2></div><span>{categories.length ? `${categories.length} nhóm đang mở` : "Đang cập nhật catalog"}</span></div>
        <div className="shopping-category-grid">
          {QUICK_CATEGORIES.map((item) => {
            const active = category === item.slug;
            const matched = categories.find((candidate) => candidate.slug === item.slug);
            return <button type="button" className={active ? "shopping-category-tile active" : "shopping-category-tile"} key={item.slug} onClick={() => chooseCategory(active ? "" : item.slug)}>
              <Image src={item.image} alt="" width={64} height={64} sizes="64px" />
              <strong>{item.label}</strong><small>{matched ? `${matched.product_count} món` : "Đang cập nhật"}</small>
            </button>;
          })}
        </div>
      </section>

      {newestProducts.length > 0 ? <ShoppingProductRail title="Mới lên kệ" eyebrow="JUST ARRIVED · RE-LOVED FINDS" products={newestProducts} onAdd={addProduct} /> : null}

      <section className="shopping-curated-band h2h-container">
        <div className="shopping-curated-image"><Image src="/images/cat-leather-denim.jpg" alt="Chất liệu được tái sử dụng thành sản phẩm mới" fill sizes="(max-width: 760px) 100vw, 40vw" /></div>
        <div><span className="h2h-eyebrow">H2H RE-LOVED EDIT</span><h2>Tìm đồ có câu chuyện,<br />chọn vòng đời tiếp theo.</h2><p>Mỗi sản phẩm cần có tình trạng, khuyết điểm và phụ kiện đi kèm được mô tả rõ ràng.</p><a href="#shopping-products" className="shopping-inline-link">Xem các món đang có <span aria-hidden="true">→</span></a></div>
      </section>

      <section className="shopping-trust-strip h2h-container" aria-label="Thông tin mua sắm Hype2Hand">
        <Link href="/shopping"><strong>H2H RE-LOVED</strong><span>Gian hàng đồ cũ tuyển chọn</span></Link>
        <div><b>Đã qua sử dụng</b><span>Tình trạng và khuyết điểm công khai</span></div>
        <div><b>Tái sử dụng</b><span>Vật phẩm tìm vòng đời tiếp theo</span></div>
        <div><b>Thanh toán rõ ràng</b><span>COD thu khi giao · chuyển khoản demo</span></div>
      </section>

      {popularProducts.length > 0 ? <ShoppingProductRail title={hasRatedProducts ? "Được đánh giá cao" : "Khám phá thêm"} eyebrow={hasRatedProducts ? "RATING SORT · VERIFIED REVIEWS" : "MORE RE-LOVED FINDS"} products={popularProducts} onAdd={addProduct} /> : null}

      <section id="shopping-products" className="shopping-products-section">
        <div className="h2h-container">
          <div className="shopping-section-heading shopping-product-heading shopping-recommend-heading"><div><span className="h2h-eyebrow">FOUND, RESTORED, RE-LOVED</span><h2>{selectedLabel ?? "Gợi ý hôm nay"}</h2></div><span>{loading ? "Đang tải" : `${products.length} sản phẩm`}</span></div>
          <form className="shopping-filter-bar" onSubmit={submitFilters}>
            <label className="shopping-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm quần áo, đồ chơi, phụ kiện..." /></label>
            <label><span>Giá từ</span><input inputMode="numeric" value={minimum} onChange={(event) => setMinimum(event.target.value)} placeholder="0" /></label>
            <label><span>Đến</span><input inputMode="numeric" value={maximum} onChange={(event) => setMaximum(event.target.value)} placeholder="Không giới hạn" /></label>
            <button type="submit" className="h2h-btn h2h-btn-obsidian">Lọc</button>
            <button type="button" className="shopping-reset" onClick={() => { setCategory(""); setQuery(""); setMinimum(""); setMaximum(""); void loadCatalog(); }}>Xóa lọc</button>
          </form>
          {error ? <div className="shopping-empty-state shopping-catalog-error"><strong>Chưa kết nối được catalog Mua sắm</strong><p>{error}</p><small>Danh mục và sản phẩm sẽ hiển thị sau khi API cửa hàng sẵn sàng.</small></div> : loading ? <div className="shopping-loading">Đang tải sản phẩm...</div> : products.length === 0 ? <div className="shopping-empty-state">Chưa có sản phẩm phù hợp. Hãy thử đổi danh mục hoặc khoảng giá.</div> : (
            <div className="shopping-product-grid">
              {products.map((product) => <ShoppingProductCard key={product.id} product={product} onAdd={() => void addProduct(product.id)} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ShoppingProductRail({ title, eyebrow, products, onAdd }: {
  title: string;
  eyebrow: string;
  products: RecommerceProduct[];
  onAdd: (productId: string) => Promise<void>;
}) {
  return (
    <section className="shopping-rail-section h2h-container">
      <div className="shopping-section-heading"><div><span className="h2h-eyebrow">{eyebrow}</span><h2>{title}</h2></div><a href="#shopping-products" className="shopping-inline-link">Xem tất cả <span aria-hidden="true">→</span></a></div>
      <div className="shopping-product-rail">
        {products.map((product) => <ShoppingRailCard key={product.id} product={product} onAdd={() => void onAdd(product.id)} />)}
      </div>
    </section>
  );
}

function ShoppingRailCard({ product, onAdd }: { product: RecommerceProduct; onAdd: () => void }) {
  const image = product.images[0];
  return (
    <article className="shopping-rail-card">
      <Link href={`/shopping/${product.id}`} className="shopping-rail-image">
        <Image src={image?.url ?? "/images/collection-accessories.png"} alt={image?.alt ?? product.title} fill sizes="(max-width: 760px) 43vw, 18vw" unoptimized />
        <span>{product.condition_code.replaceAll("_", " ")}</span>
      </Link>
      <div className="shopping-rail-copy"><small>{product.category_name ?? "Re-loved"}</small><Link href={`/shopping/${product.id}`}><strong>{product.title}</strong></Link><span className="shopping-rail-rating"><b aria-label={`${product.rating_average.toFixed(1)} trên 5 sao`}>★ {product.rating_average.toFixed(1)}</b><small>{product.review_count ? `${product.review_count} đánh giá` : "Chưa có đánh giá"}</small></span><b>{formatVnd(product.price_minor)}</b><button type="button" onClick={onAdd}>Thêm vào giỏ</button></div>
    </article>
  );
}

function ShoppingProductCard({ product, onAdd }: { product: RecommerceProduct; onAdd: () => void }) {
  const image = product.images[0];
  return <article className="shopping-product-card">
    <Link href={`/shopping/${product.id}`} className="shopping-product-image">
      <Image src={image?.url ?? "/images/collection-accessories.png"} alt={image?.alt ?? product.title} fill sizes="(max-width: 760px) 50vw, 20vw" unoptimized />
      <span className="shopping-condition-tag">{product.condition_code.replaceAll("_", " ")}</span>
    </Link>
    <div className="shopping-product-card-copy">
      <span className="shopping-product-category">{product.category_name ?? "Re-loved"}</span>
      <Link href={`/shopping/${product.id}`}><h3>{product.title}</h3></Link>
      <div className="shopping-product-rating"><span aria-label={`${product.rating_average} trên 5 sao`}>★</span> {product.rating_average.toFixed(1)} <small>({product.review_count})</small></div>
      <div className="shopping-product-card-bottom"><strong>{formatVnd(product.price_minor)}</strong><button type="button" onClick={onAdd} aria-label={`Thêm ${product.title} vào giỏ`}>+ Giỏ</button></div>
    </div>
  </article>;
}
