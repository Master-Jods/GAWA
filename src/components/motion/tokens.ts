import type { Transition, Variants } from "framer-motion";

export const GAWA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const GAWA_SPRING: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

export const GAWA_FAST_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 30,
};

export const GAWA_TRANSITION: Transition = {
  duration: 0.28,
  ease: GAWA_EASE,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: GAWA_EASE },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: GAWA_EASE },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.32, ease: GAWA_EASE },
  },
};

export const revealVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: GAWA_EASE },
  },
};
