# Hype2Hand - Project Handoff and Progress

## Why This File Exists

Use this file to understand **what is true now, what has been decided, what remains, and what to do next** when continuing the project. Update it when project state changes.

This is not the project README:

- `PROJECT_PROGRESS.md` is a working handoff/status record. It may change often and records open questions, blockers, milestones, and next actions.
- `README.md` is for the repository's stable overview and commands for installing, running, testing, and deploying the application. It has now been created; do not use it as a substitute for this progress file.

## Start Here

Hype2Hand is an e-commerce website with two separate business lines:

1. **Blindbox shop:** Hype2Hand sells sealed, brand-packaged Blindbox directly to consumers (B2C; E-tailer). Hype2Hand owns stock, packs, and ships these orders.
2. **Second-hand auctions:** users list and bid on pre-owned goods (C2C; Market Creator). The individual seller owns and ships the item.

The current coursework scope is **Part 3.2: a functioning e-commerce presence** and **Part 3.3: payment, security, and information policies**. The project needs both working user journeys and the written/report evidence for them.

## Repository Snapshot

Last checked: **2026-12-05**.

| Item | Observed state |
|---|---|
| Local Git repository | Exists at the workspace root |
| Branch and latest push | Branch `main`; latest pushed commit is `881dc24` (`cập nhật`) |
| Git remote | `origin` points to `https://github.com/luong006/E-commerce.git` |
| GitHub sync | `HEAD` and `origin/main` both point to `881dc24` (0 ahead/0 behind); implementation updates are committed and pushed |
| GitHub Desktop | Installed (`github-desktop` command available); user pushes commits through GitHub Desktop |
| Node.js/npm | Installed locally; Node `v26.14.0`, npm `11.21.3`; `apps/web` dependencies installed |
| Python | Python 3.14.10 available; FastAPI, SQLAlchemy, Alembic, psycopg and Redis client installed in ignored `apps/api/.venv` |
| Application source | Backend includes auth/RBAC, Blindbox commerce, auction bid/settlement, seller onboarding/listing moderation, shop inventory operations, optional Redis cache, H²H wallet, session passes and journal; frontend is the Figma Make storefront (Next.js 16 App Router) with real FastAPI data for shopping, Blindbox, auctions/rooms, wallet, passes and journal |
| Database ERD/schema | 34 mapped business tables in migration `0001_h2h_initial`; schema is applied to Render PostgreSQL and matches ORM metadata |
| Backend quality gate | Backend compile passes; full suite passes 33/33 tests across database, auth/RBAC, Blindbox, seed, auction, shopping, journal comments, role workflows and cache; `alembic check` reports no schema drift |
| Frontend quality gate | Figma Make storefront installed under `apps/web`; `npm run lint` passes; `npm run build` passes on Next.js 16.5.0 |
| Redis/cache | Optional Redis adapter is fail-open; catalog cache has a short TTL and cache-unavailable tests pass. No Redis service/`REDIS_URL` is configured on Render yet; PostgreSQL remains authoritative |
| Render Web Service | URL `https://e-commerce-7l62.onrender.com`; latest check on 2026-12-03: `/health` returns `{"status":"ok","service":"hype2hand-api"}` and `/health/ready` returns `{"status":"ready","service":"hype2hand-api","database":"ok"}` after Free cold start |
| Render Free Postgres | `hype2hand-db`, Singapore; upgraded from `0001_h2h_initial` to `c9a41e7d2b63` and seeded on 2026-12-05. Current data: 5 curated Blindbox boxes (7 SKUs), 200 auction listings/sessions, 5 rooms with 20 lots, 200 re-commerce products with 600 images. A pre-rollout JSON data snapshot is at `/tmp/opencode/render_data_backup.json` on the development machine |
| Render Free expiry | Database expires 2027-01-02 and has no backups; export before expiry |
| Vercel | Production domain `https://ecommerce-seven-tau-47.vercel.app/` is assigned in Vercel Domains and was opened publicly on 2026-12-03; storefront, Blindbox catalog and auction listing data all loaded. Preview deployment URL `https://ecommerce-844tn7jss-luong4.vercel.app/` redirects to Vercel SSO because preview Deployment Protection remains active. Root Directory is `apps/web`, Framework Preset is Next.js, and Output Directory override is disabled. |

Commit history: `6eadc36` introduced the web/API starter; `e6aeaa7` added initial Blindbox/demo seed work; `ec30739` added auction API/tests; latest pushed commit observed in this workspace is `881dc24`. Backend lives under `apps/api/`; there is no root-level `api/` folder. Course files under `tai-lieu/` remain ignored. Inspect `git status --short --branch` before any staging.

## Decisions and Proposals

| Topic | Status | Current understanding |
|---|---|---|
| Business scope | Confirmed | Blindbox B2C/E-tailer plus second-hand auction C2C/Market Creator |
| Frontend | Agreed direction | React with Next.js; TypeScript is the proposed default; Node.js/npm are the build/runtime tools |
| Backend | Agreed direction | Python with FastAPI |
| Hosting | Agreed direction | Frontend on Vercel; backend on Render; deploy from GitHub after connecting the repository |
| Backend shape | Proposal | One modular FastAPI service for MVP; do not split into microservices without a measured need |
| Data/media | Partially decided | Render Free PostgreSQL for coursework/demo; object storage provider still open |
| Payments | Open | Clearly labelled simulation is the MVP recommendation; sandbox/live payment is not selected |
| Auction policy | Open | Payment deadline, minimum bid, anti-sniping, cancellation, unpaid-winner handling, appeal, and second-chance rules need project-owner approval |
| Blindbox policy | Open | SKU-level randomness/duplicate disclosure, stock reservation, cancellation, returns, and refunds need explicit rules |
| Seller onboarding | Proposed | Buyer keeps their account and gains C2C seller capability after completing an onboarding checklist; verification/review may be simulated for coursework |

## Existing Project Documents

- [System architecture](HYPE2HAND_SYSTEM_ARCHITECTURE.md): components, module boundaries, deployment topology, and transaction-state rules.
- [Final user-flow diagrams](HYPE2HAND_USER_FLOWS_FINAL.md): Blindbox buyer/operator/admin, Buyer-to-C2C-Seller onboarding, auction buyer/seller/admin, and shared UI/fulfillment.
- [Database ERD](HYPE2HAND_DATABASE_ERD.md): source design for tables, relationships, constraints, indexes, and transaction boundaries.
- Database schema implementation is complete. Backend vertical slices now include Blindbox, auction bid/settlement, auth/RBAC, seller/moderator/operator workflows, and optional cache; finish frontend user journeys and end-to-end gates before calling the coursework MVP complete.
- Course sources are under `tai-lieu/`; the whole folder is ignored by Git.
- `.gitignore` also excludes local skill/workspace configuration, secrets, and common build/cache folders. Verify new rules with `git check-ignore`; ignore rules do not remove files already committed.

## MVP Delivery Pipeline

Use this sequence for each implementation slice. Do not start the next gate until the current gate is green; on failure, fix only that slice and rerun its gate plus the full regression suite.

1. **Gate A - Contract and scope:** map the user journey to the approved Part 3.2/3.3 flow, API contract, role, data ownership, states, and policy assumptions. Mark unapproved rules as demo assumptions.
2. **Gate B - Backend implementation:** implement the smallest vertical slice; authorization and resource ownership are enforced server-side; financial/inventory history is immutable; external effects are idempotent.
3. **Gate C - Backend tests:** run `cd apps/api && .venv/bin/python -m compileall -q app tests scripts` and `.venv/bin/python -m pytest -q tests/test_database_contract.py tests/test_blindbox_mvp.py tests/test_seed_demo.py tests/test_auction_mvp.py tests/test_auth_mvp.py tests/test_role_workflows_mvp.py tests/test_cache_mvp.py`. Current baseline: **21 passed**.
4. **Gate D - Schema:** run `.venv/bin/alembic -c alembic.ini check` against configured `DATABASE_URL`; if a schema migration is required, test upgrade/downgrade/re-upgrade on a disposable DB first. Never downgrade Render as part of routine validation.
5. **Gate E - Frontend:** run `cd apps/web && npm run lint && npm run build`; exercise guest/buyer/seller/operator/moderator/admin behavior against a disposable or local API/database.
6. **Gate F - Integration:** verify CORS, auth ownership, order/payment state, inventory, bid/settlement, error/empty/loading states, and role permissions end-to-end. Use a test database; do not make test purchases/bids in the demo database unless explicitly intended.
7. **Gate G - Deploy:** inspect Git diff/status and ignored secrets; user reviews and commits/pushes through GitHub Desktop; verify Render/Vercel deploy commit, `/health`, `/health/ready`, API contracts, and frontend behavior. Record commit and evidence here.
8. **Gate H - Cache/performance:** only after correctness and integration pass, benchmark representative queries; keep PostgreSQL authoritative; add Redis only for derived/read data with TTL, bounded staleness, invalidation tests, and fail-open behavior. Do not cache authorization, payment, bid acceptance, inventory writes, or order state.

