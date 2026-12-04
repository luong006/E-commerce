"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useStore } from "@/components/store-context";
import { useShoppingStore } from "@/components/shopping-store";
import { listShoppingCategories, listShoppingProducts, formatVnd } from "@/lib/api";
import type { RecommerceProduct, ShoppingCategory } from "@/lib/types";

const QUICK_CATEGORIES = [
  { slug: "thoi-trang-vintage", label: "Thời trang", mark: "01" },
  { slug: "tui-denim-da-tai-che", label: "Túi & phụ kiện", mark: "02" },
  { slug: "do-choi-retro", label: "Đồ chơi", mark: "03" },
  { slug: "trang-suc-tai-che", label: "Trang sức", mark: "04" },
  { slug: "cong-nghe-retro", label: "Công nghệ", mark: "05" },
  { slug: "dong-ho-kinh-mat", label: "Đồng hồ & kính", mark: "06" },
  { slug: "gom-su-decor", label: "Nhà & decor", mark: "07" },
  { slug: "sach-bang-dia-cu", label: "Sách & đĩa", mark: "08" },
  { slug: "phu-kien-thu-cung-xanh", label: "Thú cưng", mark: "09" },
  { slug: "ky-vat-qua-tai-sinh", label: "Kỷ vật", mark: "10" },
];

export function ShoppingSection() {
  const { notify } = useStore();
  const { count, openDrawer, addProduct } = useShoppingStore();
  const [categories, setCategories] = useState<ShoppingCategory[]>([]);
  const [products, setProducts] = useState<RecommerceProduct[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedLabel = useMemo(() => categories.find((item) => item.slug === category)?.name, [categories, category]);

  async function loadCatalog(filters?: { category?: string; search?: string; min_price?: number; max_price?: number }) {
    setLoading(true);
    try {
      const [categoryResult, productResult] = await Promise.all([
        listShoppingCategories(),
        listShoppingProducts({ ...filters, limit: 100, offset: 0 }),
      ]);
      setCategories(categoryResult.items);
      setProducts(productResult.items);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được catalog Mua sắm.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => { void loadCatalog(); });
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
  }

  return (
    <div className="shopping-page">
      <section className="shopping-campaign h2h-container">
        <div className="shopping-campaign-main">
          <span className="shopping-campaign-kicker">H2H MUA SẮM · RE-LOVED MARKET</span>
          <h1>Đồ cũ tốt,<br /><em>vòng đời mới.</em></h1>
          <p>Đồ đã qua sử dụng và vật liệu tái chế, được mô tả tình trạng rõ ràng trước khi bạn chọn.</p>
          <a className="h2h-btn h2h-btn-obsidian" href="#shopping-products">Khám phá sản phẩm ↓</a>
        </div>
        <div className="shopping-campaign-visual" aria-label="Bộ sưu tập đồ sưu tầm tái sinh">
          <img src="/images/hero-editorial.png" alt="Vật phẩm được tuyển chọn tại Hype2Hand" />
          <span className="shopping-campaign-seal">CURATED<br />SECOND LIFE</span>
          <div className="shopping-campaign-caption"><span>01 / RE-LOVED EDIT</span><strong>Selected with care</strong></div>
        </div>
        <div className="shopping-campaign-side">
          <div><span>01</span><strong>Tình trạng được công khai</strong><small>Khuyết điểm, phụ kiện và mức độ mới.</small></div>
          <div><span>02</span><strong>Người bán có hồ sơ</strong><small>Thông tin sản phẩm tách biệt theo từng shop.</small></div>
        </div>
      </section>

      <section className="shopping-benefits h2h-container" aria-label="Cam kết mua sắm">
        <div><span>01</span><b>Đã qua sử dụng</b><small>Mô tả tình trạng cụ thể</small></div>
        <div><span>02</span><b>Tái sử dụng</b><small>Ưu tiên món đồ còn giá trị</small></div>
        <div><span>03</span><b>Thanh toán rõ ràng</b><small>COD hoặc chuyển khoản demo</small></div>
        <button type="button" className="shopping-open-cart" onClick={openDrawer} aria-label={`Mở giỏ Mua sắm, ${count} món`}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 4h2l2.4 11.5a2 2 0 0 0 2 1.5h8.8a2 2 0 0 0 1.9-1.4L22 9H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg>
          <span>Giỏ hàng</span><strong>{count}</strong>
        </button>
      </section>

      <section className="shopping-category-section h2h-container">
        <div className="shopping-section-heading"><div><span className="h2h-eyebrow">BROWSE BY CATEGORY</span><h2>Danh mục</h2></div><span>{categories.length} nhóm đang mở</span></div>
        <div className="shopping-category-grid">
          {QUICK_CATEGORIES.map((item) => {
            const active = category === item.slug;
            const matched = categories.find((candidate) => candidate.slug === item.slug);
            return <button type="button" className={active ? "shopping-category-tile active" : "shopping-category-tile"} key={item.slug} onClick={() => chooseCategory(active ? "" : item.slug)}>
              <span className="shopping-category-number">{item.mark}</span><strong>{item.label}</strong><small>{matched?.product_count ?? 0} món</small>
            </button>;
          })}
        </div>
      </section>

      <section id="shopping-products" className="shopping-products-section">
        <div className="h2h-container">
          <div className="shopping-section-heading shopping-product-heading"><div><span className="h2h-eyebrow">FOUND, RESTORED, RE-LOVED</span><h2>{selectedLabel ?? "Tìm kiếm hàng đầu"}</h2></div><span>{products.length} sản phẩm</span></div>
          <form className="shopping-filter-bar" onSubmit={submitFilters}>
            <label className="shopping-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm quần áo, đồ chơi, phụ kiện..." /></label>
            <label><span>Giá từ</span><input inputMode="numeric" value={minimum} onChange={(event) => setMinimum(event.target.value)} placeholder="0" /></label>
            <label><span>Đến</span><input inputMode="numeric" value={maximum} onChange={(event) => setMaximum(event.target.value)} placeholder="Không giới hạn" /></label>
            <button type="submit" className="h2h-btn h2h-btn-obsidian">Lọc</button>
            <button type="button" className="shopping-reset" onClick={() => { setCategory(""); setQuery(""); setMinimum(""); setMaximum(""); void loadCatalog(); }}>Xóa lọc</button>
          </form>
          {error ? <div className="shopping-empty-state">{error}</div> : loading ? <div className="shopping-loading">Đang tuyển chọn sản phẩm...</div> : products.length === 0 ? <div className="shopping-empty-state">Chưa có sản phẩm phù hợp. Hãy thử đổi danh mục hoặc khoảng giá.</div> : (
            <div className="shopping-product-grid">
              {products.map((product) => <ShoppingProductCard key={product.id} product={product} onAdd={() => void addProduct(product.id)} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ShoppingProductCard({ product, onAdd }: { product: RecommerceProduct; onAdd: () => void }) {
  const image = product.images[0];
  return <article className="shopping-product-card">
    <Link href={`/shopping/${product.id}`} className="shopping-product-image">
      <img src={image?.url ?? "/images/collection-accessories.png"} alt={image?.alt ?? product.title} loading="lazy" />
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
