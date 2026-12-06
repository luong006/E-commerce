/**
 * Hype2Hand Backend API Types
 * Matched 1:1 with FastAPI routers in `apps/api/app/`.
 * All `*_minor` values are integer VND amounts; datetimes are ISO-8601 UTC strings.
 */

export type UserRole =
  | "BUYER"
  | "SELLER"
  | "C2C_SELLER"
  | "MODERATOR"
  | "SHOP_OPERATOR"
  | "ADMIN"
  | (string & {});

/* -------------------------------------------------------------------------- */
/* Meta & Health                                                              */
/* -------------------------------------------------------------------------- */

export interface HealthResponse {
  status: string;
  service: string;
}

export interface HealthReadyResponse extends HealthResponse {
  database: string;
}

export interface ApiMetaResponse {
  name: string;
  version: string;
  docs: string;
}

/* -------------------------------------------------------------------------- */
/* Identity & Auth (`/api/v1/auth`)                                           */
/* -------------------------------------------------------------------------- */

export interface RegisterRequest {
  email: string;
  password: string;
  display_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "bearer" | string;
  user_id: string;
  display_name: string;
  roles: UserRole[];
}

export interface AuthMeResponse {
  user_id: string;
  display_name: string;
  email: string;
  roles: UserRole[];
}

/* -------------------------------------------------------------------------- */
/* Blindbox (`/api/v1/blindboxes`)                                            */
/* -------------------------------------------------------------------------- */

export interface BlindboxSku {
  id: string;
  sku_code: string;
  variant_label: string | null;
  price_minor: number;
  currency_code: string;
  status: string;
  available_quantity: number | null;
}

export interface BlindboxProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  series_name: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  seal_condition: string;
  randomness_type: string;
  duplicates_possible: boolean;
  randomness_disclosure: Record<string, unknown> | null;
  skus: BlindboxSku[];
}

export interface BlindboxListResponse {
  items: BlindboxProduct[];
  limit: number;
  offset: number;
}

export interface CreateCartResponse {
  cart_id: string;
  guest_token: string;
}

export interface AddCartItemRequest {
  sku_id: string;
  quantity?: number;
}

export interface AddCartItemResponse {
  cart_id: string;
  sku_id: string;
  quantity: number;
}

export interface CheckoutRequest {
  cart_id: string;
  guest_token: string;
  shipping_address: Record<string, unknown>;
  shipping_minor?: number;
  payment_method?: "cod" | "bank_transfer" | "wallet";
}

export interface CheckoutResponse {
  order_id: string;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal_minor: number;
  shipping_minor: number;
  total_minor: number;
  currency_code: string;
  payment_attempt_id: string;
  reservation_count: number;
  paymentMethod?: "cod" | "bank_transfer";
}

export type PaymentSimulationResult = "success" | "failed" | "pending";

export interface SimulatePaymentRequest {
  result: PaymentSimulationResult;
}

export interface SimulatePaymentResponse {
  payment_attempt_id: string;
  payment_status: string;
  order_id: string;
  order_status: string;
  idempotent?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Auctions (`/api/v1/auctions`)                                              */
/* -------------------------------------------------------------------------- */

export type AuctionStatus =
  | "scheduled"
  | "live"
  | "ended"
  | "ended_no_bids"
  | "ended_with_winner"
  | (string & {});

export interface AuctionSummary {
  auction_session_id: string;
  listing_id: string;
  title: string;
  description: string;
  condition_code: string;
  defects_disclosure: string | null;
  included_items: string | null;
  image_url: string | null;
  seller_name: string | null;
  status: AuctionStatus;
  currency_code: string;
  starting_bid_minor: number;
  current_bid_minor: number | null;
  minimum_bid_minor: number;
  minimum_increment_minor: number;
  bid_count: number;
  starts_at: string;
  ends_at: string;
}

export interface AuctionListResponse {
  items: AuctionSummary[];
  limit: number;
  offset: number;
}

export interface AuctionBidHistoryItem {
  bid_id: string;
  amount_minor: number;
  sequence_number: number;
  accepted_at: string;
}

export interface AuctionDetail {
  auction_session_id: string;
  listing_id: string;
  title: string;
  description: string;
  condition_code: string;
  defects_disclosure: string | null;
  included_items: string | null;
  provenance_note: string | null;
  seller_name: string | null;
  status: AuctionStatus;
  currency_code: string;
  starting_bid_minor: number;
  current_bid_minor: number | null;
  minimum_bid_minor: number;
  minimum_increment_minor: number;
  starts_at: string;
  ends_at: string;
  bid_history: AuctionBidHistoryItem[];
}

export interface PlaceBidRequest {
  amount_minor: number;
  idempotency_key?: string | null;
}

export interface PlaceBidResponse {
  accepted: boolean;
  idempotent: boolean;
  bid_id: string;
  amount_minor: number;
  minimum_next_bid_minor?: number;
}

export interface BidValidationErrorDetail {
  minimum_bid_minor?: number;
  current_bid_minor?: number;
  message?: string;
}

export interface SettleAuctionResponse {
  settled: boolean;
  idempotent?: boolean;
  auction_order_id?: string;
  winning_bid_id?: string;
  winner_user_id?: string;
  payment_deadline?: string;
  winner?: null;
  status?: string;
}

/* -------------------------------------------------------------------------- */
/* Categories & Role Workflows (`/api/v1`)                                    */
/* -------------------------------------------------------------------------- */

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
}