## Current Checkpoint

- Gates A-D have passed for database, auth/RBAC, Blindbox checkout/payment simulation, auction bid/settlement, seller/moderator/operator workflows, and optional Redis adapter: backend compile PASS, **21/21 tests PASS**, Alembic reports no schema drift.
- Frontend lint and production build pass. The current UI supports buyer registration/login/logout, persistent cart state, Blindbox checkout and simulated payment, auction detail/minimum-bid/bid submission, and role-aware account/dashboard UI.
- Local browser/API integration has passed for catalog loading, CORS, buyer registration, checkout/payment success and bid validation/submission.
- Buyer, Seller, Moderator and Shop Operator dashboards now have live API-backed views/actions; shipment and admin audit/dispute UI remain incomplete. No mobile viewport automation has completed.
- Latest pushed commit is `881dc24`. Public Vercel production domain `https://ecommerce-seven-tau-47.vercel.app/` now serves the storefront and loaded Render catalog/auction data in browser verification. Preview URL `https://ecommerce-844tn7jss-luong4.vercel.app/` remains Vercel-auth protected by design. Exact deployed commit hashes on Vercel and Render still need confirmation in provider deployment logs.

## Next Actions (Recommended Order)

1. Confirm Vercel and Render deployed commit hashes in provider logs; current public production storefront and Render catalog API are reachable.
2. Verify production registration/login, Buyer ownership, checkout/payment simulation and bid actions without making unintended demo purchases or bids.
3. Finish shipment tracking, support/refund/dispute and admin audit UI using approved demo assumptions.
4. Add frontend interaction tests and mobile browser QA for guest, buyer, seller, moderator, operator and admin paths.
5. Keep preview protection enabled; only the Vercel Production domain is intended for public access.
6. Provision Redis only if benchmark justifies it; set `REDIS_URL` as a secret and verify PostgreSQL remains authoritative.
7. Record deployed commit, tested URLs and remaining blockers in this file before handoff.

## Blindbox Expansion Plan - 2026-12-04

Owner-requested scope, staged so card artwork is reviewed before building the full card economy:

1. **Card visual approval:** create one representative digital card preview for each requested rarity and show the user before producing the full 64-card set. Card fronts should carry an original lucky message, serial/rarity treatment, and a distinct visual language per rarity.
2. **Confirm the 64-card distribution:** requested counts currently add to 62 (32 Normal + 16 Rare + 8 Legendary + 4 Ultra Legendary + 2 Secret). Do not invent the remaining two cards or pull odds. Confirm whether those two belong in another tier or whether one stated count should change. Confirm whether the counts describe unique designs, draw weights, or both.
3. **Card data and collection:** after visual/count approval, define card-set, card-template, pull/allocation, order-item allocation, and user-collection persistence. Random selection must be performed and recorded server-side, be idempotent per eligible paid order item, and never be fabricated by the frontend.
4. **Blindbox catalog:** add varied products/categories/themes (e.g. fashion, toys, art collectibles) using project-owned/appropriately licensed images; add category filtering against real catalog category IDs. Do not copy Shopee assets or source code; only use familiar commerce interaction patterns.
5. **Cart and checkout:** reproduce the reported add-to-cart failure with an authenticated and guest browser flow, inspect API/toast errors, and fix the root cause. Redesign checkout with address/contact, itemized subtotal/shipping/discount/total, and clearly separated bank-transfer/COD selections. Until real payment/operations exist, mark both methods as demo and never imply money was collected or delivery guaranteed. Confirm how bank-transfer and COD orders are acknowledged/fulfilled before production behavior is enabled.
6. **Verification:** test order-to-card allocation, rarity distribution, duplicate/idempotency behavior, buyer collection ownership, cart persistence, category filters, checkout totals and responsive interactions. Run Alembic checks and all backend/frontend gates; never seed or test purchases on production without explicit approval.

**Known design discrepancy:** user-stated rarity counts total 62, not 64. Pending owner clarification; the sample page must show the five named rarities without implying a finalized complete probability table.

**Known cart uncertainty:** the UI requires sign-in before cart synchronization although the API cart endpoint itself supports guest carts. Cart session and items persist locally, and a stale cart session is recreated only after API 401/404. Reported “cannot add to cart” must be reproduced with its user/auth state and visible API error before choosing a fix.

## Blindbox Card Design Review - 2026-12-04

- Added a review-only preview route at `/blindbox/cards-preview`, linked from H2H Mall. It shows five original rarity mockups (Normal, Rare, Legendary, Ultra Legendary, Secret), each with an example title, lucky message, serial, color treatment, and requested tier count.
- The preview is visual-only: it does not create an allocation or save a card to any account. Do not start the full 64-card catalog or random draw until the user approves the design and clarifies the count mismatch: `32 + 16 + 8 + 4 + 2 = 62`, not 64.
- Owner clarification: all 64 cards must have distinct names and distinct lucky messages; rarity must change the card's ornamental complexity, with the highest rarities visibly more intricate. The five mockups now use progressively richer rarity styling, and the preview copy explicitly requires unique content per eventual card. The full unique content set still awaits approval and a resolution for the two-card count gap.
- Root cause found for the reported add-to-cart blocker: frontend `syncSkuToCart()` demanded an authenticated user before using the guest-cart API. Removed that early auth gate so guests can add items; checkout remains authenticated and preserves the cart for sign-in. Browser verification with mocked catalog/cart endpoints passed: unauthenticated add increments the cart badge, opens the drawer, and shows sign-in only at checkout; no purchase was created.
- Existing database has carts, orders, order items, reservations, payment attempts, and buyer order listing, but no card catalog, allocation record, or user collection tables yet. Card schema/migration is intentionally pending approval of the preview and full rarity counts.
- Backend checkout still creates a `SIMULATED` payment attempt; real bank-transfer/COD processing is not implemented. To avoid falsely reporting payment, the public checkout UI now shows the two methods as not activated, disables order submission, and no longer exposes simulated success/failure actions or “demo payment” messaging. The legacy simulation API remains only for existing tests/internal development and is not exposed as customer-facing controls.
- Catalog status: seed data currently contains only two Blindbox products (`Midnight Collection` and `Spring Garden`) under one general Blindbox category. No multi-category fashion/toy catalog expansion or new product seed records have been added yet.
- Validation: frontend `npm run lint` and `npm run build` pass; Blindbox API regression passes (3 tests); preview route renders all five samples without horizontal overflow at 1440px and 390px. Guest cart behavior passes the isolated browser test. No production data was changed.
- Before implementing live payment, collect the beneficiary bank name/account/name and transfer reference-confirmation process, plus COD service area, fee, delivery/collection rules, failed-delivery handling, and who marks orders delivered/paid. Keep checkout blocked until these are agreed and covered by tests.

## 2026-12-03 Role Dashboard Update

- Added live dashboard read APIs for Buyer orders, active categories, Seller listings, Moderator queue, Shop inventory, Shop orders, and Shop shipment creation.
- Added dashboard UI for Buyer order history, Seller onboarding/listing creation, Moderator listing review, and Shop Operator inventory adjustments.
- Added role-restricted API enforcement and role-specific tab visibility.
- Browser verification confirmed the paid Blindbox order appears in the live Buyer dashboard.
- Full backend regression passes 21/21 tests.
- Frontend lint and production build pass after role dashboard implementation.
- Mobile viewport automation still needs Playwright browser tooling; the CSS breakpoint for 390–760 px is implemented and pending visual automation.

## Shopping and Auction Room Expansion - 2026-12-04

> Status note: earlier entries above are historical checkpoints. This latest checkpoint supersedes older statements about catalog size, card schema, and which work is still pending.

Owner-requested product direction:

