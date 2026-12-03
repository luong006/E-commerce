/**
 * Hype2Hand Motion System Tokens
 * Aligned with `apps/web/AGENTS.md` §2–§5.
 * All animations are constrained to GPU-composited `transform` and `opacity` properties.
 */

export const MOTION_DURATION_MS = {
  buttonHover: 180, // 150–200ms
  productCardHover: 240, // 200–300ms
  dropdown: 280, // 250–350ms
  drawerModal: 320, // 250–400ms
  pageTransition: 380, // 300–500ms
  editorialReveal: 750, // 600–1,000ms
  blindBoxReveal: 1600, // 1,000–2,500ms
} as const;

export const MOTION_DURATION = {
  buttonHover: MOTION_DURATION_MS.buttonHover / 1000,
  productCardHover: MOTION_DURATION_MS.productCardHover / 1000,
  dropdown: MOTION_DURATION_MS.dropdown / 1000,
  drawerModal: MOTION_DURATION_MS.drawerModal / 1000,
  pageTransition: MOTION_DURATION_MS.pageTransition / 1000,
  editorialReveal: MOTION_DURATION_MS.editorialReveal / 1000,
  blindBoxReveal: MOTION_DURATION_MS.blindBoxReveal / 1000,
} as const;

export const MOTION_DURATION_RANGES_MS = {
  buttonHover: [150, 200],
  productCardHover: [200, 300],
  dropdown: [250, 350],
  drawerModal: [250, 400],
  pageTransition: [300, 500],
  editorialReveal: [600, 1000],
  blindBoxReveal: [1000, 2500],
} as const;

export const MOTION_EASE = {
  luxury: [0.22, 1, 0.36, 1] as const,
  restrained: [0.25, 0.1, 0.25, 1] as const,
  playful: [0.16, 1, 0.3, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
} as const;

export const MOTION_VIEWPORT = {
  once: true,
  amount: 0.15,
} as const;

export const MOTION_TRANSITION = {
  buttonHover: {
    duration: MOTION_DURATION.buttonHover,
    ease: MOTION_EASE.restrained,
  },
  productCardHover: {
    duration: MOTION_DURATION.productCardHover,
    ease: MOTION_EASE.luxury,
  },
  dropdown: {
    duration: MOTION_DURATION.dropdown,
    ease: MOTION_EASE.luxury,
  },
  drawerModal: {
    duration: MOTION_DURATION.drawerModal,
    ease: MOTION_EASE.luxury,
  },
  pageTransition: {
    duration: MOTION_DURATION.pageTransition,
    ease: MOTION_EASE.luxury,
  },
  editorialReveal: {
    duration: MOTION_DURATION.editorialReveal,
    ease: MOTION_EASE.luxury,
  },
  blindBoxReveal: {
    duration: MOTION_DURATION.blindBoxReveal,
    ease: MOTION_EASE.playful,
  },
} as const;

export const REDUCED_TRANSITION = {
  duration: 0.01,
} as const;
