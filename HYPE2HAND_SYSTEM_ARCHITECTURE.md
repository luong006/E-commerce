# Hype2Hand - System Architecture and User Flows

## 1. Purpose and Scope

This document defines an MVP architecture for the Part 3.2 working e-commerce presence and Part 3.3 payment, security, and information-policy requirements. It covers both business lines and the buyer, seller/operator, and administrator journeys.

The standalone workflow diagrams are maintained in [HYPE2HAND_USER_FLOWS_FINAL.md](HYPE2HAND_USER_FLOWS_FINAL.md) to keep business flows distinct from this system architecture document.

The relational schema, ER diagrams, constraints, and transaction boundaries are maintained separately in [HYPE2HAND_DATABASE_ERD.md](HYPE2HAND_DATABASE_ERD.md). The initial 34-table schema is implemented in ORM models and migration `0001_h2h_initial`, applied to the Render PostgreSQL database, and checked against metadata with no reported schema drift.

### Business areas

| Area | Transaction | Business model | Inventory and fulfillment owner |
|---|---|---|---|
| Blindbox shop | B2C | E-tailer | Hype2Hand shop; Hype2Hand fulfills orders |
| Second-hand auction | C2C | Market Creator | Individual seller owns and ships the item |

### Decision status

- **Confirmed by project owner:** Hype2Hand has the two areas above; web presence and UI/UX are in scope; deployment direction is Vercel for frontend and Render for backend; GitHub Desktop will push code to GitHub.
- **Implemented architecture:** React/Next.js frontend on Vercel, Python/FastAPI modular backend on Render, PostgreSQL as authoritative storage, Auth/RBAC, Blindbox checkout/payment simulation, auction bid/settlement, seller/moderator/operator workflows, and an optional fail-open Redis cache adapter.
- **Public deployment verified:** `https://ecommerce-seven-tau-47.vercel.app/` is assigned as a Vercel Production domain and served the storefront, Blindbox catalog, and auction listings in browser verification on 2026-12-03. The Render API readiness endpoint also returned ready during the deployment checks. The preview URL remains protected by Vercel SSO; this is intentional and does not make the Production domain private.
- **Payment decision:** use clearly labeled simulation for the coursework MVP; real/sandbox payment is not selected.
- **Open policy decisions:** payment deadline and non-payment consequences for auction winners; cancellation/returns/refund rules; auction anti-sniping and listing moderation rules; courier and image-storage provider.

## 2. Architecture Principles

1. Keep one deployable backend for the coursework MVP, but enforce clear module ownership in code and database access. Do not start with microservices.
2. Keep Blindbox inventory/order/fulfillment separate from C2C listing/auction/order/fulfillment. Reuse shared UI and platform services where semantics match, not where responsibilities differ.
3. Treat the backend and database as authoritative for prices, stock, accepted bids, auction close, winner selection, payment state, permissions, and order transitions.
4. Model important processes as explicit states. A timeout or browser redirect is not proof that payment or another external action succeeded.
5. Keep payment integration behind an adapter so a simulated provider can later be replaced by an approved sandbox/live provider without rewriting order rules.
6. Design every primary screen with loading, empty, success, validation, stale-data, permission, and service-error states.

## 3. System Context and Component Diagram

