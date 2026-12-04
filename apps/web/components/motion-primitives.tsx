"use client";

import type { ReactNode } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  MOTION_EASE,
  MOTION_TRANSITION,
  MOTION_VIEWPORT,
  REDUCED_TRANSITION,
} from "@/lib/motion";

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface EditorialRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

export function EditorialReveal({
  children,
  className,
  delay = 0,
  yOffset = 18,
}: EditorialRevealProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={MOTION_VIEWPORT}
      transition={
        prefersReduced
          ? REDUCED_TRANSITION
          : {
              ...MOTION_TRANSITION.editorialReveal,
              delay,
            }
      }
    >
      {children}
    </motion.div>
  );
}

interface HeroLineRevealProps {
  children: ReactNode;
  className?: string;
  index?: number;
}

export function HeroLineReveal({
  children,
  className,
  index = 0,
}: HeroLineRevealProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.span
      className={className}
      style={{ display: "block" }}
      initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced
          ? REDUCED_TRANSITION
          : {
              ...MOTION_TRANSITION.editorialReveal,
              delay: index * 0.11,
            }
      }
    >
      {children}
    </motion.span>
  );
}

interface CollectibleCardMotionProps {
  children: ReactNode;
  className?: string;
}

export function CollectibleCardMotion({
  children,
  className,
}: CollectibleCardMotionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      whileHover={prefersReduced ? undefined : { y: -4 }}
      whileTap={prefersReduced ? undefined : { scale: 0.99 }}
      transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.productCardHover}
    >
      {children}
    </motion.div>
  );
}

interface LuxuryButtonMotionProps {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}

export function LuxuryButtonMotion({
  children,
  className,
  disabled = false,
}: LuxuryButtonMotionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.span
      className={className}
      style={{ display: "inline-flex" }}
      whileHover={prefersReduced || disabled ? undefined : { scale: 1.015 }}
      whileTap={prefersReduced || disabled ? undefined : { scale: 0.985 }}
      transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.buttonHover}
    >
      {children}
    </motion.span>
  );
}

interface AnimatedDrawerProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  backdropClassName?: string;
  ariaLabel?: string;
}

export function AnimatedDrawer({
  open,
  onClose,
  children,
  className,
  backdropClassName,
  ariaLabel,
}: AnimatedDrawerProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="drawer-backdrop"
            className={backdropClassName}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 39,
              backgroundColor: "rgba(20, 17, 15, 0.48)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={
              prefersReduced
                ? REDUCED_TRANSITION
                : { duration: MOTION_TRANSITION.drawerModal.duration, ease: MOTION_EASE.restrained }
            }
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            key="drawer-panel"
            className={className}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={prefersReduced ? { opacity: 1, x: 0 } : { opacity: 0, x: 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 32 }}
            transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.drawerModal}
          >
            {children}
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

interface AnimatedModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  backdropClassName?: string;
  ariaLabel?: string;
  zIndex?: number;
}

export function AnimatedModal({
  open,
  onClose,
  children,
  className,
  backdropClassName,
  ariaLabel,
  zIndex = 45,
}: AnimatedModalProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="modal-backdrop"
            className={backdropClassName}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: zIndex - 1,
              backgroundColor: "rgba(20, 17, 15, 0.56)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={
              prefersReduced
                ? REDUCED_TRANSITION
                : { duration: MOTION_TRANSITION.drawerModal.duration, ease: MOTION_EASE.restrained }
            }
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            key="modal-surface"
            className={className}
            style={{ zIndex }}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={
              prefersReduced
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.97, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 8 }
            }
            transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.drawerModal}
          >
            {children}
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}

interface BidHighlightPulseProps {
  pulseKey: string | number;
  children: ReactNode;
  className?: string;
}

export function BidHighlightPulse({
  pulseKey,
  children,
  className,
}: BidHighlightPulseProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      key={pulseKey}
      className={className}
      initial={prefersReduced ? { opacity: 1, scale: 1 } : { opacity: 0.72, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={prefersReduced ? REDUCED_TRANSITION : MOTION_TRANSITION.productCardHover}
    >
      {children}
    </motion.div>
  );
}
