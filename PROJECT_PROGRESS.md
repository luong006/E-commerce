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

Last checked: **2026-12-03**.

| Item | Observed state |
|---|---|
| Local Git repository | Exists at the workspace root |
| Branch and latest push | Branch `main`; latest pushed commit is `881dc24` (`cập nhật`) |
| Git remote | `origin` points to `https://github.com/luong006/E-commerce.git` |
| GitHub sync | `HEAD` and `origin/main` both point to `881dc24` (0 ahead/0 behind); implementation updates are committed and pushed |
| GitHub Desktop | Installed (`github-desktop` command available); user pushes commits through GitHub Desktop |
| Node.js/npm | Installed locally; Node `v26.14.0`, npm `11.21.3`; `apps/web` dependencies installed |
| Python | Python 3.14.10 available; FastAPI, SQLAlchemy, Alembic, psycopg and Redis client installed in ignored `apps/api/.venv` |
| Application source | Backend includes auth/RBAC, Blindbox commerce, auction bid/settlement, seller onboarding/listing moderation, shop inventory operations and optional Redis cache; frontend includes public catalog/auction listing, login/registration, cart/checkout/payment simulation, auction bidding and role-aware dashboards |
| Database ERD/schema | 34 mapped business tables in migration `0001_h2h_initial`; schema is applied to Render PostgreSQL and matches ORM metadata |
| Backend quality gate | Backend compile passes; full suite passes 21/21 tests across database, auth/RBAC, Blindbox, seed, auction, role workflows and cache; `alembic check` reports no schema drift |
| Frontend quality gate | `npm run lint` passes; `npm run build` passes on Next.js 16.5.0 |
| Redis/cache | Optional Redis adapter is fail-open; catalog cache has a short TTL and cache-unavailable tests pass. No Redis service/`REDIS_URL` is configured on Render yet; PostgreSQL remains authoritative |
| Render Web Service | URL `https://e-commerce-7l62.onrender.com`; latest check on 2026-12-03: `/health` returns `{"status":"ok","service":"hype2hand-api"}` and `/health/ready` returns `{"status":"ready","service":"hype2hand-api","database":"ok"}` after Free cold start |
| Render Free Postgres | `hype2hand-db`, Singapore; migration `0001_h2h_initial` applied; demo seed created 2 Blindbox products and 2 auction sessions. DB connectivity is currently verified via `/health/ready`; exact deployed Git commit still needs confirmation in Render Events/Logs |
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

## 2026-12-03 Role Dashboard Update

- Added live dashboard read APIs for Buyer orders, active categories, Seller listings, Moderator queue, Shop inventory, Shop orders, and Shop shipment creation.
- Added dashboard UI for Buyer order history, Seller onboarding/listing creation, Moderator listing review, and Shop Operator inventory adjustments.
- Added role-restricted API enforcement and role-specific tab visibility.
- Browser verification confirmed the paid Blindbox order appears in the live Buyer dashboard.
- Full backend regression passes 21/21 tests.
- Frontend lint and production build pass after role dashboard implementation.
- Mobile viewport automation still needs Playwright browser tooling; the CSS breakpoint for 390–760 px is implemented and pending visual automation.