```mermaid
flowchart LR
    Buyer[Buyer]
    ShopOps[Hype2Hand shop operator]
    C2CSeller[Second-hand C2C seller]
    Admin[Hype2Hand administrator/moderator]

    subgraph Vercel[Frontend deployment - Vercel]
        Web[React + Next.js web app]
        Public[Public storefront and auction discovery]
        BuyerUI[Buyer account, cart, checkout, orders]
        ShopUI[Blindbox shop operations]
        SellerUI[Seller Hub for C2C listings and orders]
        AdminUI[Admin moderation and support console]
        Web --- Public
        Web --- BuyerUI
        Web --- ShopUI
        Web --- SellerUI
        Web --- AdminUI
    end

    subgraph Render[Backend deployment - Render]
        API[FastAPI REST API]
        Identity[Identity, sessions, role and permission checks]
        Blindbox[Blindbox catalog, inventory, cart and shop orders]
        Auction[Listings, bids, auction lifecycle and auction orders]
        Fulfillment[Separate shop and C2C fulfillment workflows]
        Payment[Payment adapter and verified payment events]
        AdminOps[Moderation, disputes and support actions]
        Notify[Notifications and audit trail]
        Worker[Scheduled jobs: auction close, payment expiry, reminders]

        API --> Identity
        API --> Blindbox
        API --> Auction
        API --> Fulfillment
        API --> Payment
        API --> AdminOps
        API --> Notify
        Worker --> Auction
        Worker --> Payment
        Worker --> Notify
    end

    subgraph Data[Data and external services]
        DB[(PostgreSQL - authoritative business state)]
        Media[(Object storage - product and listing images)]
        PSP[Payment provider or demo simulator]
        Mail[Email provider - optional]
    end

    Buyer --> Web
    ShopOps --> Web
    C2CSeller --> Web
    Admin --> Web
    Web -->|HTTPS JSON API| API
    Blindbox --> DB
    Auction --> DB
    Identity --> DB
    Fulfillment --> DB
    Payment --> DB
    AdminOps --> DB
    Notify --> DB
    Blindbox --> Media
    Auction --> Media
    Payment <-->|Create payment / verify callback| PSP
    Notify --> Mail
```

### Deployment and maintainability notes

- Use one frontend project on Vercel and one FastAPI service on Render for the MVP. Keep the frontend as a client of versioned API contracts, not coupled to database structures.
- Run scheduled auction-close/payment-expiry/reminder jobs through a controlled worker/scheduler using the same backend domain services. The job must be idempotent and record its outcome; a browser countdown never closes an auction.
- Store uploaded images in object storage and keep only their URLs/metadata in PostgreSQL. Do not rely on an ephemeral application filesystem for uploaded files.
- Separate local, preview, and production environment variables. Never commit secrets, payment credentials, or personal data.
- GitHub pushes may trigger Vercel/Render deployments after each service is connected to the repository and configured to deploy the intended branch.
- Vercel Root Directory must be `apps/web`, Framework Preset `Next.js`, and Output Directory override disabled (automatic Next.js default). Use the Production domain for public access; preview deployment URLs can require Vercel authentication under Deployment Protection.

## 4. Role and Permission Boundary

| Role | Blindbox capabilities | C2C auction capabilities | Restrictions |
|---|---|---|---|
| Guest | Browse/search product catalog | Browse/search auctions and item details | Cannot place orders, bids, or listings |
| Buyer | Cart, checkout, view own orders, request support | Watch, bid, pay winning order, view own order | Can access only own private data; must accept bid obligation before bidding |
| Hype2Hand shop operator | Manage Blindbox stock, pick/pack, update shop shipment | None by default | Internal role assigned by Hype2Hand; not enabled through public seller onboarding |
| C2C seller | None by default | Create/edit own listing, monitor auction, ship own sold item | Added to an existing buyer account after seller onboarding; cannot edit bids, winner, payment state, or another seller's listing |
| Moderator | Review product/content reports and support cases | Review listings, reports, and disputes | Moderation decisions require reason and audit record |
| Administrator | Manage roles/configuration and authorized exceptional actions | Manage auction policy and authorized exceptional actions | High-impact changes are permission-checked and audited |

An account may hold more than one role, but authorization is checked per operation and resource. Frontend hiding of a button is not a security control; FastAPI checks the permission again.

