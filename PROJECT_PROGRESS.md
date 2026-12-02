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
| Application source | Next.js starter exists; FastAPI health API exists; SQLAlchemy mappings currently define 34 tables; commerce services are not implemented yet |
| Database ERD/schema | Logical ERD is in `HYPE2HAND_DATABASE_ERD.md`; model metadata creates schema in ephemeral SQLite; Alembic initial revision is being finalized |
| Database validation | SQLite `create_all` passed; migration `upgrade → downgrade → upgrade` passed before the latest winner-FK normalization. Current autogenerate hit a missing `ForeignKeyConstraint` import; rerun required |
| Render Free Postgres | Selected for demo: 1 GB, expires after 30 days, and no backups. Do not treat as durable/production storage; export before expiry |
| Static validation | Python syntax and PostgreSQL offline DDL have been checked; rerun full migration lifecycle after the current import/revision issue is fixed |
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
- Database implementation is in progress under `apps/api/app/db/` and `apps/api/alembic/`; do not run it against Render until the initial revision passes the migration tests.
- Course sources are under `tai-lieu/`; the whole folder is ignored by Git.
- `.gitignore` also excludes local skill/workspace configuration, secrets, and common build/cache folders. Verify new rules with `git check-ignore`; ignore rules do not remove files already committed.

## Next Actions (Recommended Order)

1. **Install prerequisites:** on EndeavourOS, install Node.js/npm and Python pip with the OS package manager (for example: `sudo pacman -S nodejs npm python-pip`). This needs the user's administrator authorization; do not run it through the assistant. Open a new terminal and confirm `node --version`, `npm --version`, and `python3 -m pip --version`.
2. **Run local checks:** in `apps/web`, run `npm install`, `npm run build`, then `npm run dev`. In `apps/api`, create/activate `.venv`, install `requirements.txt`, run `uvicorn app.main:app --reload --port 8000`, and verify `/health` and `/docs`.
3. **Finish database migrations:** fix the missing auction `ForeignKeyConstraint` import, regenerate the initial Alembic revision, then test upgrade/downgrade/re-upgrade and PostgreSQL offline SQL.
4. **Create Render Free Postgres:** use the same region as the API. Put its Internal Database URL in the Render Web Service `DATABASE_URL` secret. Free DB is 1 GB, expires after 30 days, and has no backups.
5. **Apply schema safely:** use the Render External Database URL from the local ignored `.env` to run `alembic upgrade head`; never commit or paste the connection URL into chat. Verify `/health/ready` returns 200.
6. **Finish Vercel configuration:** verify Root Directory is `apps/web`; set `NEXT_PUBLIC_API_BASE_URL` to `https://e-commerce-7l62.onrender.com`, and redeploy.
7. **Verify end-to-end:** test Vercel homepage, Render `/health`, `/health/ready`, and browser-to-API CORS. Record verified URLs and deployment commits here.
8. **Continue MVP flows:** prioritize Blindbox browse/cart/checkout simulation, C2C seller onboarding/listing, auction bid/result/payment states, and role-based operator/admin screens.

The repository is already published and Render `/health` is responding. Database models and migration setup are being implemented locally; Render Postgres has not been provisioned and `/health/ready` is not expected to pass until `DATABASE_URL` is set and migrations are applied. Free Postgres is temporary (30 days, 1 GB, no backups), so maintain an external export plan. Dashboard credentials remain with the user.

## Coursework MVP Scope

### Blindbox buyer

- Search/browse/filter products; detail page shows brand, sealed condition, price, stock, randomness/duplicate disclosure, delivery, and returns.
- Cart and checkout show address, delivery method, payment option, full total, and stale-stock/price handling.
- Demo payment supports success, failure, and pending/unknown states; never collect real card data for a simulation.
- Order tracking distinguishes paid, processing, shipped, delivered, canceled/refunded, and support states.

### Hype2Hand shop operator and administrator

- Operator manages Blindbox catalog/stock and packs only after backend payment confirmation.
- Administrator/moderator reviews reports, order exceptions, returns, and disputes; privileged actions need role checks, reasons, and audit history.

### Auction buyer and C2C seller

- Bid screen shows current/minimum bid, end time, condition, seller, shipping, and the purchase obligation before confirming a bid.
- Ended sessions stay on the item result; winners receive amount due/deadline; sellers ship only after verified/simulated payment.
- Buyer can become C2C seller through an onboarding checklist while retaining buyer access. Seller Hub handles drafts, moderation, auctions, unpaid expiry, shipment, and disputes.
- The backend is authoritative for bid validation, auction closing, winner selection, payment state, permissions, and order transitions.

## Open Decisions Requiring the Project Owner

- Exact Blindbox random/duplicate rules and return/refund policy.
- Checkout simulation versus a specific payment sandbox.
- Auction close/bid-step/anti-sniping rules and winner payment deadline.
- Consequences and appeal path for a winning bidder who does not pay.
- Seller onboarding: auto-active demo profile or manual approval; real launch may require provider/legal review for identity and payouts.
- C2C shipping fee, seller dispatch deadline, and evidence required for disputes.
- Chosen PostgreSQL and image-storage provider/account limits.

## Handoff Rules

- Before any deployment, inspect `git status`, confirm ignored material stays ignored, and ensure `.env*` secrets are not staged.
- Do not commit or push on the user's behalf unless explicitly requested. GitHub Desktop needs the user's GitHub authorization to publish/connect the remote.
- A browser redirect is not proof of successful payment; backend verification is required. A demo simulation must be labelled as such.
- When changing a decision or completing a milestone, update the relevant row/checkbox above and include date/evidence for deployment results.
- Keep this file focused on project state. Put stable install/run/deploy commands and general usage in `README.md`; do not duplicate the whole README here.