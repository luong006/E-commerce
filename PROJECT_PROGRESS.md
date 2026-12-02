# Hype2Hand - Project Progress

## Project Overview

Hype2Hand is an e-commerce website with two primary business areas:

1. **Blindbox shop:** sealed, brand-packaged Blindbox sold by Hype2Hand to consumers (B2C), using the E-tailer business model.
2. **Second-hand auction marketplace:** users list and bid on pre-owned goods (C2C), using the Market Creator business model.

The current coursework responsibility is **Part 3.2 (working e-commerce presence)** and **Part 3.3 (payment, security, and information policies)**. The expected deliverable includes a functional web presence and UI/UX flows, not only a written proposal.

## Current Status

| Area | Status | Notes |
|---|---|---|
| Business scope | Agreed | Blindbox B2C/E-tailer and second-hand auctions C2C/Market Creator |
| Hosting direction | Proposed | Vercel for frontend and Render for backend; GitHub push should trigger deployment after repository integration |
| Frontend stack | Proposed | React with Next.js, JavaScript/TypeScript, Node.js toolchain, CSS and purposeful animation |
| Backend stack | Proposed | Python with FastAPI |
| User flows | Drafted | Blindbox purchase, auction bidding, second-hand listing, Seller Hub, and moderation |
| UI/UX feature scope | Drafted | Adapt familiar commerce patterns; do not copy proprietary code, branding, or exact interface design |
| System architecture | Drafted in detail | See `HYPE2HAND_SYSTEM_ARCHITECTURE.md`; modular monolith proposal with six role/business journeys and explicit order/payment states |
| Payment approach | Open | Simulated checkout or payment-provider sandbox has not been selected |
| Application code | Not started | No application source or Git repository was present in the workspace at last check |
| Deployment | Not started | Requires GitHub repository and Vercel/Render service configuration |

## Proposed System Outline

```mermaid
flowchart LR
    User[Customer or seller] --> FE[Next.js web app on Vercel]
    FE --> API[Python FastAPI on Render]
    API --> DB[(PostgreSQL)]
    API --> Media[Product image storage]
    API -. checkout simulation or sandbox .-> Payment[Payment provider]
    Admin[Hype2Hand moderator] --> FE
```

The backend is authoritative for stock, auction status, bid validation, auction results, orders, and payment state. The browser must not decide the winning bid or mark an order paid on its own.

## UI/UX Scope

### Blindbox shopping

- Home navigation to Blindbox and auctions; search, category browsing, filtering, and sorting.
- Product cards and details with images, brand, price, stock, sealed condition, delivery estimate, and return policy.
- State clearly that the box is brand-packaged and contents may be random; do not promise a specific item unless selectable variants are actually supported.
- Favorites, cart quantity controls, remove item, price/stock refresh, address, delivery option, payment selection, order confirmation, and order tracking.
- Design loading, empty, validation error, out-of-stock, stale price/stock, payment failure, and success states.

### Auction buying

- Auction list with tabs/states for upcoming, live, and ended auctions; search, category/condition/price filters, and sorting by ending time or price.
- Item details with real photos, condition and defects, seller information, current price, minimum next bid, bid step, end time, shipping estimate, and auction rules.
- Login required to place a bid. Before confirmation, clearly state that a valid winning bid creates a purchase obligation under the published auction rules; show the exact bid and estimated payable total in the confirmation step.
- Show leading/outbid/won/lost states and watchlist/notifications where feasible.
- If a bid is too low while the auction is live, stay on the item page, show the current minimum bid, and focus the bid input again.
- If the auction has ended, do not return to the bid form. Keep the user on the updated item page and show the result, payment action if they won, or similar live auctions otherwise.
- Backend uses server time and handles simultaneous bids safely. Unverified state must never be shown as a successful bid.

#### Winner payment and non-payment workflow

The winning bidder can abandon the purchase after the auction closes. Treat this as a first-class order state and seller workflow, not as a generic failed checkout.

```mermaid
stateDiagram-v2
    [*] --> LiveAuction
    LiveAuction --> AwaitingWinnerPayment: Auction ends and winner is confirmed
    AwaitingWinnerPayment --> PaymentPending: Winner starts checkout
    PaymentPending --> PaidAwaitingShipment: Payment verified by backend
    PaymentPending --> AwaitingWinnerPayment: Payment fails or is not confirmed
    AwaitingWinnerPayment --> UnpaidExpired: Payment deadline passes
    AwaitingWinnerPayment --> SupportReview: Buyer reports a problem before deadline
    SupportReview --> AwaitingWinnerPayment: Issue resolved, deadline adjusted if policy allows
    SupportReview --> Cancelled: Support approves cancellation under policy
    PaidAwaitingShipment --> Shipped: Seller records shipment
    Shipped --> Delivered: Delivery is confirmed
    Delivered --> Completed: Dispute window passes or buyer confirms receipt
    UnpaidExpired --> SellerDecision: Seller is notified
    SellerDecision --> Relisted: Seller chooses to relist
    SellerDecision --> SecondChanceOffer: Seller chooses next eligible bidder and rules allow
    SellerDecision --> Cancelled: Seller closes the listing
```

Buyer-facing behavior:

