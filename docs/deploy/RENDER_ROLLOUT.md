# Render production rollout — re-commerce + auction rooms

Status: **data rollout executed on 2026-12-05.** The Singapore Render PostgreSQL database was backed up to a JSON snapshot, upgraded from `0001_h2h_initial` to `c9a41e7d2b63` (head), and seeded. Verified counts: **202 active Blindbox products** (200 new + 2 legacy), **200 auction listings/sessions**, **5 sequential rooms with 20 lots**, **200 re-commerce products with 600 images**. The live API still returns `500` on every route, including `/health`, which is a Render runtime/deploy problem separate from the database and is being handled by the owner.

## Data state after the 2026-12-05 rollout

| Endpoint (local API against the Render DB) | Result |
|---|---|
| `GET /api/v1/blindboxes?limit=1` | `200` |
| `GET /api/v1/shopping/categories` | `200`, 10 categories |
| `GET /api/v1/shopping/products?limit=1` | `200`, `total=200` |
| `GET /api/v1/auctions/rooms` | `200`, 5 rooms x 4 lots |
| `GET /api/v1/auctions?limit=1` | `200` |

## Original failure mode (for reference)

| Endpoint | Live result | Cause |
|---|---|---|
| `GET /api/v1/shopping/categories` | `500` | `recommerce_*` tables missing |
| `GET /api/v1/shopping/products` | `500` | `recommerce_*` tables missing |
| `GET /api/v1/auctions/rooms` | `500` | `auction_rooms*` tables missing |
| `GET /api/v1/blindboxes` | `200`, 2 legacy products | new catalog not seeded |
| `GET /api/v1/auctions` | `200`, old demo sessions | new catalog not seeded |

The deployed code is recent enough to expose the routes (they return `500`, not `404`). CORS for `https://ecommerce-seven-tau-47.vercel.app` is already present on `200` responses.

## Preconditions

1. Commit and push the working tree through GitHub Desktop.
2. Confirm the Render service is running the pushed commit (Render → Events/Logs).
3. Take a Render PostgreSQL snapshot/backup before writing.
4. Confirm the target database. `apps/api/.env` points at the Singapore Render Postgres instance; do not run these commands against a database you have not identified.
5. The seed inserts **demo** catalog data. Do not run it if the target database contains real customer products.

## Rollout

Run these from the Render service shell with **Root Directory `apps/api`**:

```bash
cd /opt/render/project/src/apps/api

# 1. Verify the target and current revision
python - <<'PY'
import os
from sqlalchemy import create_engine, text
url = os.environ["DATABASE_URL"]
engine = create_engine(url)
with engine.connect() as c:
    print(c.execute(text("select current_database(), current_user")).one())
PY
alembic current

# 2. Apply the six-migration chain
alembic upgrade head

# 3. Seed demo catalog + auction room (idempotent)
python scripts/seed_demo.py
```

Expected seed output:

```text
demo seed complete: blindbox_changes=210, auction_changes=20, shopping_changes=122, room_changes=1
```

## Verify

```bash
curl -s "$API_BASE/api/v1/shopping/categories" | head -c 300
curl -s "$API_BASE/api/v1/shopping/products?limit=3" | head -c 300
curl -s "$API_BASE/api/v1/auctions/rooms" | head -c 300
curl -s "$API_BASE/api/v1/blindboxes" | head -c 300
curl -s "$API_BASE/api/v1/auctions" | head -c 300
```

Then open:

- `https://ecommerce-seven-tau-47.vercel.app/shopping` — 10 categories, product rails, discovery grid.
- `https://ecommerce-seven-tau-47.vercel.app/blindbox` — quick-category counts non-zero, four price tiers.
- `https://ecommerce-seven-tau-47.vercel.app/auctions` — one room with 4 lots; standalone list must not duplicate room lots.
- Open the room, join, confirm the entry deposit, and verify the 5-second callouts and 15-second countdown. The room advances on every room read even if the scheduler is off.

## Optional scheduler

`GET /api/v1/auctions/rooms/{id}` already advances callouts and lot closure, so the demo works without extra configuration. To advance rooms when nobody is viewing them, set on the Render API service:

```text
AUCTION_SCHEDULER_ENABLED=true
```

Use a single long-running instance, or verify row-lock behaviour under the actual Render worker/replica count.

## Rollback

```bash
# Schema only; demo rows remain unless removed manually.
alembic downgrade 0002_collector_cards
```

Prefer restoring the pre-rollout database snapshot if the seed must be fully undone.
