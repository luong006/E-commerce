# Hype2Hand

Hype2Hand has two product areas: a B2C Blindbox shop operated by Hype2Hand and a C2C marketplace for second-hand auctions.

## Project layout

- `apps/web`: Next.js/React frontend, intended for Vercel.
- `apps/api`: FastAPI backend, intended for Render.
- `HYPE2HAND_SYSTEM_ARCHITECTURE.md`: system components, module boundaries, and deployment architecture.
- `HYPE2HAND_USER_FLOWS_FINAL.md`: user-flow diagrams for buyers, shop operations, C2C sellers, and administrators.
- `HYPE2HAND_DATABASE_ERD.md`: relational data model, constraints, and transaction rules implemented by the initial migration and ORM models.
- `PROJECT_PROGRESS.md`: current decisions, blockers, and milestones.
- `tai-lieu/`: local course materials; excluded from Git.

## Local development

Requirements: Node.js 20.9+ (Node.js 22 LTS recommended) with npm, and Python 3.11+.

Frontend:

```bash
cd apps/web
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

Backend, in a second terminal:

```bash
cd apps/api
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API health check: `http://localhost:8000/health`; interactive API docs: `http://localhost:8000/docs`.

## Demo seed data

Create disposable demo catalog and auction-room records after migrations:

```bash
cd apps/api
source .venv/bin/activate
alembic upgrade head
python scripts/fetch_product_images.py   # optional: refresh real product photos
python scripts/seed_demo.py
```

The seed is idempotent. On an empty database it creates **5 curated Blindbox 2Hand themes (7 SKUs) whose disclosed odds cover different pre-loved product groups**, **200 auction listings/sessions** (each with an inspection image), **5 sequential auction rooms with 4 lots each**, **200 re-commerce products with 600 gallery images and at least one purchase-linked review each**, and **5 editorial journal posts with seeded comments**. Wallet balances and session passes are created on demand per user. It is intended for local or coursework/demo databases; do not run it as an automatic production migration.

`scripts/fetch_product_images.py` downloads three real, query-matched photos for each of the 100 base catalog items into `apps/web/public/images/products/`, then writes `product_image_manifest.json` for the seed. Sources are Pexels (Pexels License) with Wikimedia Commons (CC0 / public domain / CC BY / CC BY-SA) as fallback; attribution is generated in `apps/web/public/images/products/credits.html`. The seed reuses those photos for shopping products, Blindbox cards and auction lots, rotating the gallery between the two catalog editions.

Auction rooms advance through the shared room processor on every room read, so the 5-second callouts and 10–15-second countdowns work even when the background scheduler is off. Set `AUCTION_SCHEDULER_ENABLED=true` on a long-running API process to also advance rooms when nobody is viewing them.

## Deployment targets

- **Public production frontend:** [https://ecommerce-seven-tau-47.vercel.app/](https://ecommerce-seven-tau-47.vercel.app/). The Vercel project uses Root Directory `apps/web`, Next.js framework preset, and the automatic Next.js output directory. The frontend is the Figma Make Hype2Hand storefront, ported to the Next.js App Router and wired to the FastAPI API.
- **Vercel environment:** browser calls go through the same-origin `/api/:path*` rewrite, so leave `NEXT_PUBLIC_API_BASE_URL` empty. Set `API_PROXY_TARGET` to `https://e-commerce-7l62.onrender.com` for Production so the server-rendered journal fetch and the rewrite reach the API. Keep the project's Deployment Protection on Standard Protection so production is public while preview deployments remain protected.
- **Render API:** [https://e-commerce-7l62.onrender.com](https://e-commerce-7l62.onrender.com). Create/configure the Python Web Service with Root Directory `apps/api`, Build Command `pip install -r requirements.txt`, and Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to the Vercel production origin.
- The Vercel preview URL may redirect to Vercel SSO; that is expected while preview Deployment Protection is enabled. Share the production domain with public users.
- Keep payment credentials, database URLs, and any other secrets in provider environment variables, never in Git.

This repository includes the implemented PostgreSQL schema, FastAPI auth/RBAC and commerce workflows, and the Figma Make Hype2Hand storefront served by Next.js. The storefront renders live Blindbox, re-commerce, auction and journal data; supports real registration, wallet top-up/withdrawal, wallet or COD checkout, session passes and auction-room entry deposits. Product detail includes purchase-verified star reviews, journal cards support authenticated comments, and a dedicated **An toàn & Chính sách** view covers the Part 3.3 e-payment workflow, security safeguards, information-policy set and return/refund/dispute policy. External card/bank payment rails are not integrated; wallet top-up and bank-transfer confirmation are recorded as verified MVP flows. Shipment tracking, a full support/refund case workflow and a dedicated admin surface remain in progress.