- On the ended item page and in the buyer's account, show **You won**, the item, winning bid, any disclosed shipping/platform fees, total payable, payment deadline, and a primary **Pay now** action.
- The pre-bid confirmation and auction rules must explain the winner's payment obligation and what happens on non-payment. Do not rely on a warning shown only after the user wins.
- Send an in-site notification and, if enabled, email reminders before the deadline. Proposed schedule: at award, partway through the payment window, and shortly before expiry. Exact timing is an open policy choice.
- If payment is pending, show that status and do not tell the seller to ship. If payment fails, retain the order and explain how to retry or choose another available method.
- If the winner needs help, provide **Contact support / Report a payment issue** before expiry. The UI should show whether the deadline is paused; it must not imply a pause unless the backend records one.
- After the deadline, replace **Pay now** with the actual outcome: expired/unpaid, seller notified, and any available appeal/support route. Do not leave a stale active payment button.

Seller-facing behavior:

- At auction close, show **Awaiting winner payment** and the deadline; do not request packaging/shipping yet.
- When payment is verified, create/activate the fulfillment task and tell the seller the dispatch deadline.
- On unpaid expiry, notify the seller and offer explicit actions: relist, close the listing, or make a second-chance offer only if the published rules permit it and the next bidder is still eligible and accepts.
- Never silently assign the item to the next-highest bidder or charge that bidder without their explicit acceptance.
- Show a clear audit trail of auction close, payment status, expiry, seller choice, and support decisions.

Abuse controls to decide and disclose before launch:

- Require sign-in and confirmation before bidding; keep bid history and server-side timestamps.
- On repeated non-payment, proposed graduated measures are a warning, temporary bidding restriction, then account review. Thresholds, appeal process, and any deposit/pre-authorization require team approval and payment-provider/legal review; none are currently agreed.
- Permit cancellation for legitimate payment or account problems only through a defined support process; preserve seller fairness and record the reason.
- For a coursework demo without real payments, simulate payment success/failure/expiry and label it as a simulation. Do not collect card data or claim funds were transferred.

### Second-hand seller flow and compact Seller Hub

- Seller dashboard with drafts, pending moderation, live auctions, ended auctions, and orders needing shipment.
- Listing form for category, title, description, real photos, condition/defects, starting price, bid step, start/end time, shipping area, and shipping terms.
- Preview, save draft, field-level validation, submission, moderation result/reason, edit/resubmit, and listing status.
- Live-auction management shows current price, remaining time, and permitted bid activity.
- After a winning bid, the C2C seller handles packing/shipment; Hype2Hand provides order status and support. This fulfillment flow is distinct from Hype2Hand-shipped Blindbox orders, even if some tracking UI is shared.

### Moderation and support

- Moderator queue for submitted listings, approve/reject with reason, reports, and disputes.
- Seller and buyer see the current status and the next available action; role checks are enforced by the backend.

## Open Decisions

| Decision | Current proposal | Owner / next action |
|---|---|---|
| Checkout integration | Start with clearly labeled simulation; use sandbox only if needed for the demo | Project team to confirm |
| Account requirement for Blindbox checkout | Allow browsing/cart as guest; require sign-in before order confirmation | Project team to confirm |
| Auction rules | Define minimum bid increment, extension/anti-sniping policy, cancellation, winner payment deadline, non-payment handling, appeal, and second-chance offer rules | Project team to approve before implementation |
| Non-payment enforcement | Graduated warning/restriction is a proposal; thresholds and appeal route are open | Project team to approve; verify legal/payment implications before real launch |
| Delivery details | Define fee calculation, seller dispatch deadline, and dispute evidence for C2C shipments | Project team to specify |
| Data and media providers | Select PostgreSQL and image storage based on deployment accounts/budget | Implementer to verify |
| Git and deployment setup | Initialize/connect a GitHub repository, then connect Vercel and Render to the intended branch | Repository owner to do when ready |

## Milestones

- [x] Read course chapters, textbook, and `final` assignment/rubric materials.
- [x] Record Hype2Hand's two business areas and business models.
- [x] Draft the main user flows and UI/UX feature inventory.
- [x] Draft maintainable MVP architecture and role-specific Blindbox/auction diagrams.
- [ ] Confirm auction rules, winner payment deadline, non-payment handling/appeal, checkout approach, and account requirements.
- [ ] Create sitemap and desktop/mobile wireframes for the core journeys.
- [ ] Build frontend screens and interaction states.
- [ ] Build backend API, persistence, authorization, auction validation, and order flows.
- [ ] Add security controls and concise privacy/returns/dispute policies.
- [ ] Test core flows, accessibility, responsive layouts, and failure states.
- [ ] Connect GitHub, Vercel, and Render; verify preview and production deployments.
- [ ] Capture screenshots, deployment URLs, and evidence for the coursework report.

## Git and Deployment Notes

- `.gitignore` is intended to keep course materials, generated lecture/book text, assignment documents, and the local skill package out of future commits.
- `.gitignore` does **not** remove files already tracked by Git. If those files are committed in a repository later, untrack them with `git rm --cached` (use specific paths) and commit that change; this leaves local copies in place.
- Git ignore rules are not a security boundary. Do not put credentials, API keys, private user data, or payment secrets in the repository. Use Vercel/Render environment variables for secrets.
- GitHub Desktop uploads committed changes after push; Vercel/Render auto-deploy only after the services are connected to the repository and configured to watch the relevant branch.

## Reference Materials

- Assignment requirements and rubric: `tai-lieu/bai-tap/final/` (kept local; excluded from Git).
- Midterm and related course documents: `tai-lieu/bai-tap/mid-term/` (kept local; excluded from Git).
- Course chapter slides and extracted Markdown: `tai-lieu/bai-giang/` (kept local; excluded from Git).
- Textbook and extracted page chunks: `tai-lieu/giao-trinh/` (kept local; excluded from Git).

Update this file as decisions are confirmed, milestones change state, or deployment evidence becomes available. Do not record secrets here.