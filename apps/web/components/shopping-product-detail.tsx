"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useStore } from "@/components/store-context";
import { useShoppingStore } from "@/components/shopping-store";
import { createShoppingReview, formatVnd, getShoppingProduct, listShoppingProductReviews } from "@/lib/api";
import type { RecommerceProduct } from "@/lib/types";

export function ShoppingProductDetail({ productId }: { productId: string }) {
  const { user, token, setAuthModalOpen, notify } = useStore();
  const { addProduct, openDrawer } = useShoppingStore();
  const [product, setProduct] = useState<RecommerceProduct | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [stars, setStars] = useState(5);
  const [reviewFilter, setReviewFilter] = useState(0);
  const [filteredReviews, setFilteredReviews] = useState<RecommerceProduct["reviews"] | null>(null);
  const [reviewFilterLoading, setReviewFilterLoading] = useState(false);
  const [reviewCountsFromApi, setReviewCountsFromApi] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
    });
    getShoppingProduct(productId).then((result) => {
      if (active) setProduct(result);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Không tải được sản phẩm.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId]);

  if (loading) return <div className="shopping-detail-loading h2h-container">Đang tải chi tiết sản phẩm...</div>;
  if (!product) return <div className="shopping-detail-loading h2h-container">{error ?? "Không tìm thấy sản phẩm."}<p><Link href="/shopping">← Trở lại Mua sắm</Link></p></div>;

  const selectedImage = product.images[activeImage]?.url ?? "/images/collection-accessories.png";
  const reviews = product.reviews ?? [];
  const visibleReviews = filteredReviews ?? reviews;
  const reviewCounts = [5, 4, 3, 2, 1].map((value) => ({ stars: value, count: reviewCountsFromApi[String(value)] ?? product.rating_counts?.[String(value)] ?? reviews.filter((review) => review.stars === value).length }));
  const stock = product.available_quantity;

  async function filterReviews(starsFilter: number) {
    setReviewFilter(starsFilter);
    setReviewFilterLoading(true);
    try {
      const response = await listShoppingProductReviews(productId, { stars: starsFilter || undefined, limit: 100 });
      setFilteredReviews(response.items);
      setReviewCountsFromApi(response.star_counts);
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Không thể tải đánh giá.");
    } finally {
      setReviewFilterLoading(false);
    }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }
    setReviewLoading(true);
    try {
      await createShoppingReview(token, productId, { stars, comment });
      const refreshed = await getShoppingProduct(productId);
      setProduct(refreshed);
      setFilteredReviews(null);
      setReviewFilter(0);
      setReviewCountsFromApi({});
      setComment("");
      notify("success", "Đánh giá của bạn đã được đăng.");
    } catch (reason) {
      notify("error", reason instanceof Error ? reason.message : "Chỉ người đã mua sản phẩm mới có thể đánh giá.");
    } finally {
      setReviewLoading(false);
    }
  }

  return (
    <div className="shopping-detail-page">
      <nav className="shopping-breadcrumb h2h-container" aria-label="Breadcrumb"><Link href="/">Trang chủ</Link><span>/</span><Link href="/shopping">Mua sắm</Link><span>/</span><span>{product.category_name}</span><span>/</span><strong>{product.title}</strong></nav>
      <section className="shopping-product-detail h2h-container">
        <div className="shopping-gallery">
          <div className="shopping-gallery-main"><Image src={selectedImage} alt={product.images[activeImage]?.alt ?? product.title} fill priority sizes="(max-width: 760px) 100vw, 48vw" unoptimized /></div>
          <div className="shopping-gallery-thumbs">{product.images.map((image, index) => <button key={`${image.url}-${index}`} className={index === activeImage ? "selected" : ""} onClick={() => setActiveImage(index)} aria-label={`Xem ảnh ${index + 1}`}><Image src={image.url} alt={image.alt ?? `${product.title} ${index + 1}`} width={68} height={62} unoptimized /></button>)}</div>
        </div>
        <div className="shopping-product-info">
          <span className="h2h-eyebrow">{product.category_name ?? "RE-LOVED MARKET"}</span>
          <h1>{product.title}</h1>
          <div className="shopping-detail-rating"><span>★★★★★</span><b>{product.rating_average.toFixed(1)}</b><a href="#shopping-reviews">{product.review_count} đánh giá</a><i /> <span>Đã kiểm tra mô tả</span></div>
          <div className="shopping-detail-price">{formatVnd(product.price_minor)}</div>
          <div className="shopping-detail-facts"><div><span>Tình trạng</span><strong>{product.condition_code.replaceAll("_", " ")}</strong></div><div><span>Người bán</span><strong>{product.seller_name}</strong></div><div><span>Kho</span><strong>{stock > 0 ? `Còn ${stock}` : "Tạm hết hàng"}</strong></div></div>
          <div className="shopping-detail-delivery"><div><span>Vận chuyển</span><strong>Phí hiển thị tại bước thanh toán</strong></div><div><span>Phụ kiện đi kèm</span><strong>{product.included_items ?? "Theo hình ảnh và mô tả sản phẩm"}</strong></div></div>
          <div className="shopping-detail-disclosure"><strong>Mô tả tình trạng</strong><p>{product.defects_disclosure ?? "Không khai báo khuyết điểm riêng."}</p><small>Hãy xem ảnh và mô tả kỹ trước khi đặt hàng. Hàng đã qua sử dụng có thể có dấu vết theo thời gian.</small></div>
          <label className="shopping-detail-quantity"><span>Số lượng</span><div><button disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button><b>{quantity}</b><button disabled={quantity >= stock} onClick={() => setQuantity((value) => Math.min(stock, value + 1))}>+</button></div></label>
          <div className="shopping-detail-actions"><button type="button" className="h2h-btn h2h-btn-outline" disabled={stock < 1} onClick={() => void addProduct(product.id, quantity)}>Thêm vào giỏ</button><button type="button" className="h2h-btn h2h-btn-obsidian" disabled={stock < 1} onClick={async () => { await addProduct(product.id, quantity); openDrawer(); }}>Mua hàng</button></div>
          <p className="shopping-demo-note">COD và chuyển khoản là luồng demo. Hệ thống không xác minh giao dịch ngân hàng.</p>
        </div>
      </section>

      <section className="shopping-description-section h2h-container"><div className="shopping-section-heading"><div><span className="h2h-eyebrow">ITEM NOTES</span><h2>Chi tiết sản phẩm</h2></div></div><p>{product.description}</p><dl><div><dt>Danh mục</dt><dd>{product.category_name}</dd></div><div><dt>Tình trạng</dt><dd>{product.condition_code.replaceAll("_", " ")}</dd></div><div><dt>Phụ kiện đi kèm</dt><dd>{product.included_items ?? "Theo hình ảnh và mô tả."}</dd></div><div><dt>Khuyết điểm</dt><dd>{product.defects_disclosure ?? "Không khai báo khuyết điểm riêng."}</dd></div></dl></section>

      <section id="shopping-reviews" className="shopping-reviews-section"><div className="h2h-container"><div className="shopping-section-heading"><div><span className="h2h-eyebrow">COMMUNITY NOTES</span><h2>Đánh giá sản phẩm</h2></div></div><div className="shopping-review-summary"><strong>{product.rating_average.toFixed(1)}</strong><span>★★★★★<small>{product.review_count} đánh giá</small></span><div>{reviewCounts.map(({ stars: value, count: starCount }) => <div key={value}><span>{value} sao</span><progress max={product.review_count || 1} value={starCount} /></div>)}</div></div>
        <div className="shopping-review-filters" aria-label="Lọc đánh giá theo số sao">
          <button type="button" className={reviewFilter === 0 ? "active" : ""} aria-pressed={reviewFilter === 0} onClick={() => void filterReviews(0)}>Tất cả ({product.review_count})</button>
          {reviewCounts.map(({ stars: value, count: starCount }) => <button type="button" key={value} className={reviewFilter === value ? "active" : ""} aria-pressed={reviewFilter === value} onClick={() => void filterReviews(value)}>{value} sao ({starCount})</button>)}
        </div>
        <div className="shopping-review-columns"><div className="shopping-review-list">{reviewFilterLoading ? <div className="shopping-empty-reviews">Đang tải đánh giá...</div> : visibleReviews.length ? visibleReviews.map((review) => <article key={review.id}><div><strong>{review.buyer_name}</strong><time>{new Date(review.created_at).toLocaleDateString("vi-VN")}</time></div><span className="shopping-review-stars">{"★".repeat(review.stars)}{"☆".repeat(5 - review.stars)}</span><p>{review.comment}</p><small>Đã mua hàng</small></article>) : <div className="shopping-empty-reviews">{reviews.length || reviewFilter ? "Chưa có đánh giá ở mức sao này." : "Chưa có đánh giá. Người mua đã xác nhận đơn có thể để lại nhận xét tại đây."}</div>}</div>
          <form className="shopping-review-form" onSubmit={submitReview}><h3>Viết đánh giá</h3><span>Chỉ tài khoản có đơn hàng hợp lệ mới được gửi đánh giá.</span><div className="shopping-star-picker" role="radiogroup" aria-label="Chọn số sao">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} sao`} aria-pressed={stars === value} onClick={() => setStars(value)}>{value <= stars ? "★" : "☆"}</button>)}</div><textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength={2} maxLength={4000} placeholder="Chia sẻ tình trạng và trải nghiệm nhận hàng..." required /><button className="h2h-btn h2h-btn-obsidian h2h-btn-full" disabled={reviewLoading}>{reviewLoading ? "Đang gửi..." : "Gửi đánh giá"}</button></form>
        </div>
      </div></section>
    </div>
  );
}