export interface CategoryListResponse {
  items: CategoryItem[];
}

export interface BuyerOrderItem {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  total_minor: number;
  currency_code: string;
}

export interface BuyerOrderListResponse {
  items: BuyerOrderItem[];
}

export interface SellerOnboardingRequest {
  seller_name: string;
  contact_preferences?: string | null;
}

export interface SellerOnboardingResponse {
  seller_profile_id: string;
  onboarding_status: string;
}

export interface CreateSellerListingRequest {
  category_id: string;
  title: string;
  description: string;
  condition_code: string;
  defects_disclosure?: string | null;
  included_items?: string | null;
}

export interface CreateSellerListingResponse {
  listing_id: string;
  moderation_status: string;
}

export interface SellerListingItem {
  id: string;
  title: string;
  status: string;
  moderation_status: string;
}

export interface SellerListingListResponse {
  items: SellerListingItem[];
}

export interface ModerationListingItem {
  id: string;
  title: string;
  description: string;
  condition_code: string;
  defects_disclosure: string | null;
  moderation_status: string;
}

export interface ModerationListingListResponse {
  items: ModerationListingItem[];
}

export type ModerationDecision = "approved" | "changes_requested" | "rejected";

export interface ReviewModerationListingRequest {
  decision: ModerationDecision;
  reason: string;
}

export interface ReviewModerationListingResponse {
  listing_id: string;
  moderation_status: string;
}

export interface ShopInventoryItem {
  sku_id: string;
  sku_code: string;
  status: string;
  on_hand_qty: number;
  reserved_qty: number;
  available_qty: number;
}

export interface ShopInventoryListResponse {
  items: ShopInventoryItem[];
}

export interface AdjustInventoryRequest {
  quantity_delta: number;
  reason: string;
}

export interface AdjustInventoryResponse {
  sku_id: string;
  on_hand_qty: number;
  available_qty: number;
}

export interface ShopOrderItem {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  total_minor: number;
}

export interface ShopOrderListResponse {
  items: ShopOrderItem[];
}

export interface CreateShipmentRequest {
  carrier_code: string;
  tracking_number: string;
}

export interface CreateShipmentResponse {
  shipment_id: string;
  tracking_number: string;
  status: string;
  idempotent: boolean;
}

export interface AuthorizationCheckResponse {
  authorized: boolean;
  area: string;
  user_id: string;
  roles: UserRole[];
}

/* -------------------------------------------------------------------------- */
/* Local Cart State (FE-managed, synced with cart_id + guest_token)           */
/* -------------------------------------------------------------------------- */

export interface StoredCartSession {
  cartId: string;
  guestToken: string;
}

export interface LocalCartItem {
  skuId: string;
  title: string;
  slug?: string;
  categorySlug?: string | null;
  categoryName?: string | null;
  skuCode: string;
  variantLabel?: string | null;
  priceMinor: number;
  quantity: number;
}

export interface CollectorCatalogItem {
  card_number: number;
  title: string;
  wish_message?: string | null;
  rarity: string;
  serial_prefix: string;
  artwork_key: string | null;
  external_card_id: string | null;
  card_type: string | null;
  frame_type: string | null;
  market_rarity: string | null;
  set_code: string | null;
  source_url: string | null;
}

