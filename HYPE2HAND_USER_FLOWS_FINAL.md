# Hype2Hand - Final User Flow Diagrams

**Document purpose:** User/business workflows for UI/UX and coursework Part 3.2–3.3. This is the named, standalone flow reference; system components and deployment are documented separately in [HYPE2HAND_SYSTEM_ARCHITECTURE.md](HYPE2HAND_SYSTEM_ARCHITECTURE.md).

## Scope and Role Model

Hype2Hand contains two distinct business lines:

| Business line | Customer/seller relationship | Business model | Fulfillment owner |
|---|---|---|---|
| Blindbox | Buyer purchases sealed stock from Hype2Hand (B2C) | E-tailer | Hype2Hand shop operator |
| Pre-owned auction | Buyer bids on goods listed by users (C2C) | Market Creator | Individual C2C seller |

An ordinary user may be both a buyer and a seller. Seller onboarding adds C2C seller capability to the existing account; it does not replace the buyer role. Blindbox stock is managed by Hype2Hand staff, not by public seller accounts.

## 1. Become a C2C Seller

The flow uses familiar marketplace patterns such as a Seller Hub entry point, onboarding checklist, shop profile, pickup/shipping setup, first listing, and clear review status. It is an original Hype2Hand workflow, not a copy of Shopee's branding, source code, or exact interface.

```mermaid
flowchart TD
    U0[Existing buyer account] --> U1[Account menu: Start selling]
    U1 --> U2[Seller Hub introduction and C2C seller rules]
    U2 --> U3{Signed in and account eligible?}
    U3 -->|No| U4[Sign in or complete required account recovery]
    U4 --> U2
    U3 -->|Yes| U5[Seller onboarding checklist]
    U5 --> U6[Verify contact method]
    U6 --> U7[Create seller/store profile]
    U7 --> U8[Choose display name and contact preferences]
    U8 --> U9[Add pickup/return address and shipping preferences]
    U9 --> U10[Review seller terms, prohibited items and dispute rules]
    U10 --> U11{Required information complete?}
    U11 -->|No| U12[Show missing fields; save draft]
    U12 --> U5
    U11 -->|Yes| U13[Submit seller profile]
    U13 --> U14{Review policy for MVP}
    U14 -->|Auto-activate demo profile| U15[Seller Hub active]
    U14 -->|Manual review required| U16[Pending review; show expected next step]
    U16 --> U17{Moderator decision}
    U17 -->|Changes requested| U18[Show reason; edit and resubmit]
    U18 --> U13
    U17 -->|Approved| U15
    U17 -->|Rejected| U19[Show reason and support/appeal route]
    U15 --> U20[Create first listing]
    U20 --> U21[Seller can still use buyer features]
```

### Onboarding UI states and controls

- Account menu entry: **Start selling**; show a short explanation of what seller access enables.
- Checklist progress: contact verification, seller profile, pickup address, shipping preferences, policy acceptance, and first listing.
- Save-and-resume: retain non-sensitive draft fields if the user leaves onboarding.
- Validation: explain each missing or invalid field next to that field; do not erase completed sections.
- Review status: `draft`, `pending_review`, `changes_requested`, `active`, or `rejected`; show the next action for each state.
- Keep buyer access active while a seller profile is pending or rejected.
- Demo mode may simulate contact verification and review. Do not collect identity documents, bank/card credentials, or imply real KYC/payout verification unless the team selects and configures a compliant provider.
- Real-launch identity, payout, tax, and seller verification requirements remain subject to marketplace policy, provider requirements, and applicable law.

## 2. Blindbox Buyer - B2C Purchase

```mermaid
flowchart TD
    B0[Home] --> B1[Blindbox shop]
    B1 --> B2[Search, category, filters and sort]
    B2 --> B3[Product detail]
    B3 --> B4[Review brand, seal, randomness, price, stock and returns]
    B4 --> B5{Available stock?}
    B5 -->|No| B6[Out-of-stock state; similar products or notify-me]
    B6 --> B1
    B5 -->|Yes| B7[Choose quantity]
    B7 --> B8[Add to cart or buy now]
    B8 --> B9[Review cart; refresh price and stock]
    B9 --> B10{Signed in?}
    B10 -->|No| B11[Sign in/create account; preserve cart]
    B11 --> B12[Address and delivery method]
    B10 -->|Yes| B12
    B12 --> B13[Review items, delivery fee and total]
    B13 --> B14[Choose demo/sandbox payment method]
    B14 --> B15[Confirm order]
    B15 --> B16{Backend rechecks stock and price}
    B16 -->|Changed/unavailable| B17[Explain change; edit cart and reconfirm]
    B17 --> B9
    B16 -->|Valid| B18[Create order: awaiting payment]
    B18 --> B19[Payment pending]
    B19 --> B20{Verified payment result}
    B20 -->|Failed| B21[Show failure; retry or select another method]
    B21 --> B14
    B20 -->|Unknown/pending| B22[Show processing; reconcile before retry]
    B22 --> B19
    B20 -->|Paid| B23[Hype2Hand picks and packs sealed item]
    B23 --> B24[Shipment and tracking]
    B24 --> B25{Delivered?}
    B25 -->|No/failed| B26[Delivery support and resolution]
    B25 -->|Yes| B27[Order complete]
    B27 --> B28{Issue with order?}
    B28 -->|No| B29[Rate/reorder]
    B28 -->|Yes| B30[Request support/return/refund under policy]
```