- Add a **Mua sắm** storefront for recycled and pre-owned goods. Follow the supplied Shopee reference's shopping information hierarchy (campaign/category/product rails, product detail, cart/checkout, then reviews) while retaining Hype2Hand's visual style; do not copy Shopee brand assets or exact page artwork.
- Product detail includes images, condition/defect disclosure, seller, price, quantity, add-to-cart/buy-now, product description and star-rated buyer comments. Reviews must be linked to a completed purchase.
- Blindbox and Mua sắm share checkout presentation and payment choices, but keep inventory and order ownership separate. Payment is demo-only until a real provider and operational process are configured. COD must not be recorded as collected funds before delivery.
- Replace Blindbox filters with a typed price input plus ranges (<=100K, 100K–200K, 200K–500K, >500K) and categories (clothing, shoes, toys, jewelry and active catalog categories); remove the “Tồn kho nhiều” sort option.
- Auction format becomes a room containing at least 3–4 sequential lots. Require a configurable room-entry deposit, then a configurable winning-lot deposit before that winner may bid on the next lot. Return room-entry deposits after the room closes and persist all deposit/refund events.
- Bidding uses a server-authoritative 10–15 second countdown. Every 5 seconds the server advances callouts (current highest bid: first, second, third). Any accepted higher bid resets countdown and callout count. On the third unanswered call, close the lot to the highest bidder, pause room progression until the lot deposit is confirmed, then activate the next lot.

Reference images supplied by owner, saved locally for implementation review (reference only; not production product imagery):

| Reference | Image |
|---|---|
| Home and category grid | ![Home and categories](docs/references/shopping-ui/01-home-and-categories.png) |
| Top products | ![Top products](docs/references/shopping-ui/02-top-products.png) |
| Product discovery and recommendations | ![Product discovery](docs/references/shopping-ui/03-product-discovery.png) |
| Product detail / purchase controls | ![Product detail](docs/references/shopping-ui/04-product-detail.png) |
| Product description | ![Product description](docs/references/shopping-ui/05-product-description.png) |
| Ratings and reviews | ![Reviews](docs/references/shopping-ui/06-reviews.png) |
| Cart rows and quantity controls | ![Cart](docs/references/shopping-ui/07-cart.png) |
| Cart total and buy action | ![Cart summary](docs/references/shopping-ui/08-cart-summary.png) |
| Shopping landing layout | ![Shopping landing](docs/references/shopping-ui/09-shopping-landing.png) |

## Detailed Scope and Implementation Status - 2026-12-04

This is the active handoff for the owner's new three-part implementation request. Preserve the business goal and all customer-facing details below when continuing; implementation must remain backend/database-first.

### Original Product Idea

**Mua sắm:** Create a new storefront named exactly **Mua sắm** for recycled, upcycled, and pre-owned products. Use the supplied nine Shopee screenshots as layout/interaction references only, while retaining Hype2Hand typography, colors, product imagery, and branding. Do not copy Shopee logos, banners, or exact visual artwork.

Required Mua sắm customer journey:

1. A shopping landing page with category navigation, promotional/featured rows, top products, and product discovery/recommendations, following the reference hierarchy.
2. Product cards open a detail page with image gallery, title, price, seller, actual condition, defects, included items, stock, add-to-cart and buy-now controls.
3. Scrolling down reveals full product description and then a buyer review section with average star score, individual star ratings, comments, and review submission.
4. Only a buyer with a qualifying purchase can submit a review. Product quantity and availability are authoritative on the backend.

**Blindbox:** Remove “Tồn kho nhiều” from sort choices. Replace the old filter groups with a price section containing a manually entered amount/range and quick tiers `<=100K`, `100K–200K`, `200K–500K`, `>500K`, plus category filters for clothing, shoes, toys, jewelry and categories returned by the real catalog. Keep product randomness/seal disclosures and stock validation.

**Shared checkout:** Buying a product in Mua sắm or Blindbox must lead to the same checkout presentation and same available payment methods, address/contact fields, fee breakdown, and order confirmation states. Blindbox inventory/orders and re-commerce inventory/orders remain distinct backend domains. Bank transfer QR and COD confirmation are demo flows unless a provider/courier process is configured. A COD order must say money is due at delivery, not collected at order confirmation. A user clicking “I transferred” is not proof of a real bank transaction.

**Sequential auction room:** A room contains at least 3–4 lots and presents them one at a time in a defined order. Joining requires a configurable room deposit based on room/product value; record the deposit and refund it after room completion. A winner pays a configurable product deposit after a lot closes and before the next lot becomes bid-enabled. Each active lot uses a server-authoritative 10–15 second timer. Every 5 seconds announce the current highest amount as call 1, 2, then 3. Any accepted higher bid resets timer and call count. At the third unanswered call, close the lot to the highest bidder; wait for product-deposit confirmation before advancing. Record room deposits, product deposits, refunds, winning bid, and remaining order balance as durable database events.

### Reference Images

The nine owner-supplied screenshots are saved under `docs/references/shopping-ui/`; they are review-only reference files, not site assets:

| File | Reference content |
|---|---|
| `01-home-and-categories.png` | Shopee-style campaign header and category grid |
| `02-top-products.png` | Top-products/flash-sale row |
| `03-product-discovery.png` | Product discovery and recommendations |
| `04-product-detail.png` | Product gallery, price, variants, shipping, purchase controls |
| `05-product-description.png` | Product details/description |
| `06-reviews.png` | Star summary and written reviews |
| `07-cart.png` | Cart rows, quantity and remove controls |
| `08-cart-summary.png` | Voucher/total/buy action |
| `09-shopping-landing.png` | Overall Mua sắm page composition |

### Backend and Database Progress

- Added ORM models for `RecommerceProduct`, product images, shared-cart line items, re-commerce orders/order items, and purchase-linked star reviews.
- Added auction room, ordered room lots, room participant deposits, and append-only deposit/refund events. Existing `AuctionSession` and `Bid` remain the source of truth for each lot's bid history.
- Extended `PaymentAttempt` to reference exactly one of Blindbox, auction, or re-commerce orders. Shipment/support retain their original two-order XOR contract.
- Added `AuctionOrder.deposit_paid_minor` so the final order records deposit paid and payment attempts can represent the remaining balance.
- Added FastAPI shopping endpoints for categories, searchable/price-filtered product catalog, detail/reviews, guest cart CRUD, checkout, order confirmation, and review submission restricted to buyers with a qualifying order.
- Added FastAPI room endpoints for moderator/admin room creation, room/list/lot reads, participant join, demo entry-deposit confirmation, server clock/callout tick, room participation lookup, per-session bid gating, winner product-deposit confirmation, room progression, and simulated return of room-entry deposit after the last lot.
- `apps/api/scripts/seed_demo.py` now owns idempotent demo seed functions for **200 Blindbox items across 10 categories** (10 base items x 2 catalog editions), **200 auction listings/sessions**, and **200 Mua sắm product records with 600 gallery images** (20 per category). The shopping seed function reports changes per created product/image, so its number is larger than the product count; verify exact counts through `tests/test_seed_demo.py`.
- Migrations: `c43ef407ab24_add_recommerce_and_auction_rooms.py` and `8e02a0f26b7b_track_auction_lot_deposits.py`. Both were exercised on disposable SQLite, including `upgrade head`, `alembic check`, `downgrade c43ef407ab24`, and re-upgrade. Do not run these migrations against Render until owner reviews/deploys them.
- Backend compile and regression status at this checkpoint: **27 tests passed** across database, Blindbox, seed, auctions including room deposits, auth, role workflows, cache, and shopping. Tests ran locally; no production data was changed.
- Payment/deposit actions are explicitly simulated. No live bank verification, COD collection, escrow, or actual refund exists. The demo UI/API must keep that distinction visible.

### Frontend Progress and Open Work

- Added `/shopping` catalog page and product detail route/components with category and price/search controls, product information, image presentation, add-to-cart, cart drawer, COD/bank transfer demo options, and purchase-verified reviews.
- Added shopping navigation entry and provider in the application shell.
- Blindbox filter UI has been changed: no stock sort, price input/range options, and category aliases mapped to catalog groups. Confirm all bounds/labels match the exact requested ranges and test category matching after frontend lint is green.
- Added `/auctions/rooms` room discovery and `/auctions/rooms/[roomId]` detail UI. Room detail displays lot order, server-persisted end time/callout, join/deposit state, bid control, winner deposit action, and a clear demo notice. It polls backend room state; the browser is not the source of timer/bid truth.
- **Current frontend blocker:** `npm run lint` fails with 2 errors in `apps/web/components/auction-room-detail.tsx`: `Date.now()` is invoked during initial render, and participant state is synchronously cleared inside an effect. Initialize the clock with a pure value and update it from the interval; derive absent participant state from token or update state only from async callbacks. Six `<img>` optimization warnings remain in shopping components; they are warnings, but replace with `next/image` or document why remote URL handling requires plain images.
- `npm run build` was not run after the latest room UI changes because the chained lint command stopped first. Run lint, fix the two errors, then run `npm run build` and inspect warnings.
- Shared checkout requirement is **not fully complete**: the Blindbox and Mua sắm checkout flows currently have separate drawer implementations. They offer the same high-level COD/bank-transfer choices but have not yet been refactored to one shared checkout component/contract. Unify the visible checkout steps and payment selection without combining their distinct cart/order/inventory models.
- No Playwright/browser QA has yet verified the new Mua sắm page, review submission, responsive layouts, room join/bid/countdown/deposit, or the full shared checkout. New API integration tests cover core backend behavior only.