export interface CollectorCatalogResponse {
  items: CollectorCatalogItem[];
  count: number;
}

export interface CollectorCardItem {
  id: string;
  card_number: number;
  title: string;
  wish_message?: string | null;
  rarity: string;
  serial_prefix: string;
  artwork_key: string | null;
  external_card_id: string | null;
  card_type: string | null;
  frame_type: string | null;
  market_rarity: string | null;
  set_code: string | null;
  source_url: string | null;
  acquired_at: string;
}

export interface CollectorCardCollectionResponse {
  items: CollectorCardItem[];
  count: number;
}

export interface RecommerceProductImage {
  url: string;
  alt: string | null;
}

export interface RecommerceReview {
  id: string;
  stars: number;
  comment: string;
  buyer_name: string;
  created_at: string;
}

export interface ShoppingReviewListResponse {
  average: number;
  count: number;
  filtered_count: number;
  stars: number | null;
  star_counts: Record<string, number>;
  items: RecommerceReview[];
}

export interface RecommerceProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  condition_code: string;
  defects_disclosure: string | null;
  included_items: string | null;
  price_minor: number;
  currency_code: string;
  available_quantity: number;
  status: string;
  category_id: string;
  category_name: string | null;
  category_slug: string | null;
  seller_name: string;
  images: RecommerceProductImage[];
  rating_average: number;
  review_count: number;
  rating_counts?: Record<string, number>;
  reviews?: RecommerceReview[];
}

export interface ShoppingCategory {
  id: string;
  name: string;
  slug: string;
  product_count: number;
}

export interface ShoppingProductListResponse {
  items: RecommerceProduct[];
  total: number;
  limit: number;
  offset: number;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
}

export interface ShoppingCartLine {
  product: RecommerceProduct;
  quantity: number;
}

export interface ShoppingCartResponse {
  items: ShoppingCartLine[];
  count: number;
}

export interface ShoppingCheckoutResponse {
  order_id: string;
  order_number: string;
  status: string;
  payment_status: string;
  payment_method: "cod" | "bank_transfer" | "wallet";
  subtotal_minor: number;
  shipping_minor: number;
  total_minor: number;
  currency_code: string;
  payment_attempt_id: string;
}

export interface AuctionRoomLot {
  room_lot_id: string;
  position: number;
  status: string;
  title: string;
  description: string;
  condition_code: string;
  image_url: string | null;
  seller_name: string | null;
  auction_session_id: string;
  current_bid_id: string | null;
  current_bid_minor: number | null;
  minimum_bid_minor: number;
  minimum_increment_minor: number;
  callout_count: number;
  callout_due_at: string | null;
  ends_at: string | null;
  winner_user_id: string | null;
  product_deposit_minor: number | null;
  callouts?: Array<{
    sequence_number: number;
    callout_count: number;
    bid_id: string | null;
    amount_minor: number;
    occurred_at: string;
  }>;
}

export interface AuctionRoom {
  room_id: string;
  title: string;
  description: string | null;
  status: string;
  entry_deposit_minor: number;
  entry_deposit_rate_bps?: number;
  countdown_seconds: number;
  callout_interval_seconds: number;
  current_position: number;
  starts_at: string;
  ends_at: string | null;
  lot_count?: number;
  lots?: AuctionRoomLot[];
}

/* -------------------------------------------------------------------------- */
/* Journal, Wallet & Session Passes                                           */
/* -------------------------------------------------------------------------- */

export interface JournalPost {
  id: string;
  title: string;
  body: string;
  image_url: string | null;
  published_at: string | null;
  comment_count?: number;
  like_count?: number;
  view_count?: number;
}

export interface JournalLikeResponse {
  liked: boolean;
  like_count: number;
}

export interface JournalViewResponse {
  view_count: number;
}

export interface JournalSubscriptionResponse {
  subscribed: boolean;
  subscriber_count: number;
}

export interface JournalComment {
  id: string;
  body: string;
  author_name: string;
  created_at: string;
}

export interface JournalCommentListResponse {
  items: JournalComment[];
}

export interface WalletSummary {
  balance_minor: number;
  currency_code: string;
  session_passes: number;
  escrow_minor: number;
}

export interface WalletTransactionItem {
  id: string;
  transaction_type: string;
  amount_minor: number;
  balance_after_minor: number;
  description: string;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
}

export interface WalletTransactionListResponse {
  items: WalletTransactionItem[];
}
