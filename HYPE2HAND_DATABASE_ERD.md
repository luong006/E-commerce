# Hype2Hand - Database ERD and Data Design

**Status:** Proposed logical design for MVP; not yet implemented as SQLAlchemy models or Alembic migrations.

**Purpose:** Define the relational data model around Hype2Hand's two core business lines while preserving maintainable module boundaries. This document complements [system architecture](HYPE2HAND_SYSTEM_ARCHITECTURE.md) and [user flows](HYPE2HAND_USER_FLOWS_FINAL.md); it is not the README or a claim that the database already exists.

## 1. Design Decisions

1. Use **one PostgreSQL database** for the MVP, with tables grouped by bounded context. Do not create two databases or microservices just because the business has two service lines.
2. Keep Blindbox and C2C auction catalog/order/fulfillment records distinct. They have different sellers, inventory ownership, status transitions, and dispute rules.
3. Use shared identity, addresses, payment attempts, notifications, audit events, and support infrastructure only where their semantics are genuinely shared.
4. Use UUID primary keys, `timestamptz` in UTC, foreign keys, explicit status columns, and PostgreSQL migrations through Alembic.
5. Represent money as integer minor units (`BIGINT`, such as VND dong units or cents according to the currency exponent) plus ISO-4217 `currency_code`. Never use floating point for money. Freeze item price, fees, delivery quote, and total on each order.
6. Store only image object keys/metadata in the database; binary images belong in object storage. Never store card numbers, CVV, raw access tokens, or identity documents for the coursework demo.
7. Prefer immutable financial and auction history. Correct an event with a reversal/adjustment record rather than deleting the original payment, bid, inventory movement, or audit event.

## 2. System Context

```mermaid
flowchart LR
    subgraph Shared[Shared platform data]
        Users[Users, roles, addresses, seller profiles]
        Pay[Payment attempts and verified provider events]
        Delivery[Shipment and tracking events]
        Support[Support cases and messages]
        Audit[Audit events and notifications]
    end

    subgraph Shop[Blindbox B2C bounded context]
        Catalog[Brand, category, product, SKU]
        Stock[Inventory, reservations, movements]
        ShopOrder[Shop order and order items]
    end

    subgraph Market[C2C auction bounded context]
        Seller[Seller profile]
        Listing[Listing and moderation review]
        Auction[Auction session and bids]
        AuctionOrder[Auction order]
    end

    Users --> ShopOrder
    Catalog --> ShopOrder
    Stock --> ShopOrder
    Users --> Listing
    Listing --> Auction
    Auction --> AuctionOrder
    Users --> AuctionOrder
    ShopOrder --> Pay
    AuctionOrder --> Pay
    ShopOrder --> Delivery
    AuctionOrder --> Delivery
    Users --> Support
    ShopOrder --> Support
    AuctionOrder --> Support
    Users --> Audit
```

## 3. Shared Identity and Access ERD