### Requirement-to-File Implementation Map

Use this map as the concrete continuation checklist. “Implemented” means code/tests exist; it does not imply browser QA, real payment processing, or production deployment.

| Original requirement | Implemented at | Current state | Exact follow-up location |
|---|---|---|---|
| Mua sắm navigation and storefront for recycled/used goods | `apps/web/components/site-chrome.tsx`; `apps/web/app/shopping/page.tsx`; `apps/web/components/shopping-section.tsx` | Navigation, category tiles, search/price controls, product grid and product cards exist. Reference images are in `docs/references/shopping-ui/`. | Compare campaign/category/top-product/discovery layout to refs `01`, `02`, `03`, `09`; verify API empty/loading/error states and category counts in `shopping-section.tsx`. Current seed provides **10 product records**, one per category. If coursework/demo needs a denser shelf, extend `seed_shopping_products()` in `apps/api/scripts/seed_demo.py` to add more unique products per category and update `apps/api/tests/test_seed_demo.py`. |
| Product click opens detail with gallery, condition, seller, price, add/buy actions | `apps/web/app/shopping/[productId]/page.tsx`; `apps/web/components/shopping-product-detail.tsx`; `apps/api/app/shopping/router.py` | Detail API includes images, seller, condition/defects, included items, stock and reviews; detail route has quantity, cart and buy action. | Compare with `04` and `05`; verify missing-image/fallback, gallery interaction and mobile scroll order. Add frontend/browser test for both add and buy-now. |
| Product description followed by star rating/comments; only buyers review | `apps/api/app/shopping/router.py` (`GET/POST .../reviews`); `RecommerceReview` in `apps/api/app/db/models/marketplace.py`; `test_shopping_mvp.py`; detail component | Purchase-linked review and duplicate-review protection exist; backend test verifies successful and non-buyer paths. | Compare with `06`; browser-test 1–5 star selection, comments, empty reviews, aggregate updates and duplicate/unauthorized errors. Confirm review display refreshes after submit. |
| Shopping cart with quantity/remove, total and checkout | `apps/api/app/shopping/router.py`; `apps/web/components/shopping-store.tsx` (`ShoppingCartDrawer`); `apps/api/tests/test_shopping_mvp.py` | Guest cart uses shared guest cart session and backend quantity/stock checks; checkout creates separate re-commerce order/payment attempt. | Compare with `07` and `08`; verify cart survives reload/sign-in and out-of-stock changes. Validate fee totals against server response rather than only local subtotal. |
| Blindbox remove stock sort and replace filters | `apps/web/components/blindbox-section.tsx` (`SortOption`, `PRICE_RANGE_OPTIONS`, `QUICK_CATEGORY_FILTERS`, `BlindboxFilterControls`) | `stock_desc`/“Tồn kho nhiều” was removed. Manual min/max, four price tiers, and quick categories Quần áo/Giày/Đồ chơi/Trang sức exist. | Check bounds in `matchesPriceRange()` and min/max combine logic in `filteredCatalog`; align display labels exactly with owner intent. `Giày` currently has no dedicated `sourceSlugs`, so verify there are matching product records or seed a shoes category/product. Test reset, multi-filter combination, desktop sidebar and mobile drawer. |
| Same checkout presentation and payment choices for Blindbox and Mua sắm | Blindbox: `apps/web/components/cart-drawer.tsx`, `apps/web/components/store-context.tsx`; Mua sắm: `apps/web/components/shopping-store.tsx`; APIs: both routers | Both support COD and bank transfer/QR demo, but they have **separate drawer/forms and different markup/state handling**. Shared checkout requirement is not complete. | Extract a reusable checkout view (suggested `apps/web/components/checkout-panel.tsx`) for address, itemized summary, payment radio choices, QR, confirm state and truthful COD messaging; adapt both stores/drawers without merging order/cart models. Compare QR text/amount/order reference behavior. Test both product lines through the same component. |
| Room contains 3–4+ sequential auction products | Models: `AuctionRoom`, `AuctionRoomLot` in `apps/api/app/db/models/marketplace.py`; migration `apps/api/alembic/versions/c43ef407ab24_add_recommerce_and_auction_rooms.py`; routes in `apps/api/app/auction/router.py`; `test_auction_mvp.py` | Room creation validates at least 3 sessions, approved listings, unique sessions, and preserves caller lot order. | Add admin workflow/UI to create rooms from approved listing sessions; current room creation is backend-only and requires `MODERATOR`/`ADMIN`. Add tests for fewer than 3, >configured max, duplicate, non-approved and already-roomed sessions. |
| Entry deposit varies by room; refund after room | `AuctionRoom.entry_deposit_minor`; `AuctionRoomParticipant`; `AuctionRoomDepositEvent`; join/confirm/tick endpoints in `apps/api/app/auction/router.py` | Deposit amount configurable per room; explicit demo confirm; ledger records entry deposit and simulated refund after final lot. | Owner has not approved deposit tiers/formula. Add room setup policy (for example price bands) before claiming deposit is “based on value”; record actual payment-provider reference only when provider exists. Add tests for early close/cancel and unpaid/pending participants. |
| 10–15s timer, 5s first/second/third calls, reset on accepted higher bid | `AuctionRoom.countdown_seconds`/`callout_interval_seconds`; room tick and bid code in `apps/api/app/auction/router.py`; UI in `apps/web/components/auction-room-detail.tsx` | Settings constrained to 10–15s and 3–10s; default 15/5. Accepted bids reset lot end and callout count. Third timeout closes lot to current highest bidder, or advances no-bid lot. | **Reliability gap:** `POST /rooms/{id}/tick` performs timer transitions, but at present a joined browser polls it every 2 seconds; if no client is polling, room advancement/callouts can stall. Move tick/settlement to idempotent backend scheduler/job (or another server-triggered mechanism); UI should read/poll state only. Add persistent callout history if every “lần thứ 1/2/3” must be auditable/replayable across clients. Test concurrent tick idempotency and higher bid at callout boundary. |
| Winner deposits product before next lot; keep remaining payable balance | `AuctionRoomLot.product_deposit_minor`; `AuctionRoomDepositEvent`; `AuctionOrder.deposit_paid_minor`; migration `apps/api/alembic/versions/8e02a0f26b7b_track_auction_lot_deposits.py`; room test | Demo confirmation is required before next lot opens; creates auction order with total, deposit paid and payment attempt for remaining balance. | Add/verify user-facing post-room order payment/settlement and expiry policy. Verify product deposit is capped at winning price (DB constraint covers `deposit_paid_minor <= total_due_minor`) and define whether/how it is credited/refunded. Current demo confirmation is not proof of money received. |
| Auction room discovery and live participation UI | `apps/web/components/auction-room-section.tsx`; `apps/web/app/auctions/rooms/[roomId]/page.tsx`; `apps/web/components/auction-room-detail.tsx`; integrated by `apps/web/components/auction-section.tsx` | Discovery and room detail exist; route calls server APIs for join, entry-deposit confirm, tick, bids, and winner-deposit confirm. | Browser QA is outstanding. Room detail currently has two lint errors; fix `useState(Date.now())` to a pure initial value and remove synchronous `setParticipantState(null)` in effect (derive from token or set only from async response). Then run `npm run lint && npm run build`, verify membership persists after reload, timer/callout updates, bid reset, winning wait, and mobile layouts. |

### Verified Gates at This Checkpoint

- Backend compile: PASS.
- Backend regression: **27 passed** (`test_database_contract`, Blindbox, seed, auction including sequential room/deposits, auth, role workflows, cache, shopping).
- Disposable SQLite migration lifecycle: `upgrade head` PASS; `alembic check` reports no drift; downgrade to `c43ef407ab24` and upgrade to head PASS.
- Frontend: latest `npm run lint` FAILS on exactly 2 errors in `apps/web/components/auction-room-detail.tsx`; six `<img>` optimization warnings remain in shopping components. Production build has not yet been rerun after these changes.
- Production safety: no migration, seed, purchase, bid, deposit or refund was run against Render/Vercel production.

### Required Next Actions (Order Matters)