**Buyer UI:** search suggestions, filters/sorting, product cards, image gallery, sealed/random disclosure, cart editing, full fee summary, address/delivery choice, payment state, order tracking, and support. Distinguish a random result disclosed before purchase from wrong, missing, opened, damaged, or defective goods.

## 3. Blindbox Shop Operator

```mermaid
flowchart TD
    S0[Shop operations dashboard] --> S1[Manage catalog and stock]
    S1 --> S2[Create/update product, images, price, SKU and randomness disclosure]
    S2 --> S3[Validate required data and preview customer page]
    S3 --> S4{Valid?}
    S4 -->|No| S5[Show field errors; correct product]
    S5 --> S3
    S4 -->|Yes| S6[Publish/update catalog]
    S0 --> S7[Orders awaiting verified payment]
    S7 --> S8{Payment verified?}
    S8 -->|No/unknown| S9[Keep out of pick/pack queue; reconcile]
    S8 -->|Yes| S10[Reserve/decrement stock and create fulfillment task]
    S10 --> S11[Pick and pack sealed product]
    S11 --> S12[Record carrier and tracking]
    S12 --> S13[Update shipment status]
    S13 --> S14[Handle exception, cancellation or support request]
```

**Operator UI:** product/catalog status, low-stock alerts, orders ready for packing, shipment tasks, and exception queue. Catalog edits must not silently alter terms on already-confirmed orders.

## 4. Blindbox Administrator / Moderator

```mermaid
flowchart TD
    A0[Admin console] --> A1[Sign in and check role/permission]
    A1 --> A2[Review catalog reports, stock alerts, order exceptions and support cases]
    A2 --> A3{Select case}
    A3 -->|Catalog/content report| A4[Inspect item and evidence]
    A4 --> A5[Approve, request correction, hide or reject with reason]
    A3 -->|Payment/order exception| A6[Inspect order and verified payment events]
    A6 --> A7[Apply permitted cancellation/refund/support action]
    A3 -->|Return/dispute| A8[Compare listing disclosure, seal and evidence]
    A8 --> A9[Record resolution and notify parties]
    A5 --> A10[Write audit event]
    A7 --> A10
    A9 --> A10
```

High-impact actions such as refunds, stock correction, and account restriction require permission checks, a reason, and an audit record. Admin must not mark payment complete based only on a browser redirect.

## 5. Auction Buyer - Bid, Win and Pay

```mermaid
flowchart TD
    C0[Browse auction sessions] --> C1[Search, filter and sort]
    C1 --> C2[Item detail: real photos, condition, seller, shipping and rules]
    C2 --> C3[Sign in and review bidder terms]
    C3 --> C4[Enter bid]
    C4 --> C5[Confirm exact bid and purchase obligation if winner]
    C5 --> C6{Backend checks server time, auction and minimum bid}
    C6 -->|Below minimum; still live| C7[Show current minimum; focus bid field]
    C7 --> C4
    C6 -->|Auction ended| C8[Stay on item detail and show result]
    C6 -->|Accepted| C9[Show leading/outbid state and notify]
    C9 --> C10{Auction still live?}
    C10 -->|Yes| C2
    C10 -->|No| C8
    C8 --> C11{This buyer won?}
    C11 -->|No| C12[Show result and similar live auctions]
    C11 -->|Yes| C13[Show winning bid, fees, total and payment deadline]
    C13 --> C14{Buyer action before deadline}
    C14 -->|Pay now| C15[Checkout and payment]
    C14 -->|Payment issue| C16[Contact support; show actual deadline/pause state]
    C14 -->|No action until expiry| C17[Mark unpaid/expired and notify buyer and seller]
    C15 --> C18{Payment verified?}
    C18 -->|Failed| C19[Keep awaiting payment; explain retry]
    C19 --> C15
    C18 -->|Unknown| C20[Show processing; reconcile before retry]
    C20 --> C15
    C18 -->|Paid| C21[Authorize seller to ship]
    C21 --> C22[Track C2C seller shipment]
    C22 --> C23[Delivered, completed or disputed]
    C17 --> C24[Seller chooses relist/close/eligible second chance]
```

**Buyer UI:** upcoming/live/ended tabs, filters and sort, detail with defects and end time, minimum next bid, confirmation of binding bid, duplicate-submit protection, leading/outbid states, winner center, payment reminders, expiry state, and support/appeal route if policy permits.

## 6. C2C Seller - Listing and Fulfillment