Every registered account can act as a buyer. C2C seller access is represented by an onboarding/profile record and its status; Hype2Hand staff roles are granted separately. A Blindbox shop operator is an internal role, not a public seller profile.

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : grants
    USERS ||--o| SELLER_PROFILES : applies_for
    USERS ||--o{ ADDRESSES : owns
    USERS ||--o{ POLICY_ACCEPTANCES : accepts
    USERS ||--o{ AUTH_SESSIONS : opens
    USERS ||--o{ AUDIT_EVENTS : performs

    USERS {
        uuid id PK
        text email_normalized UK
        text email_display
        text password_hash
        text display_name
        text phone_e164
        text account_status
        timestamptz email_verified_at
        timestamptz phone_verified_at
        timestamptz created_at
        timestamptz updated_at
    }
    ROLES {
        integer id PK
        text code UK
        text name
    }
    USER_ROLES {
        uuid user_id PK, FK
        integer role_id PK, FK
        uuid granted_by FK
        timestamptz granted_at
    }
    SELLER_PROFILES {
        uuid id PK
        uuid user_id FK, UK
        text seller_name
        text onboarding_status
        text contact_preferences
        uuid default_return_address_id FK
        timestamptz submitted_at
        timestamptz reviewed_at
        uuid reviewed_by FK
        text review_reason
        timestamptz created_at
        timestamptz updated_at
    }
    ADDRESSES {
        uuid id PK
        uuid user_id FK
        text recipient_name
        text phone_e164
        text country_code
        text province_code
        text district_code
        text ward_code
        text address_line
        text postal_code
        boolean is_default
        timestamptz created_at
        timestamptz archived_at
    }
    POLICY_ACCEPTANCES {
        uuid id PK
        uuid user_id FK
        text policy_code
        text policy_version
        timestamptz accepted_at
        inet accepted_ip
    }
    AUTH_SESSIONS {
        uuid id PK
        uuid user_id FK
        text refresh_token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }
    AUDIT_EVENTS {
        uuid id PK
        uuid actor_user_id FK
        text action_code
        text entity_type
        uuid entity_id
        jsonb before_data
        jsonb after_data
        text reason
        timestamptz occurred_at
    }
```

### Identity/access rules

- Store `email_normalized` (trimmed/lowercase, unique) and optional `email_display` for presentation. Normalize in one identity service. If using an external identity provider later, add a separate `user_identities` table instead of overloading email.
- Buyer is an implicit capability for an active account; do not require a separate `BUYER` role row.
- `seller_profiles.user_id` is unique: one account has one seller profile for this MVP. Seller listing permission requires `onboarding_status = 'active'`.
- Suggested staff roles: `SHOP_OPERATOR`, `MODERATOR`, `ADMIN`. `USER_ROLES` must be checked in backend authorization on every protected operation.
- `reviewed_by`, `granted_by`, and `actor_user_id` may be nullable for system-generated events; when non-null, they reference `users.id`.
- `addresses` contain personal data. Restrict reads to owner and authorized order/support workflows. Orders store a JSON snapshot at confirmation with no live FK dependency, so later address edits do not rewrite historical orders.
- `auth_sessions.refresh_token_hash` stores only a hash, never the raw token. In a demo that uses an external auth provider, `AUTH_SESSIONS` may be provider-managed and omitted.
- Do not collect ID scans, payout account credentials, or payment card details for a simulated coursework marketplace.

## 4. Blindbox Catalog, Inventory, Cart, and Order ERD

`blindbox_products` is the customer-facing series/product page. `blindbox_skus` is the purchasable stock unit. Inventory is per SKU. This permits one series to have multiple pack sizes/editions without mixing listing content and stock units.

```mermaid
erDiagram
    CATEGORIES ||--o{ CATEGORIES : parent_of
    BRANDS ||--o{ BLINDBOX_PRODUCTS : brands
    CATEGORIES ||--o{ BLINDBOX_PRODUCTS : classifies
    BLINDBOX_PRODUCTS ||--|{ BLINDBOX_SKUS : offers
    BLINDBOX_PRODUCTS ||--o{ BLINDBOX_PRODUCT_IMAGES : illustrated_by
    BLINDBOX_SKUS ||--|| SHOP_INVENTORY : stocked_as
    BLINDBOX_SKUS ||--o{ INVENTORY_MOVEMENTS : changes
    BLINDBOX_SKUS ||--o{ INVENTORY_RESERVATIONS : reserved
    USERS ||--o{ CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains
    BLINDBOX_SKUS ||--o{ CART_ITEMS : selected
    USERS ||--o{ SHOP_ORDERS : places
    SHOP_ORDERS ||--|{ SHOP_ORDER_ITEMS : contains
    BLINDBOX_SKUS ||--o{ SHOP_ORDER_ITEMS : ordered_as

    CATEGORIES {
        uuid id PK
        uuid parent_id FK
        text name
        text slug UK
        boolean is_active
    }
    BRANDS {
        uuid id PK
        text name UK
        text slug UK
        text logo_object_key
        boolean is_active
    }
    BLINDBOX_PRODUCTS {
        uuid id PK
        uuid brand_id FK
        uuid category_id FK
        text title
        text slug UK
        text description
        text series_name
        text seal_condition
        text randomness_type
        boolean duplicates_possible
        jsonb randomness_disclosure
        text status
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }
    BLINDBOX_PRODUCT_IMAGES {
        uuid id PK
        uuid product_id FK
        text object_key UK
        text alt_text
        integer sort_order
        timestamptz created_at
    }
    BLINDBOX_SKUS {
        uuid id PK
        uuid product_id FK
        text sku_code UK
        text variant_label
        bigint price_minor
        char currency_code
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    SHOP_INVENTORY {
        uuid sku_id PK, FK
        integer on_hand_qty
        integer reserved_qty
        integer version
        timestamptz updated_at
    }
    INVENTORY_MOVEMENTS {
        uuid id PK
        uuid sku_id FK
        uuid actor_user_id FK
        text movement_type
        integer quantity_delta
        text reference_type
        uuid reference_id
        text reason
        timestamptz occurred_at
    }
    INVENTORY_RESERVATIONS {
        uuid id PK
        uuid sku_id FK
        uuid shop_order_id FK
        integer quantity
        text status
        timestamptz expires_at
        timestamptz released_at
        timestamptz created_at
    }
    CARTS {
        uuid id PK
        uuid user_id FK
        text guest_token_hash UK
        text status
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    CART_ITEMS {
        uuid id PK
        uuid cart_id FK
        uuid sku_id FK
        integer quantity
        timestamptz added_at
        timestamptz updated_at
    }
    SHOP_ORDERS {
        uuid id PK
        text order_number UK
        uuid buyer_user_id FK
        text status
        text payment_status
        text currency_code
        bigint subtotal_minor
        bigint shipping_minor
        bigint discount_minor
        bigint total_minor
        jsonb shipping_address_snapshot
        jsonb policy_snapshot
        timestamptz placed_at
        timestamptz payment_due_at
        timestamptz cancelled_at
        timestamptz created_at
    }
    SHOP_ORDER_ITEMS {
        uuid id PK
        uuid shop_order_id FK
        uuid sku_id FK
        text product_title_snapshot
        text sku_code_snapshot
        text randomness_disclosure_snapshot
        bigint unit_price_minor
        integer quantity
        bigint line_total_minor
        char currency_code
    }
```

### Blindbox rules

- `SHOP_INVENTORY` must satisfy `on_hand_qty >= 0`, `reserved_qty >= 0`, and `reserved_qty <= on_hand_qty` if `on_hand_qty` represents physical sellable stock. Define whether `on_hand_qty` includes reserved stock consistently; recommended: physical sellable total, with available = on_hand - reserved.
- Create order and reservation in one database transaction. Lock the SKU inventory row (`SELECT ... FOR UPDATE`) or use an atomic conditional update so two checkouts cannot reserve the last unit simultaneously.
- A reservation has one expiry and a terminal status (`consumed`, `released`, `expired`). A scheduled job releases expired unpaid reservations idempotently.
- `INVENTORY_MOVEMENTS` is an append-only ledger for receipt, adjustment, reservation consumption, return, and damage. Never silently overwrite inventory without an attributable movement.
- `SHOP_ORDER_ITEMS` snapshots product title, SKU, price, currency, and the randomness/seal disclosure shown at checkout. Product edits later must not rewrite a past order.
- `CARTS` has either `user_id` or `guest_token_hash`, not both and not neither. Merge guest cart after sign-in under a rule that rechecks prices and stock.
- `discount_minor` can remain zero in MVP; do not add a complex voucher subsystem until promotion rules exist.

## 5. C2C Seller, Listing, Auction, and Bid ERD

An auction listing describes the physical item and seller's offer. An auction session contains timing and bidding rules. Bids are accepted events, not editable current-price fields. The winning order is created once after the server-side close job has settled the auction.

```mermaid
erDiagram
    SELLER_PROFILES ||--o{ AUCTION_LISTINGS : owns
    USERS ||--o{ AUCTION_LISTINGS : authors
    CATEGORIES ||--o{ AUCTION_LISTINGS : classifies
    AUCTION_LISTINGS ||--o{ LISTING_IMAGES : illustrates
    AUCTION_LISTINGS ||--o{ LISTING_REVIEWS : reviewed_by
    USERS ||--o{ LISTING_REVIEWS : reviewer
    AUCTION_LISTINGS ||--o| AUCTION_SESSIONS : scheduled_as
    AUCTION_SESSIONS ||--o{ BIDS : receives
    USERS ||--o{ BIDS : places
    AUCTION_SESSIONS ||--o| AUCTION_ORDERS : settles_as
    BIDS ||--o| AUCTION_ORDERS : winning_bid
    USERS ||--o{ AUCTION_ORDERS : wins

    AUCTION_LISTINGS {
        uuid id PK
        uuid seller_profile_id FK
        uuid category_id FK
        text title
        text description
        text condition_code
        text defects_disclosure
        text included_items
        text provenance_note
        text status
        text moderation_status
        timestamptz submitted_at
        timestamptz approved_at
        timestamptz created_at
        timestamptz updated_at
    }
    LISTING_IMAGES {
        uuid id PK
        uuid listing_id FK
        text object_key UK
        text alt_text
        integer sort_order
        bigint file_size_bytes
        text content_type
        timestamptz created_at
    }
    LISTING_REVIEWS {
        uuid id PK
        uuid listing_id FK
        uuid reviewer_user_id FK
        text decision
        text reason
        integer revision_number
        timestamptz decided_at
    }
    AUCTION_SESSIONS {
        uuid id PK
        uuid listing_id FK, UK
        text status
        bigint starting_bid_minor
        bigint minimum_increment_minor
        char currency_code
        timestamptz starts_at
        timestamptz ends_at
        text bid_rule_version
        integer anti_sniping_window_seconds
        integer anti_sniping_extension_seconds
        timestamptz settled_at
        integer version
        timestamptz created_at
        timestamptz updated_at
    }
    BIDS {
        uuid id PK
        uuid auction_session_id FK
        uuid bidder_user_id FK
        bigint amount_minor
        char currency_code
        integer sequence_number
        text idempotency_key
        timestamptz accepted_at
    }
    AUCTION_ORDERS {
        uuid id PK
        text order_number UK
        uuid auction_session_id FK, UK
        uuid winning_bid_id FK, UK
        uuid buyer_user_id FK
        uuid seller_profile_id FK
        text status
        text payment_status
        char currency_code
        bigint winning_amount_minor
        bigint buyer_fee_minor
        bigint shipping_quote_minor
        bigint total_due_minor
        timestamptz awarded_at
        timestamptz payment_due_at
        timestamptz paid_at
        timestamptz unpaid_expired_at
        timestamptz created_at
    }
```

### Auction rules

- Only a listing with approved moderation status may have a schedulable auction session. A listing may be relisted by creating a new auction session, not by erasing the prior session/bids.
- `starts_at < ends_at`; amounts are non-negative; `minimum_increment_minor > 0`; all accepted bids use the session currency.
- Accepted bid is immutable. Use `UNIQUE (auction_session_id, sequence_number)` and `UNIQUE (auction_session_id, bidder_user_id, idempotency_key)` when an idempotency key is present.
- On bid placement, run one transaction: lock the auction row, read server time and latest accepted bid, validate status/time/amount, insert bid, update end time if the approved anti-sniping policy applies, then commit. Do not trust browser clock or browser-calculated winner.
- `AUCTION_ORDERS` is the source of truth for the winner; do not duplicate winner fields on the session. Enforce `UNIQUE (auction_session_id)` and `UNIQUE (winning_bid_id)` on the order.
- The order uses a composite foreign key `(winning_bid_id, auction_session_id) -> BIDS(id, auction_session_id)` so the selected winning bid must belong to that auction. Buyer and amount must match the bid and be validated in the settlement transaction.
- Settlement is idempotent and can create at most one `AUCTION_ORDERS` row per session. If cancellation/relisting is allowed, retain the original order and create a separately audited replacement process; do not overwrite history.
- A lower bid may remain recorded as an accepted bid even if it is later outbid. Invalid/rejected bid attempts can go to security/application logs; do not pollute financial bid history unless product policy requires a durable rejection ledger.
- Store the applicable auction rule version or snapshot so later policy changes do not retroactively alter an active session.

## 6. Shared Payment, Shipment, Support, and Notification ERD

Payment processing can use a shared technical adapter while keeping the two order aggregates separate. One `payment_attempts` row belongs to exactly one order type; a shipment also belongs to exactly one order type. This is intentionally a small polymorphic boundary with database-enforced XOR foreign keys, not a generic untyped `order_id`.

```mermaid
erDiagram
    SHOP_ORDERS ||--o{ PAYMENT_ATTEMPTS : has
    AUCTION_ORDERS ||--o{ PAYMENT_ATTEMPTS : has
    PAYMENT_ATTEMPTS ||--o{ PAYMENT_EVENTS : records
    PAYMENT_ATTEMPTS ||--o{ REFUNDS : may_refund
    USERS ||--o{ REFUNDS : requests
    SHOP_ORDERS ||--o| SHIPMENTS : fulfilled_by
    AUCTION_ORDERS ||--o| SHIPMENTS : fulfilled_by
    SHIPMENTS ||--o{ SHIPMENT_EVENTS : tracks
    USERS ||--o{ SUPPORT_CASES : opens
    SHOP_ORDERS ||--o{ SUPPORT_CASES : relates_to
    AUCTION_ORDERS ||--o{ SUPPORT_CASES : relates_to
    SUPPORT_CASES ||--o{ SUPPORT_MESSAGES : contains
    USERS ||--o{ SUPPORT_MESSAGES : sends
    USERS ||--o{ NOTIFICATIONS : receives

    PAYMENT_ATTEMPTS {
        uuid id PK
        uuid shop_order_id FK
        uuid auction_order_id FK
        integer attempt_number
        text provider_code
        text provider_intent_id
        text status
        bigint amount_minor
        char currency_code
        text idempotency_key UK
        text failure_code
        timestamptz initiated_at
        timestamptz confirmed_at
        timestamptz updated_at
    }
    PAYMENT_EVENTS {
        uuid id PK
        uuid payment_attempt_id FK
        text provider_event_id UK
        text event_type
        jsonb verified_payload
        timestamptz received_at
        timestamptz processed_at
    }
    REFUNDS {
        uuid id PK
        uuid payment_attempt_id FK
        text provider_refund_id UK
        bigint amount_minor
        char currency_code
        text status
        text reason
        uuid requested_by FK
        timestamptz requested_at
        timestamptz confirmed_at
    }
    SHIPMENTS {
        uuid id PK
        uuid shop_order_id FK
        uuid auction_order_id FK
        uuid seller_user_id FK
        text fulfillment_type
        text carrier_code
        text tracking_number
        text status
        bigint shipping_fee_minor
        char currency_code
        timestamptz dispatch_due_at
        timestamptz handed_over_at
        timestamptz delivered_at
        timestamptz created_at
        timestamptz updated_at
    }
    SHIPMENT_EVENTS {
        uuid id PK
        uuid shipment_id FK
        text event_code
        text description
        jsonb event_data
        timestamptz occurred_at
        timestamptz recorded_at
    }
    SUPPORT_CASES {
        uuid id PK
        uuid opened_by_user_id FK
        uuid shop_order_id FK
        uuid auction_order_id FK
        text case_type
        text status
        text subject
        text resolution_code
        uuid assigned_to_user_id FK
        timestamptz opened_at
        timestamptz closed_at
    }
    SUPPORT_MESSAGES {
        uuid id PK
        uuid support_case_id FK
        uuid sender_user_id FK
        text body
        jsonb evidence_object_keys
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text notification_type
        text entity_type
        uuid entity_id
        jsonb payload
        timestamptz created_at
        timestamptz read_at
    }
```

### Shared-table integrity rules

- For `PAYMENT_ATTEMPTS`, require exactly one of `shop_order_id` or `auction_order_id` to be non-null using a `CHECK` constraint. Apply the same XOR rule to `SHIPMENTS` and `SUPPORT_CASES` where applicable.
- For shipments, `fulfillment_type = 'SHOP'` requires `shop_order_id` and null `seller_user_id`; `fulfillment_type = 'C2C_SELLER'` requires `auction_order_id` and the seller who owns the winning order. Validate seller ownership in the service transaction as well as a database constraint/trigger where practical.
- A payment event is processed only after provider signature/authenticity verification. `UNIQUE(provider_event_id)` makes callbacks idempotent. Persist event receipt before applying state transition so failures can be retried/reconciled.
- `PAYMENT_ATTEMPTS.idempotency_key` is unique per intended payment operation. Retrying an ambiguous attempt means reconciliation first, not blindly creating a second charge.
- Refund amount must be positive and no greater than the captured amount less prior confirmed refunds. Enforce in a transaction because it spans rows.
- Never store PAN/CVV. Store provider identifiers and verified state only.
- Support case must reference exactly one order type for order-related cases. If reporting an item before any order exists, use a separate `LISTING_REPORTS` table in a later migration rather than a nullable untyped entity pointer.
- `NOTIFICATIONS.entity_type/entity_id` is a navigation reference, not an authorization grant. On opening it, re-check the user's permission to read the referenced order/listing.

## 7. Entity Dictionary and Status Lifecycles

| Entity | Purpose | Important status values (initial proposal) |
|---|---|---|
| `users` | Account identity and lifecycle | `active`, `locked`, `closed` |
| `seller_profiles` | C2C seller onboarding and settings | `draft`, `pending_review`, `changes_requested`, `active`, `rejected`, `suspended` |
| `blindbox_products` | Customer-facing series/detail page | `draft`, `active`, `hidden`, `archived` |
| `blindbox_skus` | Purchasable variation/stock unit | `active`, `inactive`, `discontinued` |
| `shop_orders` | B2C shop order aggregate | `awaiting_payment`, `payment_pending`, `paid`, `processing`, `shipped`, `delivered`, `completed`, `cancelled`, `refund_pending`, `refunded` |
| `inventory_reservations` | Temporary hold on SKU units during checkout | `active`, `consumed`, `released`, `expired` |
| `auction_listings` | Seller's item description and moderation state | `draft`, `pending_review`, `changes_requested`, `approved`, `rejected`, `hidden`, `archived` |
| `auction_sessions` | Timed bidding process and rules snapshot | `scheduled`, `live`, `ended_no_bids`, `ended_with_winner`, `cancelled` |
| `bids` | Immutable accepted bid events | No mutable status in MVP; accepted rows only |
| `auction_orders` | Winner's obligation and payment/fulfillment lifecycle | `awaiting_payment`, `payment_pending`, `payment_unknown`, `paid_awaiting_shipment`, `shipped`, `delivered`, `completed`, `unpaid_expired`, `cancelled`, `disputed` |
| `payment_attempts` | Provider/simulator attempt for one order | `created`, `pending`, `succeeded`, `failed`, `unknown`, `cancelled` |
| `shipments` | Shipment record with a type-specific owner | `label_pending`, `ready_to_ship`, `in_transit`, `delivered`, `failed`, `returned`, `cancelled` |
| `support_cases` | Customer service and dispute workflow | `open`, `waiting_for_user`, `under_review`, `resolved`, `closed` |

Prefer database `CHECK` constraints for finite statuses or PostgreSQL enums only after status vocabulary is stable. For MVP, `text` plus checks makes migrations easier when policy is still evolving. Do not let clients submit arbitrary status transitions; domain services own transition rules.

## 8. Required Constraints and Indexes

### Unique/check constraints

- `users`: unique normalized email; optional phone uniqueness only when phone is verified and policy requires it.
- `user_roles`: primary key `(user_id, role_id)`.
- `seller_profiles`: unique `user_id`.
- `categories`: unique `slug`; `parent_id <> id` and prevent hierarchy cycles in service logic.
- `blindbox_products`: unique `slug`; SKU code unique; SKU price and inventory quantities non-negative.
- `cart_items`: unique `(cart_id, sku_id)` and `quantity > 0`.
- `shop_orders`: unique order number; positive/valid total; order currency consistent with all items.
- `inventory_reservations`: quantity > 0; expiry after creation; no more active reserved stock than available quantity. The latter requires a transaction/lock, not only a row check.
- `auction_sessions`: unique `listing_id` for first MVP session; start before end; positive bid increment; one currency per session.
- `bids`: unique `(auction_session_id, sequence_number)`; positive amount; idempotency uniqueness where supplied.
- `auction_orders`: unique `auction_session_id`, unique `winning_bid_id`; winner must equal bid owner (validate transactionally).
- `payment_attempts`, `shipments`, and order support cases: exactly one referenced order FK set (XOR check constraint).
- `payment_events`: unique provider event ID; process once.
- `refunds`: positive amount; cumulative confirmed refund not above captured payment (transactional check).

### Indexes for common screens and workers

- Catalog: `(status, published_at DESC)`, `(category_id, status)`, trigram/FTS index for title search when needed.
- SKU and stock: unique `sku_code`; index inventory rows by low stock only if operational query requires it.
- Shop orders: `(buyer_user_id, created_at DESC)`, `(status, created_at)` for operator queues.
- Listings: `(seller_profile_id, created_at DESC)`, `(moderation_status, submitted_at)` for review queue, `(status, category_id, created_at DESC)` for discovery.
- Auctions: `(status, starts_at)`, `(status, ends_at)` for scheduled close and live discovery.
- Bids: `(auction_session_id, amount_minor DESC, accepted_at ASC)` and `(bidder_user_id, accepted_at DESC)`.
- Auction orders: `(buyer_user_id, created_at DESC)`, `(seller_profile_id, status, created_at)` for seller center.
- Payment attempts: indexes on each nullable order FK, `(status, updated_at)` for reconciliation.
- Shipments: indexes on each nullable order FK and `tracking_number` if support lookup needs it.
- Support: `(status, opened_at)`, `(assigned_to_user_id, status)`; notifications `(user_id, read_at, created_at DESC)`.

Add only indexes used by measured queries; every extra index increases write/storage cost.

## 9. Important Transaction Boundaries

### Blindbox checkout

1. Validate buyer/cart, SKU status, current price, and delivery quote.
2. Begin transaction and lock affected inventory rows in stable SKU-ID order.
3. Recheck available quantity; create order and item price/disclosure snapshots; create reservation; write inventory reservation movement.
4. Commit, then create payment attempt with idempotency key through payment adapter.
5. On verified payment success, atomically mark order paid, consume reservation, and emit fulfillment task/outbox event.
6. On verified failure or expiry, release reservation once. On timeout/unknown, retain reservation according to its expiry policy and reconcile before retry.

### Bid placement and auction settlement

1. Begin transaction and lock the auction session row.
2. Read database/server time, confirm session is live, seller is not bidding on own listing if prohibited, and amount meets the current increment rule.
3. Insert accepted bid with next sequence; update anti-sniping end time if approved; record audit/outbox event; commit.
4. A scheduled job locks an ended session and settles it idempotently. It writes one winner/order pair with immutable amount and payment deadline. No browser timer selects the winner.
5. Winner payment must be verified before changing order to paid/allowing shipment. Expiry is a server-side transition; second-chance offer is a separate explicit flow and is deferred unless approved.

### Callback/outbox reliability

- Provider callbacks are deduplicated by provider event ID and signature-verified before application.
- For external events that must trigger email, notification, or shipment work, use a transactional outbox table (add before implementing async delivery) or a durable job queue. Do not commit order state and then silently lose the follow-up task.
- If provider response is ambiguous, record `unknown` and reconcile. Do not infer success from a return URL or lack of an error.

## 10. PostgreSQL Implementation Notes

- Recommended ORM/migration stack: SQLAlchemy 2 + Alembic for FastAPI. This is a proposed implementation choice, not installed yet.
- Use `UUID` IDs generated by the application/database. Use `TIMESTAMPTZ` and UTC for all persisted instants.
- Normalize email in application code and store in a unique `TEXT` column; this avoids requiring the PostgreSQL `citext` extension during initial provisioning.
- Use `BIGINT` minor-unit amounts and `CHAR(3)` ISO currency codes. VND commonly has zero fractional minor digits; keep the exponent/currency formatting in a currency utility instead of hard-coding display arithmetic in SQL.
- Use `JSONB` only for immutable snapshots/provider metadata/audit payloads whose shape is not queried as core business state. Keep searchable fields as typed columns.
- Use `ON DELETE RESTRICT` for financial, auction, inventory, and audit history. Prefer soft archive/status changes for products and profiles; do not cascade-delete purchased records.
- Add `created_at`/`updated_at` consistently. Update timestamps through application/service logic or a shared database trigger, but choose one approach consistently.
- Never use ORM cascade delete from a user to orders, bids, audit events, or payment events.

## 11. MVP Table Rollout

### Migration 001 - Identity and shared foundations

`users`, `roles`, `user_roles`, `seller_profiles`, `addresses`, `policy_acceptances`, `audit_events`.

### Migration 002 - Blindbox commerce

`categories`, `brands`, `blindbox_products`, `blindbox_skus`, `shop_inventory`, `inventory_movements`, `carts`, `cart_items`, `shop_orders`, `shop_order_items`, `inventory_reservations`.

### Migration 003 - Auction marketplace

`auction_listings`, `listing_images`, `listing_reviews`, `auction_sessions`, `bids`, `auction_orders`.

### Migration 004 - Payments, shipping, support

`payment_attempts`, `payment_events`, `refunds`, `shipments`, `shipment_events`, `support_cases`, `support_messages`, `notifications`.

Build/test one vertical slice at a time. Do not create all tables in one migration before rules and APIs are understood; add nullable/backfill/constraint migrations deliberately as the app evolves.

## 12. Explicitly Deferred / Open Decisions

| Decision | Current recommendation | Why still open |
|---|---|---|
| Proxy bidding vs direct bidding | Start with direct bids and minimum increment for MVP | Changes bid model, UI disclosure, and settlement logic |
| Anti-sniping extension | Keep no-extension for first demo, or define one fixed extension policy before launch | End-time updates affect scheduled close and fairness |
| Inventory reservation duration | Use a short configurable checkout hold | Exact duration depends on payment method and UX |
| Blindbox variants/randomness | Model each purchasable choice as SKU and snapshot disclosure | Product/series rules are not yet specified |
| Seller verification and payout | Simulate profile approval; no real payout credentials | Real marketplace payouts require provider and policy/legal review |
| Second-chance offers | Defer | Requires next-bidder eligibility, explicit acceptance, and new payment deadline |
| Multi-item/multi-seller checkout | One order per shop/auction transaction initially | Cross-seller shipping and split payment add complexity |
| Returns, refunds, and disputes | Keep explicit policy version and support case; team must define outcomes | Legal and coursework policy not yet confirmed |

## 13. ERD Readiness

- **Designed:** bounded contexts, principal tables, relationships, key constraints, indexes, state ownership, and transaction boundaries.
- **Not yet implemented:** SQLAlchemy models, Alembic revisions, PostgreSQL instance/credentials, seed fixtures, repository/service code, and database tests.
- **Can proceed to implementation after:** the team selects direct/proxy auction bidding, approves the minimum auction rules and Blindbox SKU/randomness representation, and chooses the demo payment behavior. Provider/live-payment details are not blockers for a simulated payment MVP.
- **Validation required during implementation:** migration up/down in a disposable database, concurrent last-unit checkout test, concurrent bid test, duplicate payment callback test, and order-state transition tests.