1. **Frontend quality gate:** fix the two room-detail lint errors in `apps/web/components/auction-room-detail.tsx`; run frontend lint and production build. Convert safe image elements in `shopping-section.tsx`, `shopping-product-detail.tsx`, and `shopping-store.tsx` to `next/image` or retain documented exceptions.
2. **Shared checkout:** extract shared UI from `apps/web/components/cart-drawer.tsx` and `apps/web/components/shopping-store.tsx` into a reusable component; keep the two backend order domains separate. Verify QR, order total/reference, payment-confirm demo text and COD due-on-delivery in both.
3. **Shopping UI:** inspect `/shopping` and `/shopping/[productId]` against reference images 01–09; exercise list/detail/cart/review, loading/empty/error states, and desktop/mobile. The current demo seed is 10 products (1 per category), not a full inventory catalog.
4. **Blindbox filters:** validate exact edges in `matchesPriceRange()` in `apps/web/components/blindbox-section.tsx`; verify `Giày` returns meaningful products, add a matching category/product if the current data produces an empty result, and test chip plus manual min/max combinations.
5. **Auction reliability:** implement a backend-owned scheduler/job for room ticks/callouts/close/refund so progression does not depend on browser polling. Persist callout events if the 1st/2nd/3rd announcements need an audit trail. Add role-checked room admin creation flow and payment/expiry policy for remaining balances.
6. **Integration and QA:** add browser tests for shopping checkout/reviews, shared payment presentation, guest cart persistence, room membership/deposit/bidding/countdowns/reload, and mobile layout. Run all backend tests, migration lifecycle and frontend lint/build against local/disposable services only.
7. **Handoff/deploy:** update this file with final QA evidence and outstanding policy assumptions. Do not apply migrations, seed catalog, or run purchase/bid/deposit flows on Render production without owner approval; user commits/deploys through GitHub Desktop.

## Continuation Checkpoint - 2026-12-04

This checkpoint records work completed after the preceding handoff section. It does not imply deployment; all changes remain local until reviewed and pushed.

### Completed

- Fixed the room-detail React lint patterns by making its initial clock pure and binding participant state to the active auth token. Added the missing `AuctionRoom.lot_count` frontend type and widened the quick-category slug set type to match API category strings.
- Added `CheckoutPanel` as the shared presentation for Blindbox and Mua sắm checkout: address/contact fields, subtotal/shipping/total, COD and bank-transfer demo choices, order confirmation and explicit payment caveats. Cart state, checkout calls, inventory and order models remain separate in their existing providers/APIs.
- Added an authenticated Blindbox COD confirmation endpoint. COD now transitions to `confirmed` / `due_on_delivery`, consumes its inventory reservation, and records the sale movement without marking payment as collected. The Blindbox payment simulator rejects COD orders; regression covers idempotency and rejects simulated COD payment. Bank-transfer simulation remains demo-only and is not a real bank verification.
- Corrected Mua sắm shipping submission to match the displayed rule: free above 500,000 VND, otherwise 30,000 VND.
- Corrected the Blindbox 200,000 VND boundary so it belongs only to the `>200K–500K` tier. Kept the 100-item seed size and changed one fashion-category Blindbox item to a secondhand sneaker so the `Giày` quick filter has matching catalog data.
- Extracted room transitions into a backend processor shared by the API route and a new background scheduler. The browser now refreshes room state but does not POST `/tick`. Callout interval is fixed at 5 seconds; room countdown remains configurable from 10–15 seconds. The scheduler is opt-in via `AUCTION_SCHEDULER_ENABLED=true` and currently scans active rooms once per second using DB row locks.

### Verification

- Backend compile: PASS. Full local/disposable regression: **28 passed**. Blindbox regression: **5 passed**; auction regression: **5 passed**; demo seed regression: **4 passed**.
- Frontend `npm run lint`: PASS, with **5 existing `<img>` optimization warnings** in shopping components. `npm run build`: PASS; route generation includes `/shopping`, `/shopping/[productId]`, and `/auctions/rooms/[roomId]`.
- Browser QA opened `/shopping` on the existing local Next server at `localhost:3001`; page rendered, but catalog requests failed CORS because API default permits `localhost:3000`. No API was started because the configured database target was not verified. Do not interpret this as successful end-to-end catalog QA.
- No production database, deployment, migration, seed, purchase, bid, deposit or refund was touched. No fresh Alembic drift/lifecycle check was run.

### Remaining Work / Deployment Notes

1. Configure `AUCTION_SCHEDULER_ENABLED=true` only on the intended API deployment after confirming its database and process topology. PostgreSQL row locks serialize concurrent ticks, but verify scheduler behavior under the actual Render worker/replica count. If the service scales to zero, no process can emit real-time callouts while stopped; persisted deadlines can be processed after restart.
2. `callout_count` and current due time are persisted on the room lot, but there is no append-only event row for each first/second/third call. Add callout history if an audit/replay trail is required.
3. Configure local API CORS for the chosen frontend port before repeating browser integration. Keep `DATABASE_URL` pointed at a disposable/local database; do not infer this from `.env` without checking the target safely.
4. Browser/mobile QA is still needed for the shared checkout in both product areas, guest cart persistence, reviews, category and price combinations, room deposits, timer reset and next-lot gating.
5. Review the existing public policy copy for escrow/provider/inspection claims against the actual demo-only implementation before public use. Production migrations/deploy hashes remain unverified.

### Production Blindbox Mismatch - 2026-12-04

- Browser-checked `https://ecommerce-seven-tau-47.vercel.app/blindbox` after the latest source commit. The deployed page renders the manual price controls and quick categories, but the catalog contains only the two legacy products `Midnight Collection Blindbox` and `Spring Garden Blindbox`.
- In the production filter drawer, quick category counts for Quần áo, Giày, Đồ chơi and Trang sức are all `0`; only the legacy `Blindbox` category has 2 products. Thus the interface shell exists but the live customer experience does not yet match the intended multi-category secondhand/recycled Blindbox catalog.
- Local source now contains the 100-item/10-category Blindbox seed and a sneaker matching Giày. The production database has not been seeded or otherwise modified. Do not run `seed_blindboxes()` against Render without explicit owner approval and a reviewed, safe deployment/data plan.
- Current Git observation: `main` and `origin/main` both point to `6d329e5`, working tree clean. This does not independently confirm the exact Vercel/Render deployment hashes. Next required gate is owner approval for a targeted production data rollout, then verify category/product counts and filters on the public URL.

## Shopping Reference Alignment - 2026-12-04

Owner asked for a detailed comparison against all nine images in `docs/references/shopping-ui/`. The public `/shopping` page was also checked: its browser requests to Render are blocked by CORS (`https://ecommerce-seven-tau-47.vercel.app` is missing from the API `CORS_ORIGINS` response). This prevents real catalog/cart integration QA on production; it is separate from the UI implementation.

### Reference-to-implementation comparison

| Reference | Expected information hierarchy | Current local implementation / remaining caveat |
|---|---|---|
| `01-home-and-categories.png` and `09-shopping-landing.png` | Campaign banner with secondary promo areas, service shortcuts, image-led category grid, then product sections | Replaced the editorial hero with a two-part campaign banner and two H2H promo tiles; added a four-item shortcut strip and ten image-led category tiles. Uses project-owned `/images/cat-*.jpg` assets and H2H palette, not Shopee artwork. |
| `02-top-products.png` | Horizontal product rail with image, title, price and quick action | Added “Hàng mới lên kệ” rail from actual API products in published order. No fake sale prices, sold counts or discount badges because the API does not provide them. |
| `03-product-discovery.png` | Featured store/promotion block, recommendations, then discovery list | Added an H2H curated band, a second “Gợi ý thêm” rail when there are more than six actual products, and retained search/price/category discovery below. Recommendations are generic catalog continuation, not personalized ranking. |
| `04-product-detail.png` | Gallery and thumbnails, title, star rating, price, seller, shipping, choices, quantity and purchase actions | Product detail already had image gallery, title, rating, price, seller, condition, stock, add/buy actions; this pass added explicit shipping-at-checkout and included-items rows. Product variants/coupon selection are not modeled for re-commerce products, so no fake choices are shown. |
| `05-product-description.png` | Separate product metadata and full description after purchase summary | Retained the dedicated detail section and added an explicit defects row alongside category, condition and included items. |
| `06-reviews.png` | Average score, star distribution, star filters, review list and submission | Added functional All/1–5-star filters using actual review rows/counts. Review submission remains restricted by backend qualifying-purchase checks. Review photos/videos are not part of the current review schema. |
| `07-cart.png` and `08-cart-summary.png` | Seller groups, item selection, unit price, quantity, line total, remove, voucher and persistent total/buy action | Added `/shopping/cart` with seller grouping, select all/seller/item, quantity controls, remove, selected subtotal/shipping/total and sticky buy bar. No voucher entry/discount is enabled because there is no voucher backend contract. |

### Backend/cart contract

