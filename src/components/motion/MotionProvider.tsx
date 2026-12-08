"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { GAWA_TRANSITION } from "./tokens";

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={GAWA_TRANSITION}>
      {children}
    </MotionConfig>
  );
}