An ordinary buyer becomes a C2C seller through a separate onboarding flow: start selling, verify contact, complete seller profile and shipping preferences, accept seller rules, submit for review if configured, then activate Seller Hub. Keep the buyer role active throughout. The demo may simulate verification/review and must not request real identity or payout credentials unless a provider and policy are explicitly approved. See [HYPE2HAND_USER_FLOWS_FINAL.md](HYPE2HAND_USER_FLOWS_FINAL.md#1-become-a-c2c-seller).

## 5. Buyer Journey - Blindbox B2C

```mermaid
flowchart TD
    B0[Home] --> B1[Blindbox shop]
    B1 --> B2[Search, category, filters, sort]
    B2 --> B3[Product detail]
    B3 --> B4[Review brand, sealed condition, randomness, price, stock and returns]
    B4 --> B5{Available stock?}
    B5 -->|No| B6[Out-of-stock state; similar products or notify-me]
    B6 --> B1
    B5 -->|Yes| B7[Choose quantity]
    B7 --> B8[Add to cart or buy now]
    B8 --> B9[Review cart; refresh price and stock]
    B9 --> B10{Signed in?}
    B10 -->|No| B11[Sign in or create account; preserve cart]
    B11 --> B12[Address and delivery method]
    B10 -->|Yes| B12
    B12 --> B13[Review item, delivery fee and total]
    B13 --> B14[Choose demo/sandbox payment method]
    B14 --> B15[Confirm order]
    B15 --> B16{Backend rechecks stock and price}
    B16 -->|Changed/unavailable| B17[Explain exact change; edit cart and reconfirm]
    B17 --> B9
    B16 -->|Valid| B18[Create order: awaiting payment]
    B18 --> B19[Payment pending]
    B19 --> B20{Verified payment result}
    B20 -->|Failed| B21[Show failure; retry or select another method]
    B21 --> B14
    B20 -->|Unknown/pending| B22[Show payment processing; check status, do not duplicate charge]
    B22 --> B19
    B20 -->|Paid| B23[Shop picks and packs sealed item]
    B23 --> B24[Shipment and tracking]
    B24 --> B25{Delivered?}
    B25 -->|No/failed| B26[Delivery support and resolution]
    B25 -->|Yes| B27[Order complete]
    B27 --> B28{Issue with order?}
    B28 -->|No| B29[Rate/reorder]
    B28 -->|Yes| B30[Request support/return/refund under policy]
```

### Blindbox buyer UI/UX features

- **Discovery:** search suggestions, categories/series/brands, filter by price and availability, sorting, clear-filter action, loading skeleton, and useful empty results.
- **Product card:** cover image, title/series, brand, price, stock state, wishlist control, and a clear detail action.
- **Product detail:** image gallery, brand/series, sealed status, price, stock, quantity selector, delivery estimate, seller identity (Hype2Hand), return policy, and primary add-to-cart/buy-now actions.
- **Randomness disclosure:** explain whether the user selects a specific variant, receives a random variant, can receive duplicates, and whether rare variants exist. Never imply a guaranteed specific inner item unless the SKU/selection supports it.
- **Cart:** quantity changes, remove, subtotal, delivery estimate, total, price/stock refresh, preserve cart across sign-in, and prevent checkout with stale/out-of-stock quantity.
- **Checkout:** address selection/edit, delivery method, payment option, full cost breakdown before final confirmation, and a clear order summary.
- **Order center:** payment state, preparation, shipped, delivery, completion, cancellation/refund/support state, tracking information, and contact action.
- **Issue handling:** separate “random result as disclosed” from “wrong item, missing item, opened/damaged seal, damaged shipment, or defective item.” Evidence upload and policy outcome should be understandable.

## 6. Shop Operator Journey - Blindbox B2C

```mermaid
flowchart TD
    S0[Shop operations dashboard] --> S1[Manage catalog and stock]
    S1 --> S2[Create/update product, images, price, SKU and disclosure]
    S2 --> S3[Validate required data and preview customer page]
    S3 --> S4[Publish or update catalog]
    S0 --> S5[Orders awaiting verified payment]
    S5 --> S6{Payment verified?}
    S6 -->|No| S7[Keep order out of pick/pack queue]
    S6 -->|Yes| S8[Reserve/decrement stock and create fulfillment task]
    S8 --> S9[Pick and pack sealed product]
    S9 --> S10[Record carrier and tracking]
    S10 --> S11[Update shipment status]
    S11 --> S12[Handle exception, cancellation or support request]
```

Operator UI should provide catalog status, low-stock indicators, orders awaiting action, packing/shipping tasks, and exception queues. Catalog updates must not silently change a buyer's already-confirmed order terms.

## 7. Administrator Journey - Blindbox B2C

```mermaid
flowchart TD
    A0[Admin console] --> A1[Role-checked sign-in]
    A1 --> A2[Review catalog, stock alerts, orders and support queue]
    A2 --> A3{Select case}
    A3 -->|Catalog/content report| A4[Inspect item and evidence]
    A4 --> A5[Approve, request correction, hide, or reject with reason]
    A3 -->|Payment/order exception| A6[Inspect order and verified payment events]
    A6 --> A7[Apply permitted cancel/refund/support action]
    A3 -->|User report/dispute| A8[Review evidence and policy]
    A8 --> A9[Record resolution, reason and notifications]
    A5 --> A10[Audit log and notify affected user]
    A7 --> A10
    A9 --> A10
```

Admin screens should distinguish permitted actions from read-only inspection. Exceptional refunds, stock corrections, and account restrictions need permission checks, a reason, and an audit record.

## 8. Buyer Journey - C2C Auction

```mermaid
flowchart TD
    C0[Home] --> C1[Auction discovery]
    C1 --> C2[Search, category/condition/price filters and sort]
    C2 --> C3[Item detail: real photos, defects, seller, shipping and rules]
    C3 --> C4[Sign in and review bidder rules]
    C4 --> C5[Enter bid]
    C5 --> C6[Confirm exact bid and purchase obligation]
    C6 --> C7{Backend checks server time, auction and minimum bid}
    C7 -->|Below current minimum, still live| C8[Show current minimum; focus bid field]
    C8 --> C5
    C7 -->|Auction ended| C9[Stay on item detail and show ended result]
    C7 -->|Accepted| C10[Show leading/outbid state and notify]
    C10 --> C11{Auction still live?}
    C11 -->|Yes| C3
    C11 -->|No| C9
    C9 --> C12{This buyer won?}
    C12 -->|No| C13[Show lost result and similar live auctions]
    C12 -->|Yes| C14[Show winning bid, fees, total and payment deadline]
    C14 --> C15{Buyer action before deadline}
    C15 -->|Pay now| C16[Checkout and payment]
    C15 -->|Payment issue| C17[Contact support; show actual deadline/pause state]
    C15 -->|No action until expiry| C18[Mark unpaid/expired and notify buyer and seller]
    C16 --> C19{Payment verified?}
    C19 -->|Failed| C20[Keep awaiting payment; explain retry]
    C20 --> C16
    C19 -->|Unknown| C21[Show processing; reconcile payment before retry]
    C21 --> C16
    C19 -->|Paid| C22[Seller is authorized to ship]
    C22 --> C23[Track C2C seller shipment]
    C23 --> C24[Delivered, completion or dispute]
    C18 --> C25[Seller chooses relist/close/eligible second chance]
```

### Auction buyer UI/UX features

- **Discovery:** upcoming/live/ended tabs; search, category, condition, price range, ending-time filters; sort by ending soon/current price; empty-filter recovery.
- **Item detail:** multiple real photos, honest condition/defect fields, seller profile, current bid, minimum next bid, bid step, end time in local timezone, shipping estimate, auction rules, and report action.
- **Bid interaction:** sign-in gate, inline minimum-bid calculation, exact amount confirmation, clear binding/commitment wording, pending response, accepted/outbid/leading results, and protection from duplicate submission.
- **Live update:** refresh current bid and status after a rejected/stale bid. Keep the user on the item page; never send an ended auction back to an active bid form.
- **Winner center:** result, full amount due, disclosed fees, payment deadline, reminders, payment retry/support actions, expiry outcome, and appeal route if the policy supports one.
- **Trust:** accessible bid history, seller/item reports, order/tracking states, and a clear separation between platform status and seller-shipment status.

## 9. Seller Journey - C2C Auction

```mermaid
flowchart TD
    T0[Seller Hub] --> T1[Sign in and open own dashboard]
    T1 --> T2[Create listing]
    T2 --> T3[Choose category and upload real photos]
    T3 --> T4[Describe condition, defects, included items and provenance if known]
    T4 --> T5[Set starting price, bid step, schedule and shipping terms]
    T5 --> T6[Preview buyer-facing listing and save draft]
    T6 --> T7{Validation complete?}
    T7 -->|No| T8[Field-level errors; preserve entered data]
    T8 --> T6
    T7 -->|Yes| T9[Submit for moderation]
    T9 --> T10{Moderation outcome}
    T10 -->|Changes requested/rejected| T11[Show reason; edit and resubmit]
    T11 --> T9
    T10 -->|Approved| T12[Scheduled/live auction]
    T12 --> T13[Monitor time, current bid and listing status]
    T13 --> T14{Auction outcome}
    T14 -->|No eligible bid| T15[Close or relist]
    T14 -->|Winner; payment pending| T16[Wait; do not ship]
    T16 --> T17{Payment verified before deadline?}
    T17 -->|No| T18[Unpaid expiry; choose relist/close/allowed second chance]
    T17 -->|Yes| T19[Receive shipment task and dispatch deadline]
    T19 --> T20[Pack item and enter tracking]
    T20 --> T21[Track delivery and resolve support/dispute]
```

Seller Hub feature list: draft/listing status, photo upload and ordering, validation, preview, moderation reason, auction dashboard, current bid and remaining time, orders awaiting shipment, dispatch deadline, tracking update, unpaid-expiry choices, and support/dispute history.

## 10. Administrator Journey - C2C Auction

```mermaid
flowchart TD
    M0[Admin/moderation console] --> M1[Role-checked sign-in]
    M1 --> M2[Queue: pending listings, reports, disputes, unpaid/late orders]
    M2 --> M3{Choose case type}
    M3 -->|Listing| M4[Review photos, description, prohibited-item rules]
    M4 --> M5[Approve, request edit, reject or restrict with reason]
    M3 -->|Auction integrity| M6[Review bid/audit timeline and server timestamps]
    M6 --> M7[Apply only policy-authorized intervention]
    M3 -->|Payment/shipping dispute| M8[Review verified payment and delivery evidence]
    M8 --> M9[Record resolution or escalate]
    M5 --> M10[Notify affected parties and write audit event]
    M7 --> M10
    M9 --> M10
```

Admin must not directly edit the winning bidder or fabricate payment/shipment state. Administrative resolution is a separate, reasoned, auditable action.

## 11. Shared UI Shell, Separate Domain Workflows

```mermaid
flowchart TB
    Shell[Shared Hype2Hand design system and navigation]
    Shell --> Catalog[Shared search, filters, cards and image gallery]
    Shell --> IdentityUI[Shared account, address and notification UI]
    Shell --> SupportUI[Shared support entry and case status]
    Shell --> BlindboxUI[Blindbox-specific product, cart and shop order screens]
    Shell --> AuctionUI[Auction-specific listing, bid and auction order screens]

    BlindboxUI --> ShopFulfillment[Hype2Hand pick, pack and ship]
    AuctionUI --> C2CFulfillment[Seller packs and ships]
    ShopFulfillment --> SharedTrackingUI[Shared tracking component with explicit sender/policy]
    C2CFulfillment --> SharedTrackingUI
```

Share design tokens, navigation, auth, generic form controls, address forms, notifications, and tracking presentation. Do not force both business lines into one ambiguous product type or one fulfillment rule.

## 12. Backend Module Boundaries

Suggested package layout (names are proposals; keep it simple until code exists):

```text
backend/
  app/
    main.py                 # FastAPI composition and router registration
    core/                   # configuration, auth primitives, errors, logging
    identity/               # users, sessions, role/permission checks
    blindbox/               # catalog, SKU, stock, cart and B2C order rules
    auction/                # listings, moderation status, bids, close/winner rules
    orders/                 # order identifiers and shared read models; domain owns transitions
    payments/               # payment adapter, callbacks, reconciliation
    fulfillment/            # separate shop and C2C fulfillment policies
    moderation/             # catalog/listing reports and decisions
    support/                # return, refund, complaint and dispute cases
    notifications/          # in-app/email message records and delivery
    audit/                  # high-impact action history
    jobs/                   # idempotent scheduled jobs
```

Modules communicate through explicit service methods and typed request/response contracts. A module must not update another module's tables directly. Keep separate tables/ownership for Blindbox inventory/orders and auction listings/bids/orders, even if a common API response presents orders in one account screen.

## 13. Core State and Transaction Rules

### Blindbox order

```mermaid
stateDiagram-v2
    [*] --> Cart
    Cart --> AwaitingPayment: Recheck price/stock and create order
    AwaitingPayment --> PaymentPending: Start checkout
    PaymentPending --> Paid: Verified success event
    PaymentPending --> PaymentFailed: Verified failure
    PaymentFailed --> PaymentPending: Explicit retry
    PaymentPending --> PaymentUnknown: Timeout/ambiguous response
    PaymentUnknown --> Paid: Reconciliation confirms payment
    PaymentUnknown --> AwaitingPayment: Provider confirms no charge
    Paid --> Processing: Shop starts picking/packing
    Processing --> Shipped: Carrier handoff recorded
    Shipped --> Delivered: Delivery confirmed
    Delivered --> Completed: Completion policy satisfied
    AwaitingPayment --> Cancelled: Payment window expires or buyer cancels under policy
    Paid --> RefundPending: Authorized cancellation/return
    RefundPending --> Refunded: Refund provider confirms
```

Stock decrement/reservation must be atomic with order creation or use a defined short reservation expiry. Payment retries use a stable order/payment-attempt identifier and reconcile ambiguous outcomes before creating another charge. A payment return URL alone does not mark the order paid.

### Auction and winning order

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingModeration: Seller submits
    PendingModeration --> Draft: Changes requested
    PendingModeration --> Scheduled: Approved
    Scheduled --> Live: Server time reaches start
    Live --> EndedNoWinner: End time passes without valid bid
    Live --> EndedWinner: End time passes with valid winning bid
    EndedWinner --> AwaitingWinnerPayment: Create auction order and deadline
    AwaitingWinnerPayment --> PaymentPending: Winner starts checkout
    PaymentPending --> PaidAwaitingSellerShipment: Backend verifies payment
    PaymentPending --> AwaitingWinnerPayment: Failure or verified no-charge retry
    AwaitingWinnerPayment --> PaymentUnknown: Ambiguous provider result
    PaymentUnknown --> PaidAwaitingSellerShipment: Reconciliation confirms paid
    PaymentUnknown --> AwaitingWinnerPayment: Reconciliation confirms not paid
    AwaitingWinnerPayment --> UnpaidExpired: Deadline expires
    PaidAwaitingSellerShipment --> Shipped: Seller records carrier handoff
    Shipped --> Delivered: Carrier/delivery confirmation
    Delivered --> Completed: Completion/dispute window ends
    UnpaidExpired --> Relisted: Seller explicitly chooses relist
    UnpaidExpired --> SecondChancePending: Policy permits; next bidder explicitly accepts
    SecondChancePending --> AwaitingWinnerPayment: New buyer accepts offer and deadline starts
    UnpaidExpired --> Closed: Seller closes listing
```

The system must not silently transfer a win to the next bidder. The second-chance route is optional, requires an explicit seller action and buyer acceptance, and is not enabled until its policy is approved.

## 14. API and Data Ownership Outline

Illustrative resource groups (not a frozen endpoint contract):

- Public catalog: `/api/v1/blindboxes`, `/api/v1/auctions`, `/api/v1/listings/{id}`
- Buyer: `/api/v1/cart`, `/api/v1/orders`, `/api/v1/me/auctions`, `/api/v1/me/notifications`
- Shop operator: `/api/v1/shop/products`, `/api/v1/shop/inventory`, `/api/v1/shop/orders`
- C2C seller: `/api/v1/seller/listings`, `/api/v1/seller/auctions`, `/api/v1/seller/orders`
- Admin: `/api/v1/admin/moderation`, `/api/v1/admin/reports`, `/api/v1/admin/disputes`
- Payment callbacks: `/api/v1/payments/provider-callbacks/{provider}`

Use pagination and stable IDs; return explicit domain state and permitted next actions. Validate authorization against the authenticated user and resource owner. Apply rate limits to sign-in, bidding, listing upload, and payment initiation.

## 15. MVP Feature Priorities

### Required MVP

- Shared home/navigation and buyer account.
- Blindbox browse/detail/cart/checkout simulation/order tracking.
- C2C auction browse/detail/bid, server-side bid validation, auction close, winner payment simulation, unpaid expiry, seller listing and shipment update.
- Blindbox shop operator screens for product/stock and paid-order fulfillment.
- Admin screens for listing moderation and basic support/dispute handling.
- Explicit success, empty, loading, validation, stale-state, permission, payment-pending/unknown, and error screens.
- Audit trail for bid, auction close, payment status, moderation, refund, and order-status changes.

### Defer unless time/requirements require them

- Real escrow or split payouts, saved cards, complex vouchers, livestream, chat, ad marketplace, advanced seller analytics, recommendation ML, microservices, and real-time WebSocket bidding.

## 16. Open Decisions Before Implementation

| Decision | Why it matters | Proposed next step |
|---|---|---|
| Blindbox selection/randomness and duplicate rules | Product detail, fulfillment, and complaint policy | Define exact customer-facing disclosure per SKU/series |
| Stock reservation and unpaid checkout expiry | Prevent overselling and stale carts | Select a short reservation policy and test concurrent checkout |
| Blindbox cancellation/returns/refunds | Determines order states and support UI | Write concise policy with sealed/opened/defective cases |
| Auction payment deadline and non-payment consequence | Determines buyer reminders, seller queue, and account sanctions | Approve a deadline and appeal route; sanctions remain proposed until approved |
| Auction timing, bid step and anti-sniping | Determines bid validation and scheduler | Confirm rules before building auction close behavior |
| C2C shipment fee, dispatch deadline and dispute evidence | Determines checkout total and seller fulfillment | Define MVP assumptions and disclose them at item detail/checkout |
| Payment mode | Affects implementation, secrets and deployment | **Confirmed for MVP:** clearly labeled simulated payment; sandbox/live payment is not selected |
| Database/media services | Affects deployment and cost | Verify Render/Vercel-compatible provider/account constraints |

## 17. Verification Checklist

- [ ] Buyer can purchase an available Blindbox; simultaneous checkout cannot sell more stock than available.
- [ ] Product page discloses sealed/random attributes accurately and returns policy is reachable before purchase.
- [ ] Payment failure, timeout/unknown, duplicate callback, cancellation, refund, and delivery exception have truthful UI states.
- [ ] Buyer cannot bid while signed out or after auction close; concurrent bids are serialized/validated against current state.
- [ ] Auction close is server-side and idempotent; one eligible winner/order is created.
- [ ] A winning buyer who does not pay reaches a real expiry state; seller is not told to ship before payment confirmation.
- [ ] Second-chance offers require explicit seller action and buyer acceptance.
- [ ] C2C seller can access only their own listings/orders; admin actions are permission checked and audited.
- [ ] Blindbox and C2C shipment journeys show the correct sender, fees, and policy.
- [ ] Desktop/mobile layouts and keyboard/accessibility states are tested for all six role journeys.

## 18. Readiness

- **Design and implementation:** The architecture has been implemented as a coursework MVP. Backend tests, schema drift check, frontend lint/build, local checkout/bid browser flows, and public production storefront/catalog loading have been verified.
- **Deployment caveat:** The public Vercel Production domain is reachable; preview URLs remain protected. Exact Vercel/Render deployed commit hashes and production account/checkout/bid flows still require verification in provider logs and controlled end-to-end testing.
- **Handoff:** Suitable for continuing integration and coursework evidence. Do not enable real payments, sanctions, refunds, or unapproved auction policy until rules and provider behavior are confirmed.