```mermaid
flowchart TD
    T0[Seller Hub] --> T1{Seller profile active?}
    T1 -->|No| T2[Start seller onboarding]
    T2 --> T3[Complete profile, contact verification and shipping setup]
    T3 --> T4{Required review approved?}
    T4 -->|Pending/changes requested| T5[Show status and next action]
    T5 --> T3
    T4 -->|Active| T6[Create listing draft]
    T1 -->|Yes| T6
    T6 --> T7[Choose category and upload real photos]
    T7 --> T8[Describe condition, defects and included items]
    T8 --> T9[Set starting price, bid step, schedule and shipping terms]
    T9 --> T10[Preview and save draft]
    T10 --> T11{Validation complete?}
    T11 -->|No| T12[Show field errors; preserve entered data]
    T12 --> T10
    T11 -->|Yes| T13[Submit for moderation]
    T13 --> T14{Moderation outcome}
    T14 -->|Changes requested/rejected| T15[Show reason; edit and resubmit]
    T15 --> T13
    T14 -->|Approved| T16[Scheduled/live auction]
    T16 --> T17[Monitor price, bids, time and status]
    T17 --> T18{Auction outcome}
    T18 -->|No eligible bid| T19[Close or relist]
    T18 -->|Winner; payment pending| T20[Wait; do not ship]
    T20 --> T21{Payment verified before deadline?}
    T21 -->|No| T22[Unpaid expiry; choose relist/close/allowed second chance]
    T21 -->|Yes| T23[Receive shipment task and dispatch deadline]
    T23 --> T24[Pack item and enter tracking]
    T24 --> T25[Track delivery and resolve support/dispute]
```

**Seller Hub UI:** onboarding checklist, seller profile status, drafts, moderation reason, active/ended auctions, order-awaiting-shipment queue, dispatch deadline, tracking update, unpaid-expiry choices, and support history. Seller edits cannot change accepted bids, winner, or verified payment state.

## 7. Auction Administrator / Moderator

```mermaid
flowchart TD
    M0[Admin/moderation console] --> M1[Sign in and check permission]
    M1 --> M2[Queue: seller applications, pending listings, reports, disputes and late orders]
    M2 --> M3{Choose case}
    M3 -->|Seller application| M4[Review required profile fields and verification status]
    M4 --> M5[Approve, request changes or reject with reason]
    M3 -->|Listing| M6[Review photos, description and prohibited-item rules]
    M6 --> M7[Approve, request edit, reject or restrict with reason]
    M3 -->|Auction integrity| M8[Review bid/audit timeline and server timestamps]
    M8 --> M9[Apply policy-authorized intervention only]
    M3 -->|Payment/shipping dispute| M10[Review verified payment and delivery evidence]
    M10 --> M11[Resolve or escalate with reason]
    M5 --> M12[Notify parties and record audit event]
    M7 --> M12
    M9 --> M12
    M11 --> M12
```

Admin cannot directly fabricate a winning bid, payment, or shipment. Any exceptional correction is a separately permissioned, reasoned, auditable operation.

## 8. Shared UI with Separate Fulfillment

```mermaid
flowchart LR
    Shared[Shared design system, navigation, account and support]
    Shared --> BB[Blindbox catalog, cart and shop order]
    Shared --> AU[Auction listing, bid and C2C order]
    BB --> SHOP[Hype2Hand shop picks/packs/ships]
    AU --> SELLER[C2C seller packs/ships]
    SHOP --> TRACK[Reusable tracking presentation]
    SELLER --> TRACK
    TRACK --> POLICY[Show correct sender, status and policy for each order type]
```

Reuse common controls and visual components, but preserve distinct order/fulfillment rules: Blindbox ships from Hype2Hand; auction goods ship from the individual seller.

## 9. MVP and Later Extension Boundaries

### MVP

- Buyer account can keep buying/bidding and apply for C2C seller access without creating a separate account.
- Demo seller onboarding can use contact verification/review states without collecting identity documents or real payout credentials.
- Seller can create a draft/listing, receive moderation status, monitor an auction, and update shipment after verified/simulated payment.
- Admin can review seller applications if manual review is enabled, listings, reports, and disputes with reasoned audit events.
- Payment simulator exposes clearly labeled success, failure, pending/unknown, and expiry states.

### Later, when requirements justify it

- Provider-backed identity/payout verification, real marketplace split payouts, integrated courier labels, advanced seller analytics, messaging, bulk listing, and automated risk controls.
- Keep these behind explicit provider and policy interfaces; do not store identity or financial secrets in the application unless required and approved.

## 10. Policies Still Requiring Team Approval

- Which seller details are mandatory for demo activation versus real marketplace activation.
- Whether seller onboarding is automatically active for the demo or manually moderated.
- Whether real identity, payout, tax, or business verification is required in a live deployment.
- Auction payment deadline, non-payment consequences, appeals, and any second-chance offer policy.
- Blindbox cancellation/returns/refund rules and C2C shipment/dispute evidence rules.

Do not treat example deadlines, verification steps, or sanctions as approved policy until the project owner confirms them.