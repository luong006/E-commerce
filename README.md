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
python scripts/seed_demo.py
```

The seed is idempotent. On an empty database it creates **200 Blindbox products/SKUs across 10 categories**, **200 auction listings/sessions**, **5 sequential auction rooms with 4 lots each**, and **200 re-commerce products with 600 gallery images**. It is intended for local or coursework/demo databases; do not run it as an automatic production migration.

Auction rooms advance through the shared room processor on every room read, so the 5-second callouts and 10–15-second countdowns work even when the background scheduler is off. Set `AUCTION_SCHEDULER_ENABLED=true` on a long-running API process to also advance rooms when nobody is viewing them.

## Deployment targets

- **Public production frontend:** [https://ecommerce-seven-tau-47.vercel.app/](https://ecommerce-seven-tau-47.vercel.app/). Browser-verified on 2026-12-03: storefront, Blindbox products, and auction listings load. The Vercel project uses Root Directory `apps/web`, Next.js framework preset, and the automatic Next.js output directory.
- **Vercel environment:** set `NEXT_PUBLIC_API_BASE_URL` to `https://e-commerce-7l62.onrender.com` for Production. Keep the project's Deployment Protection on Standard Protection so production is public while preview deployments remain protected.
- **Render API:** [https://e-commerce-7l62.onrender.com](https://e-commerce-7l62.onrender.com). Create/configure the Python Web Service with Root Directory `apps/api`, Build Command `pip install -r requirements.txt`, and Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `CORS_ORIGINS` to the Vercel production origin.
- The Vercel preview URL may redirect to Vercel SSO; that is expected while preview Deployment Protection is enabled. Share the production domain with public users.
- Keep payment credentials, database URLs, and any other secrets in provider environment variables, never in Git.

This repository includes the implemented PostgreSQL schema, FastAPI auth/RBAC and commerce workflows, and a Next.js frontend for Blindbox browsing, simulated checkout/payment, auction bidding, and role-aware dashboards. Real payment processing is not enabled; checkout payment is a clearly labeled simulation. Seller/moderator/operator panels cover MVP workflows, while shipment tracking, support/refund/dispute and some admin operations remain in progress.