- `POST /api/v1/shopping/checkout` accepts optional `selected_product_ids`; when omitted, behavior remains checkout-all for the drawer/older client. When supplied, it validates that all selected products belong to the cart, checks/reserves only those items, deletes only purchased cart lines, and leaves unselected lines intact.
- Added regression `test_checkout_only_consumes_selected_cart_products` for partial checkout and remaining cart contents. Backend full suite now passes **29 tests**.
- Frontend cart route calls the same `CheckoutPanel` used by Blindbox and retains the re-commerce-specific API/order domain.

### Verification and limitations

- Frontend `npm run lint` and `npm run build`: PASS; route `/shopping/cart` is generated. Five `<img>` optimization warnings remain on remote/runtime product images.
- Browser QA with local mocked API data: landing rendered 10 categories, 10 cards across product rails and 10 discovery cards; no horizontal overflow at 1440px or 390px. Product detail review filtering reduced the visible list to the selected rating; mobile detail had no horizontal overflow. Cart showed two seller-cart lines, selection updated total to 214,000 + 30,000 VND, shared guest checkout showed the same selected subtotal, and mobile cart/checkout had no horizontal overflow. No order was submitted.
- Live production `/shopping` still cannot load categories/products because Render CORS rejects the Vercel origin. Fix the Render `CORS_ORIGINS` setting and verify product seed before claiming this design/data is live. No production config, migration, seed or order was changed during this pass.

## Live-vs-Local Verification - 2026-12-05

This checkpoint compares the working tree against the deployed Vercel/Render product and records one local correctness fix.

### Local code

- Backend regression: **30/30 tests pass**; frontend `npm run lint` and `npm run build` pass with all expected routes.
- **Fixed auction countdown conflict:** seeded `AuctionSession` rows carry `anti_sniping_window_seconds=60` / `anti_sniping_extension_seconds=120`. `place_bid()` applied that extension after resetting a room lot's countdown, so a higher bid in a room could extend the lot to roughly two minutes instead of the required 10-15 seconds. The extension now applies only to standalone sessions (`room is None`); room lots rely on the room countdown + 5s callout cycle. Added a regression assertion in `test_auction_mvp.py` that fails without the guard.
- Uncommitted work still includes the callout-history migration (`b72d4b8c91e0`), entry-deposit-rate migration (`c9a41e7d2b63`), `core/shipping.py`, expanded shopping seed, selected-cart checkout, and the shared checkout UI.

### Live product (checked 2026-12-05)

- `GET /api/v1/shopping/categories` -> **500**.
- `GET /api/v1/shopping/products` -> **500**.
- `GET /api/v1/auctions/rooms` -> **500**.
- `GET /api/v1/blindboxes` -> **200**, but returns only the two legacy products (`Midnight Collection Blindbox`, `Spring Garden Blindbox`).
- `GET /api/v1/auctions` -> **200**, returning the old demo sessions.
- CORS for `https://ecommerce-seven-tau-47.vercel.app` is now present on 200 responses (`access-control-allow-origin` header observed). The earlier "CORS rejects the Vercel origin" note is superseded by the missing-schema finding.
- Live `/shopping` renders the new campaign/category/filter shell but shows "Đang cập nhật catalog" and no products. Live `/blindbox` renders the new filter UI but quick-category counts are 0 because only the legacy catalog exists. Live `/auctions` renders the room section shell but rooms cannot load.

### Root cause and next gate

- The deployed frontend and API routes are recent enough to expose the new features, but the Render PostgreSQL database has not applied the re-commerce/auction-room migrations (`c43ef407ab24`, `8e02a0f26b7b`) or the local head migrations, and the 100-item Blindbox + shopping catalog has not been seeded. Route presence (500 rather than 404) points to schema/data, not missing code.
- Required, in order: (1) owner reviews and commits/pushes the working tree; (2) confirm the Render deploy hash; (3) with explicit owner approval, run `alembic upgrade head` against the intended Render database; (4) run the idempotent demo seed; (5) re-check the five API endpoints above and the live `/shopping`, `/blindbox`, `/auctions` pages. Do not run migrations or seeds against production without that approval.

### Completion Pass - 2026-12-05

- Restored the `H2H RE-LOVED EDIT` curated band on `/shopping`. The working tree had replaced it with the trust strip; both now appear in the reference order (campaign → shortcuts → categories → newest rail → curated band → trust strip → rated rail → product discovery).
- Added `seed_auction_rooms()` in `apps/api/scripts/seed_demo.py`: **five** idempotent demo rooms ("Phòng đấu giá demo 01–05 · Đồ sưu tầm tuyển chọn"), each with **4 sequential lots**, a 5% value-based entry deposit (123,350–177,300 VND on the current seed), a 15s countdown, and 5s callouts. `main()` and `test_seed_demo.py` were updated; the seed skips approved sessions that already have bids or belong to another room.
- Verified end-to-end on a disposable SQLite database: `alembic upgrade head` applied all six migrations; `alembic check` reports **no schema drift**; the seed produced **200 Blindbox products/SKUs, 200 auction listings/sessions, 5 rooms with 20 lots, 200 re-commerce products and 600 images**.
- Backend regression: **30/30 tests pass**. Frontend `npm run lint` and `npm run build` pass.
- Production is still pending the same migration/seed/scheduler gate described above; the live 500s will remain until that runs.

### Auction Room Completion - 2026-12-05

- **Rooms now progress without browser `/tick` calls or a scheduler.** `GET /api/v1/auctions/rooms/{room_id}` runs the shared room processor before returning state. This is a read-through safety net for single-instance/demo deployments where `AUCTION_SCHEDULER_ENABLED` is off; the background scheduler remains the primary driver when enabled. Verified on a disposable SQLite DB: after entry-deposit confirmation the room starts at position 1, emits callouts 1/2/3, closes a no-bid lot, and advances to position 2.
- **Fixed an entry-deposit visibility bug.** The session factory sets `autoflush=False`, so marking a participant `active` was not visible to `_advance_room_if_entry_ready`'s participant count in the same transaction. The room therefore started on the next read instead of at confirmation. Added an explicit `db.flush()`; regression now asserts the room is `live` at position 1 immediately after `entry-deposit/confirm`.
- **Fixed duplicate callout sequence numbers.** When a delayed read caught up on two or more overdue callouts, the loop re-queried `MAX(sequence_number)` without flushing the pending rows, so both inserts used the same number and violated the unique constraint. The counter now increments locally across the loop. The test fixture now uses `autoflush=False`, matching production.
- **Room lots no longer appear twice.** `GET /api/v1/auctions` excludes sessions attached to an `AuctionRoomLot`, so the four seeded room lots appear only inside the room instead of also appearing as ended standalone lots on `/auctions`. Regression covers the exclusion.
- Verified end-to-end on a fresh disposable SQLite DB (`alembic upgrade head` + `seed_demo.py`): 200 Blindbox products/SKUs, 200 standalone auction sessions, 5 rooms with 20 lots, 200 re-commerce products and 600 images. `GET /api/v1/auctions/rooms` returns the rooms with value-based entry deposits and 4 lots each.
- Added the production rollout runbook at `docs/deploy/RENDER_ROLLOUT.md` (migration, seed, verification, scheduler, rollback). The data portion was executed on 2026-12-05; the public API runtime outage is tracked separately.

### Data Rollout - 2026-12-05

- Expanded `apps/api/scripts/seed_demo.py` to **200 items per area**: 10 Blindbox categories x 10 base items x 2 editions; 200 auction listings/sessions; 200 re-commerce products (20 per category) with 3 gallery images each; 5 sequential rooms with 4 lots each.
- Added pagination-aware loading on the web side: `/shopping` loads up to 200 products, `/auctions` loads up to 200 standalone lots, and Blindbox already pages through the full catalog.
- Fixed the broken `H2H RE-LOVED EDIT` band: `.shopping-curated-band` / `.shopping-curated-image` had no CSS, so the `fill` image escaped its container and covered the page. Added the missing grid, aspect, overlay and mobile rules.
- Took a pre-write JSON snapshot of the Render PostgreSQL data (35 tables, 68 rows), then ran `alembic upgrade head` and `seed_demo.py` against the Singapore Render database. Verified counts: 202 active Blindbox products (200 new + 2 legacy), 200 auction listings/sessions, 5 rooms with 20 lots, 200 re-commerce products, 600 images, 12 category rows (10 new + 2 legacy).
- Local API checks against the Render database return `200` for `/blindboxes`, `/shopping/categories`, `/shopping/products`, `/auctions/rooms` and `/auctions`. The public Render API still returns `500` on every route including `/health`; that is a runtime/deploy issue unrelated to the seeded data and is out of scope for this pass.

### Figma Make Frontend Replacement + Real Storefront Data - 2026-12-05

