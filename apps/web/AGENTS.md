<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# MOTION DESIGN IMPLEMENTATION — VISUAL REFERENCE REQUIRED

## 1. Reference Image

Use the attached image named **Luxury Collectibles UI/UX & Motion Design Reference Board** as a visual reference.

IMPORTANT:
- Study the entire reference image before implementation.
- Pay particular attention to the bottom section named "Motion & Interaction Examples".
- Use the image to understand the intended visual language, animation direction, transitions, and interaction styles.
- Do not reproduce the reference image as a webpage or use it as a background.
- Recreate the actual interface using clean, responsive frontend components.
- Text and small details in the generated reference image are illustrative, not authoritative content.

## 2. Overall Motion Direction

Build a premium motion system for a Luxury / Contemporary Luxury collectibles marketplace.

The motion should feel:
- Elegant and controlled.
- Smooth and responsive.
- Immersive when discovering collectibles.
- Playful but refined in Blind Box experiences.
- Professional and trustworthy in Auction House interactions.

Avoid excessive animations, flashy effects, unnecessary bouncing, and generic template-style motion.

## 3. Required Motion by Section

### A. Landing Page — Premium Editorial
- Hero heading reveals line by line.
- Hero image uses subtle scale-in animation.
- Editorial sections reveal progressively while scrolling.
- Selected images use restrained parallax.
- Featured collection cards have subtle hover transitions.

### B. Marketplace — Modern Minimalist Commerce
- Product cards lift slightly on hover.
- Product images transition smoothly between available images.
- Quick View opens with a polished transition.
- Filters and shopping cart use animated drawers.
- Wishlist buttons provide immediate visual feedback.
- Product detail images use smooth gallery transitions.

### C. Blind Box — Playful Premium
Create a multi-stage unboxing experience:
1. User initiates the reveal.
2. The box appears with a subtle entrance animation.
3. The box performs a controlled movement.
4. The opening animation plays.
5. The actual allocated collectible is revealed.
6. The collectible enters the user's collection with a polished transition.

Use restrained particles, light effects, and depth where appropriate.

Do not fabricate random results on the frontend. The reveal must represent the actual backend allocation.

### D. Auction House — Heritage Luxury
- Countdown updates smoothly.
- New bids receive a short visual highlight.
- Bid history updates with subtle transitions.
- Winning and Outbid states have distinct feedback.
- Auction status transitions are clear.
- Bid submission must never be delayed by decorative animations.

### E. Global Navigation
- Mega menu opens smoothly.
- Navigation transitions are consistent.
- Mobile menu slides naturally.
- Modal and drawer overlays use fade and slide transitions.
- Buttons have hover, pressed, focus, and loading states.

## 4. Motion Tokens

Use these values as initial guidelines:

| Interaction | Duration |
| --- | --- |
| Button hover | 150–200ms |
| Product card hover | 200–300ms |
| Dropdown | 250–350ms |
| Drawer / Modal | 250–400ms |
| Page transition | 300–500ms |
| Editorial reveal | 600–1,000ms |
| Blind Box reveal | 1,000–2,500ms |

Use consistent easing curves and avoid abrupt transitions.

## 5. Technical Implementation

- Inspect the existing repository and dependencies first.
- Preserve the current framework and architecture unless a change is justified.
- Reuse the existing animation library if one is already installed.
- If no animation library exists, use CSS transitions for simple effects and consider Motion for more complex sequences.
- Do not install multiple animation libraries.
- Optimize animation performance.
- Prefer transform and opacity animations.
- Support mobile and desktop.
- Respect prefers-reduced-motion.

## 6. Implementation Rules

Do not implement every animation at once.

Work in stages:
1. Define the motion tokens.
2. Implement shared animation utilities.
3. Implement global navigation and micro-interactions.
4. Implement landing page animations.
5. Implement marketplace animations.
6. Implement Blind Box reveal.
7. Implement Auction House interactions.
8. Test and refine all transitions.

Keep the implementation reusable and maintainable.

## 7. Browser-Based Quality Assurance

After implementation:
- Run the actual application.
- Open each major page in a browser.
- Test hover, click, scroll, loading, and transition states.
- Check desktop, tablet, and mobile layouts.
- Verify that animations do not cause layout shifts.
- Verify that no animation blocks important user actions.
- Fix console errors and performance issues.

## Final Acceptance Criteria

The final website must not feel like a static ecommerce template.

It should deliver three distinct motion experiences:
- Subtle Motion — Marketplace.
- Immersive Motion — Blind Box.
- Elegant Motion — Auction House.

The reference image guides the visual direction, but the final implementation must be functional, responsive, accessible, and consistent with the existing project architecture.
