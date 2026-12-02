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

Last checked: **2026-12-02**.

| Item | Observed state |
|---|---|
| Local Git repository | Exists at the workspace root |
| Branch and initial commit | Branch `main`; commit `6c157f7` (`Initial commit`) |
| Git remote | `origin` points to `https://github.com/luong006/E-commerce.git` |
| GitHub sync | `origin/main` is still at the initial commit; current starter/docs changes are local and unpushed |
| GitHub Desktop | Installed (`github-desktop` command available); use it to review, commit, and push local changes |
| Node.js/npm | Not installed; frontend dependencies and Next.js build have not been run |
| Python | Python 3.14.10 available; `python3 -m pip` is absent, and FastAPI/Uvicorn have not been installed |
| Application source | Starter exists in `apps/web` (Next.js) and `apps/api` (FastAPI health endpoint); commerce workflows are not implemented yet |
| Static validation | Passed: Python syntax compiles and frontend package/TypeScript JSON parses; runtime tests/build remain blocked by missing dependencies |
| README | Created for stable project overview and run/deploy commands; keep changing status and handoff notes in this file |
| Vercel | User reports the project is connected to the repository; deployment/build status has not been verified here |
| Render | Project exists but currently has no services; backend cannot deploy until `apps/api` is pushed to GitHub and a Web Service is created |

The initial commit tracks `.gitattributes`, `.gitignore`, `HYPE2HAND_SYSTEM_ARCHITECTURE.md`, and `PROJECT_PROGRESS.md`. The current local changes include the web/API starter, README, user-flow diagrams, and updates to architecture/progress/ignore files. They are not yet committed or pushed. Inspect `git status --short --branch` before staging; course files under `tai-lieu/` remain ignored.

## Decisions and Proposals

| Topic | Status | Current understanding |
|---|---|---|
| Business scope | Confirmed | Blindbox B2C/E-tailer plus second-hand auction C2C/Market Creator |
| Frontend | Agreed direction | React with Next.js; TypeScript is the proposed default; Node.js/npm are the build/runtime tools |
| Backend | Agreed direction | Python with FastAPI |
| Hosting | Agreed direction | Frontend on Vercel; backend on Render; deploy from GitHub after connecting the repository |
| Backend shape | Proposal | One modular FastAPI service for MVP; do not split into microservices without a measured need |
| Data/media | Proposal/open | PostgreSQL for business state; separate object storage for product/listing images; provider not selected |
| Payments | Open | Clearly labelled simulation is the MVP recommendation; sandbox/live payment is not selected |
| Auction policy | Open | Payment deadline, minimum bid, anti-sniping, cancellation, unpaid-winner handling, appeal, and second-chance rules need project-owner approval |
| Blindbox policy | Open | SKU-level randomness/duplicate disclosure, stock reservation, cancellation, returns, and refunds need explicit rules |
| Seller onboarding | Proposed | Buyer keeps their account and gains C2C seller capability after completing an onboarding checklist; verification/review may be simulated for coursework |

## Existing Project Documents

- [System architecture](HYPE2HAND_SYSTEM_ARCHITECTURE.md): components, module boundaries, deployment topology, and transaction-state rules.
- [Final user-flow diagrams](HYPE2HAND_USER_FLOWS_FINAL.md): Blindbox buyer/operator/admin, Buyer-to-C2C-Seller onboarding, auction buyer/seller/admin, and shared UI/fulfillment.
- Course sources are under `tai-lieu/`; the whole folder is ignored by Git.
- `.gitignore` also excludes local skill/workspace configuration, secrets, and common build/cache folders. Verify new rules with `git check-ignore`; ignore rules do not remove files already committed.

## Next Actions (Recommended Order)

1. **Install prerequisites:** on EndeavourOS, install Node.js/npm and Python pip with the OS package manager (for example: `sudo pacman -S nodejs npm python-pip`). This needs the user's administrator authorization; do not run it through the assistant. Open a new terminal and confirm `node --version`, `npm --version`, and `python3 -m pip --version`.
2. **Run local checks:** in `apps/web`, run `npm install`, `npm run build`, then `npm run dev`. In `apps/api`, create/activate `.venv`, install `requirements.txt`, run `uvicorn app.main:app --reload --port 8000`, and verify `/health` and `/docs`.
3. **Commit/push GitHub:** repository already exists at `origin`; open it in GitHub Desktop, review all changes, commit the source/docs, then push to `main`. Do not add `tai-lieu/`, secrets, or local environment files.
4. **Finish Vercel configuration:** verify Root Directory is `apps/web`; after Render exists, set `NEXT_PUBLIC_API_BASE_URL` to the Render API URL and redeploy.
5. **Create Render service:** from the Render project choose **New → Web Service**, connect `luong006/E-commerce`, branch `main`, Root Directory `apps/api`, Build Command `pip install -r requirements.txt`, Start Command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and `CORS_ORIGINS` to the Vercel origin.
6. **Verify deployment:** test Vercel homepage, Render `/health`, browser-to-API CORS, preview deployment, and push-triggered redeployment. Record URLs and evidence here.
7. **Continue MVP flows:** prioritize Blindbox browse/cart/checkout simulation, C2C seller onboarding/listing, auction bid/result/payment states, and role-based operator/admin screens.

The code roots now exist. It is reasonable to publish the repository next, but first install the local runtimes and run the actual build/API checks. Hosting can be configured after the source roots pass those checks; account authorization in GitHub Desktop/Vercel/Render must be supplied by the user.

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