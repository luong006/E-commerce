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
| Branch and latest push | Branch `main`; commit `6eadc36` (`đẩy các file cânf thiết setup`) |
| Git remote | `origin` points to `https://github.com/luong006/E-commerce.git` |
| GitHub sync | `HEAD` and `origin/main` both point to `6eadc36`; starter files are pushed |
| GitHub Desktop | Installed (`github-desktop` command available); use it for subsequent review, commit, and push |
| Node.js/npm | Not installed; frontend dependencies and Next.js build have not been run |
| Python | Python 3.14.10 available; FastAPI, SQLAlchemy, Alembic and psycopg installed in the ignored `apps/api/.venv`; system Python still has no pip |
| Application source | Next.js starter exists; FastAPI health API exists; SQLAlchemy mappings define 34 business tables; Blindbox catalog/cart/checkout/simulated-payment vertical slice is implemented; auction, authentication, seller/operator screens and frontend commerce flows remain incomplete |
| Database ERD/schema | Logical ERD is in `HYPE2HAND_DATABASE_ERD.md`; all 34 mapped business tables exist in migration `0001_h2h_initial` and match PostgreSQL metadata |
| Database validation | PostgreSQL: migration applied successfully; `alembic check` reports no new upgrade operations; 34 business tables plus `alembic_version` exist; roles are `ADMIN`, `MODERATOR`, `SHOP_OPERATOR`; 54 foreign keys, 32 unique constraints, 39 check constraints, and 70 indexes observed |
| Database contract test | SQLite in-memory contract suite passes 5/5 tests covering table inventory and critical XOR inventory/payment constraints |
| Blindbox MVP test | Catalog/cart/checkout/payment vertical slice passes 2/2 tests; combined database and MVP suite passes 7/7 tests |
| Auction MVP test | Auction browse/detail, minimum-bid validation and idempotent bid acceptance pass 3/3 tests; combined suite passes 12/12 tests |
| Demo seed | Idempotent script adds 2 demo Blindboxes and 2 demo auction listings/sessions; full database, Blindbox and seed suite passes 9/9 tests |
| Render Free Postgres | Created at `hype2hand-db` in Singapore; Free plan expires on 2027-01-02 and has no backups. Migration `0001_h2h_initial` is applied; `/health/ready` has been verified with `database: ok` |
| Static validation | PostgreSQL migration lifecycle and database metadata comparison passed; continue vertical-slice and concurrency tests before commerce implementation |
| README | Created for stable project overview and run/deploy commands; keep changing status and handoff notes in this file |
| Vercel | User reports the project is connected to GitHub; checked public URL returned 404, so confirm production domain and deployment logs |
| Render | Web Service at `https://e-commerce-7l62.onrender.com`; verified `/health` returns HTTP 200 with `{"status":"ok","service":"hype2hand-api"}` on 2026-12-03. Root `/` returns 404 because no root route is defined; expected for the current API starter |

Commit `6eadc36` pushed the web/API starter and project documents. The backend paths present in that commit are `apps/api/app/main.py` and `apps/api/requirements.txt`; there is no root-level `api/` folder. Course files under `tai-lieu/` remain ignored. Inspect `git status --short --branch` before any further staging.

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
- Database implementation is complete for the initial ERD schema under `apps/api/app/db/` and `apps/api/alembic/`; commerce services and vertical-slice tests remain to be implemented.
- Course sources are under `tai-lieu/`; the whole folder is ignored by Git.
- `.gitignore` also excludes local skill/workspace configuration, secrets, and common build/cache folders. Verify new rules with `git check-ignore`; ignore rules do not remove files already committed.

## Next Actions (Recommended Order)

1. **Complete the vertical-slice database tests:** test identity/seller, Blindbox stock reservation/checkout, and auction bid/settlement invariants using disposable databases.
2. **Implement one Blindbox commerce slice:** category/brand/product/SKU read models, cart, atomic stock reservation, checkout, and demo payment state.
3. **Implement auction rules:** listing moderation, accepted bids, settlement, winner order, unpaid expiry, and immutable bid history.
4. **Add authentication and authorization:** user sessions, password/provider adapter, role checks, ownership checks, and audit events.
5. **Finish Vercel configuration:** verify Root Directory is `apps/web`; set `NEXT_PUBLIC_API_BASE_URL` to `https://e-commerce-7l62.onrender.com`, then redeploy.
6. **Verify end-to-end:** test Vercel homepage, Render `/health`, `/health/ready`, CORS, and one complete API transaction on PostgreSQL.
7. **Continue MVP flows:** prioritize operator fulfillment, seller onboarding/listing, payment states, and role-based operator/admin screens.

The repository is already published and Render `/health/ready` is confirming database connectivity. Render Free Postgres currently has the initial schema revision applied. It expires on 2027-01-02, has no backups, and is suitable only for coursework/demo; maintain an external export plan. Dashboard credentials remain with the user.