- **Replaced the entire old `apps/web` frontend** with the Figma Make build from `apps/Hype2Hand Re-commerce.zip`. The Payload CMS scaffolding, collections, admin routes and Figma runtime were removed; the delivered markup, `styles.css`, fonts, icons and public images were kept so the UI stays visually identical.
- New frontend structure: `apps/web/src/app/{page,showcase,journal,journal-cards,layout,not-found}.tsx`, `apps/web/src/lib/{api,types,auth}.tsx`. `showcase.tsx` keeps the nine hash views (Nhận diện, Trang chủ, Blindbox, Đấu giá, Thanh toán, Hoàn tất, Sàn đồ cũ, Chi tiết đồ cũ, Chi tiết Blindbox).
- The Figma preview toolbar is hidden by default so visitors see the product, not the design canvas; it remains reachable from the floating eye button.
- **Replaced hardcoded demo data** with live FastAPI data: shopping categories/products (200 items paged 100 + 100), Blindbox products (200 items), standalone auctions (200 sessions), auction rooms and lots, and journal posts.
- Added an auth provider and login/register dialog that stores the H²H bearer token and refreshes `/auth/me`; wallet, cart, checkout, bid and room-entry actions require a real session.
- Wired real commerce flows: Blindbox cart → checkout → bank-transfer confirmation, COD confirmation or wallet payment; shopping cart → checkout → COD or wallet payment. Wallet payments debit the H²H wallet and grant a session pass on successful Blindbox payment.
- **New backend storefront module** (`app/storefront/`): published journal posts, H²H wallet, wallet transactions, session passes, top-up, withdraw and pass consumption.
- **New migration `d4e5f6a7b8c9`** adds `journal_posts`, `user_wallets`, `wallet_transactions` and `session_passes`. Applied to the Render PostgreSQL database; current head is `d4e5f6a7b8c9`.
- **New/changed endpoints:** `GET /api/v1/journal`, `GET /api/v1/wallet`, `POST /api/v1/wallet/topup`, `POST /api/v1/wallet/withdraw`, `GET /api/v1/wallet/transactions`, `POST /api/v1/blindboxes/orders/{id}/pay-wallet`, `POST /api/v1/shopping/orders/{id}/pay-wallet`, `POST /api/v1/auctions/rooms/{id}/entry-deposit/refund`.
- **Auction room money is real:** joining consumes an available session pass for free entry or creates a pending deposit; confirming the entry deposit debits the H²H wallet; room completion credits the deposit back and records an `entry_refund` event. Session passes are granted once per Blindbox order for wallet, bank-transfer and COD confirmation paths.
- **Seed cleanup:** `seed_auctions()` now refreshes expired demo-owned sessions (no bids) so the floor keeps live/upcoming lots, renames the legacy seller to `H2H ReLoved Curator`, and archives legacy auction listings whose title still contains "demo". `seed_auction_rooms()` renames the five rooms from "Phòng đấu giá demo 01–05" to "Phòng đấu giá 01–05" in place and remains idempotent.
- Blindbox randomness disclosure now includes a category image and explicit 40/30/20/10 content odds; the product detail screen reads those odds from the API instead of a hardcoded list.
- Seeded journal: five published editorial posts stored in `journal_posts` and rendered server-side on the home view.

### Verification

- Backend: `pytest -q` → **30/30 passed**.
- Frontend: `npm run lint` → pass; `npm run build` → pass (Next.js 16.5.0, routes `/` and `/_not-found`).
- Render DB after migration + seed: 202 active Blindbox products, 200 shopping products, 200 auction listings/sessions, 5 rooms / 20 lots, 600 product images, 5 journal posts.
- Local API smoke tests against the Render DB: `/health`, `/api/v1/journal`, `/api/v1/blindboxes`, `/api/v1/shopping/products`, `/api/v1/auctions`, `/api/v1/auctions/rooms` all return `200`.
- Wallet flow verified end-to-end: register → `GET /wallet` (0₫, 0 vé) → top-up 150,000₫ → withdraw 50,000₫ → transactions list shows both entries.
- Blindbox wallet flow verified: checkout 179,000₫ + 30,000₫ shipping → `pay-wallet` → order paid, wallet debited, 1 session pass granted.
- Shopping wallet flow verified: checkout 379,000₫ + 30,000₫ shipping → `pay-wallet` → order paid, wallet debited.

### Remaining limitations and next steps

- The public Render API `https://e-commerce-7l62.onrender.com` still returns `500` on every route including `/health`; this is a Render runtime/deploy issue, not schema or data, and was explicitly left out of scope. The Vercel frontend therefore cannot reach the API until Render is redeployed or `API_PROXY_TARGET` points to a healthy API.
- No browser/Playwright/Chromium is available in this environment, so visual QA was limited to server-rendered HTML and API flows.
- The footer "Quản trị" link points to `/admin`, which the new FE does not implement; it renders the styled 404 until an admin surface is built.
- Auction room product deposits are recorded as confirmed but are not yet debited from the wallet; only the room entry deposit is fully wallet-backed.
- Next gate: redeploy the Render API against the migrated/seeded database, set `API_PROXY_TARGET` on Vercel, then run browser QA for the wallet, pass, room-entry and checkout screens.

### Part 3.3 Surface, Reviews, Journal Comments & Media Audit - 2026-12-05

- **Added a dedicated Part 3.3 view** `An toàn & Chính sách` (hash `#chinh-sach`) using the existing Figma card/tag/ink/sand/rust components. It presents the e-payment workflow, security safeguards, information-policy set, and return/refund/dispute policy. The desktop nav item that previously pointed at the brand guide now opens this view; the footer also links to it.
- **Fixed the “Quy trình kiểm định” navigation defect:** the label is now `An toàn & Chính sách` and targets the policy view instead of the brand guide (`view 0`).
- **Added purchase-verified product reviews to the new FE:** product detail now loads `GET /api/v1/shopping/products/{id}/reviews`, shows average, count, 1–5 star distribution and written reviews, and submits through `POST .../reviews` with a 1–5 star selector and comment box.
- **Hardened review eligibility:** a review now requires either `payment_status = paid` or order status `shipped / delivered / completed`. COD orders still in `confirmed / due_on_delivery` are rejected, matching the coursework rule that only a completed qualifying purchase may review.
- **Added real journal comments:** new `journal_comments` model, `GET/POST /api/v1/journal/{post_id}/comments`, comment counts in `GET /api/v1/journal`, and an expandable comment composer on each journal card. Guests are prompted to log in; authenticated readers can post and see the count update.
- **Added public auction imagery:** `listing_images.image_url` plus `image_url`/`seller_name`/`minimum_increment_minor` in room-lot responses. The auction room detail now renders the lot’s own inspection image instead of borrowing a shopping product image. All 200 auction listings now have an image.
- **Product imagery audit:** all 200 active shopping products have gallery images; Blindbox cards use the category image stored in `randomness_disclosure.image_url`. No product card renders without an image path.
- **Review seed coverage:** all 200 shopping products now have at least one verified-buyer review (300 reviews total), so the new review block is populated on every product detail page.
- **Auction room product deposit is now wallet-backed:** winning a room lot debits `lot.product_deposit_minor` from the H²H wallet and records the `room_product_deposit` transaction before creating the auction order.
- **Seed idempotency:** the generated-lot loop now backfills images for listings created by earlier seed runs; a final pass attaches images to any approved listing missing one.
- **New migration `e5f6a7b8c9d0`** adds `journal_comments` and `listing_images.image_url`; applied to the Singapore Render PostgreSQL database. Current head is `e5f6a7b8c9d0`.
- **Seed run on Render:** `review_changes=200`, `comment_changes=10`, `auction_changes=190` (image backfill) on the first pass; a repeat run reports `0` changes for every area.
- **Verification:** backend `pytest -q` → **33/33 passed** (including new journal-comment tests); frontend `npm run lint` → pass; `npm run build` → pass (Next.js 16.5.0). Local API smoke tests return comment counts, comments, room-lot image URLs and product review aggregates. Local Next home returns `200` and server-renders the new policy nav, Blindbox/auction feature tiles and journal comment buttons.
- **Still open:** journal “Thích” remains a local UI toggle (no like table yet); journal posts are editorial (no user-created post endpoint); there is still no browser/Playwright environment for visual QA; the public Render API continues to return `500` and was left out of scope.

### Production Empty-Catalog Fix - 2026-12-05

- **Symptom after the first push:** Vercel rendered the new shell and journal posts (server-rendered) but the home view stayed on “Đang tải dữ liệu sản phẩm…”, with empty Blindbox and auction rails.
- **Root cause:** Vercel had `NEXT_PUBLIC_API_BASE_URL=https://e-commerce-7l62.onrender.com`, so the browser called Render directly instead of using the same-origin `/api/:path*` rewrite. Render did not return an `Access-Control-Allow-Origin` header for the Vercel origin, so the catalog requests were blocked by CORS; one request also hit a transient `502`.
- **Fix:** `getApiBaseUrl()` now ignores a cross-origin `NEXT_PUBLIC_API_BASE_URL` in the browser and always uses the same-origin proxy; server-side rendering still uses `API_PROXY_TARGET`. Same-origin configured values remain supported.
- **Verified with headless Firefox** against a production-equivalent local build: all eight catalog requests go to `/api/v1/...`, no CORS errors, `loading=false`, 10 Blindbox cards render, and the auction rail shows live lots.
- Commit: `54c7bb0` — “Force browser API calls through same-origin proxy to avoid CORS”. Push and redeploy Vercel for the fix to reach production. If direct browser-to-Render calls are ever required, add the Vercel production origin to Render’s `CORS_ORIGINS` as well.

### Real Product Photography - 2026-12-05

- **Replaced every placeholder illustration with a real, query-matched photo.** `apps/api/scripts/fetch_product_images.py` downloads three photos for each of the 100 base catalog items, crops them to 900×675 JPEG (q78) and writes them to `apps/web/public/images/products/`. Primary source is Pexels (Pexels License); Wikimedia Commons (CC0 / public domain / CC BY / CC BY-SA) is the fallback. Attribution is generated in `credits.json` / `credits.html`, and the manifest is mirrored to `apps/api/scripts/product_image_manifest.json` for the seed.
- **Coverage:** 100 base items → 300 photos, 0 incomplete, all 900×675 JPEG. All 300 are Pexels License, so the storefront needs no visible attribution link; the generated `credits.html` is kept for provenance. Shopping uses all three gallery slots; Blindbox stores the lead photo in `randomness_disclosure.image_url`; auction listings reuse the same matched photo for their inspection image. The two catalog editions rotate the gallery (`-1/-2/-3` vs `-2/-3/-1`) so the same product does not repeat the same crop.
- **Seed integration:** `seed_demo.py` loads the manifest through `product_gallery()`, backfills shopping galleries and auction `ListingImage.image_url`, and is idempotent. The legacy hand-written `Midnight Collection` and `Spring Garden` demo boxes are archived because they have no catalog photo, leaving exactly 200 active Blindbox products.
- **Render DB verified:** shopping 200/200 products with real photos; Blindbox 200/200 active products with real photos; auction 198/200 listings with real photos (the remaining two are archived legacy demo listings, no longer shown). Second seed run reports `0` changes in every area.
- **Frontend QA:** production-equivalent local build with the Render API proxy loads real photos in the home Blindbox rail, shopping grid, auction room and product detail; headless Firefox reports zero broken images and no CORS errors. `#chinh-sach` still renders the Part 3.3 policy view with no image dependency. A final visual pass replaced weak matches (silver ring, messenger bag, woven clutch, fanny pack, DVD stack, evil-eye amulet, Pi Xiu statue, wooden wish tags) and the gemstone-bead gallery now leads with a bracelet photo.
- **Verification:** backend `pytest -q` → 33/33 passed; `alembic check` → no new operations; frontend `npm run lint` and `npm run build` pass.

### Curated Blindbox 2Hand Redesign - 2026-12-05

- **Requirement corrected:** a Blindbox must offer odds of *different pre-loved product types*, not four condition grades of the same item. The reference prototype (`https://brink-angel-29134822.figma.site/`) sells five curated themed boxes.
- **New catalog:** `BLINDBOX_BOXES` in `apps/api/scripts/seed_demo.py` defines five boxes — Streetwear & Vintage (299.000₫, 450–900k, 14 boxes, Form M–L / L–XL), Công nghệ Retro (399.000₫, 480–950k, 8), Sưu tầm Độc bản (349.000₫, 420–800k, 6), Sneaker Cổ Điển (379.000₫, 480–880k, 9, Size EU 38–40 / 41–43) and Công nghệ Hiện đại (359.000₫, 420–790k, 10). Each box has a real photo gallery, a value range and 3–4 disclosed product groups summing to 100%.
- **Data shape:** `randomness_disclosure` now carries `display_order`, `item_condition`, `value_range_minor`, `gallery` and `contents` whose labels are product types (e.g. “Áo khoác gió / Bomber Vintage”, “Hoodie / Sweatshirt thương hiệu”). The old per-product `H2H-REL-*` rows and SKUs are archived on seed, and the new SKUs use `H2H-CUR-*`.
- **API ordering:** `GET /api/v1/blindboxes` sorts active boxes by `display_order` (cache key bumped to `v3`) so the storefront order matches the reference.
- **Frontend:** `mapBlindbox` reads the active SKUs, gallery and value range; the detail view separates photo tabs (“Hộp niêm phong” / “Xem mẫu sản phẩm”, shown only when a gallery has more than one image) from size buttons, and add-to-cart/checkout select the SKU matching the chosen size.
- **Render DB:** archived 200 legacy `H2H-REL-*` products and SKUs, created 5 active boxes and 7 active `H2H-CUR-*` SKUs with inventory; the public API returns the five boxes in reference order with real photos.
- **Verification:** backend `pytest -q` → 33/33 passed; `alembic check` → no new operations; frontend `npm run lint` and `npm run build` pass. Headless Firefox on a production-equivalent local build renders five cards, the Streetwear detail with two photo tabs, two size options, 299.000₫ and the 40/30/20/10 product odds; the Công nghệ Retro detail renders without a size selector. Images load from `/images/products/`.

### Part 3.2 Journal Engagement & Admin Console - 2026-12-06

- **Journal interactions are now stored in PostgreSQL, not local state.** Added `journal_posts.view_count`, `journal_post_likes` and `journal_subscriptions`, plus `like_count` / `view_count` / `subscriber_count` in `GET /api/v1/journal`.
- **New endpoints:** `POST /api/v1/journal/{post_id}/like` (toggle), `GET /api/v1/journal/liked`, `POST /api/v1/journal/{post_id}/view`, `GET/POST/DELETE /api/v1/journal/subscribe`, `GET /api/v1/journal/subscription`. Likes and subscriptions are unique per user; view counts increment once per request.
- **Migration `f6a7b8c9d0e1`** adds the like and subscription tables plus `journal_posts.view_count`. Applied to the Singapore Render PostgreSQL database; current head is `f6a7b8c9d0e1`.
- **Seed data:** `seed_journal_engagement` adds five reader accounts, five likes per post (25 total), five subscriptions and at least five views per post. `seed_staff_accounts` adds `admin@hype2hand.test` / `Admin@12345` (ADMIN), `operator@hype2hand.test` / `Operator@12345` (SHOP_OPERATOR) and `moderator@hype2hand.test` / `Moderator@12345` (MODERATOR). Both are idempotent and are called from `seed_demo.main()`.
- **Frontend journal:** like, unsubscribe/subscribe and view counters call the real API; the card shows “Thích / Đã thích”, the live count, comment count and view count. Guests are asked to log in before interacting.
- **New `/admin` page:** role-aware tabs for Đơn hàng, Duyệt tin đăng and Tồn kho. ADMIN sees all three; SHOP_OPERATOR sees orders and inventory; MODERATOR sees only listing moderation. Supports creating a shipment, adjusting stock with a reason, and approving / requesting changes / rejecting a pending listing.
- **Demo moderation item:** added one pending listing (“Áo khoác denim tái chế từ quần jean cũ – size M”) so the moderation tab is populated; it is not public because it stays `pending_review`.
- **Render verification:** 5 posts, 25 likes (5 per post), 5 subscriptions, view_count 8 per post after QA; 9 shop orders, 209 inventory SKUs and 1 pending listing are visible to the admin account.
- **Verification:** backend `pytest -q` → **38/38 passed**; `alembic upgrade head` + `alembic check` on disposable SQLite → no drift; frontend `npm run lint` and `npm run build` pass (Next.js 16.5.0). Headless Firefox verified: UI login, like 5→6, subscribe 5→6, restore to 5/5; admin dashboard 9/1/209; moderator account sees only the moderation tab.
- **Report:** `bao-cao-3.2-3.3/` now includes sections 3.2.6 (five illustrated journal posts with real counts) and 3.2.7 (admin console, role split, URLs and demo accounts), with five new screenshots. Final document is 14 pages / 13 images.
- **Still to do:** commit and push `main` through GitHub Desktop (HTTPS credentials are unavailable in this environment), then confirm the Render API redeploy and the Vercel redeploy so `/admin` and the engagement endpoints go live.
