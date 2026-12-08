"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { Loader2 } from "lucide-react";
import { GAWA_EASE, GAWA_FAST_SPRING, GAWA_SPRING } from "./tokens";

/**
 * Cursor-tracking radial spotlight glow + spring-damped 3D perspective tilt card.
 */
export function SpotlightTiltCard({
  children,
  className = "",
  style,
  onClick,
  as = "div",
  layout = false,
  maxTilt = 4.5,
  spotlightColor = "rgba(208, 230, 253, 0.55)",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  as?: "div" | "article";
  layout?: boolean | "position" | "size";
  maxTilt?: number;
  spotlightColor?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24 });

  const spotlightBg = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 72%)`;

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    const px = x / rect.width - 0.5;
    const py = y / rect.height - 0.5;
    rawRotateX.set(-py * maxTilt * 2);
    rawRotateY.set(px * maxTilt * 2);
  };

  const handleMouseLeave = () => {
    mouseX.set(-300);
    mouseY.set(-300);
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  const Component = as === "article" ? motion.article : motion.div;

  return (
    <Component
      ref={ref as any}
      layout={layout}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileTap={{ scale: 0.988 }}
      className={`gawa-spotlight-card ${className}`}
      style={{
        ...style,
        rotateX,
        rotateY,
        transformPerspective: 900,
        transformStyle: "preserve-3d",
      }}
    >
      {children}
      <motion.span
        aria-hidden="true"
        className="gawa-spotlight-glow"
        style={{ background: spotlightBg }}
      />
    </Component>
  );
}

/**
 * Tactile CTA button that subtly pulls toward the cursor on hover with spring press feedback.
 */
export function MagneticButton({
  children,
  className = "",
  style,
  onClick,
  type = "button",
  disabled = false,
  strength = 0.22,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  strength?: number;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.5 });

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(Math.max(-8, Math.min(8, dx * strength)));
    rawY.set(Math.max(-6, Math.min(6, dy * strength)));
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      className={`gawa-magnetic-btn ${className}`}
      style={{ ...style, x, y }}
    >
      {children}
    </motion.button>
  );
}

/**
 * Continuous GPU-accelerated moving background layer (drifting gradient orbs + subtle mesh).
 */
export function AmbientBackground({
  variant = "hero",
}: {
  variant?: "hero" | "dark" | "subtle";
}) {
  return (
    <div className={`gawa-ambient-bg is-${variant}`} aria-hidden="true">
      <div className="gawa-ambient-grid" />
      <motion.span
        className="gawa-ambient-orb orb-1"
        animate={{
          x: [0, 26, -14, 0],
          y: [0, -20, 14, 0],
          scale: [1, 1.07, 0.96, 1],
        }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.span
        className="gawa-ambient-orb orb-2"
        animate={{
          x: [0, -24, 18, 0],
          y: [0, 22, -16, 0],
          scale: [1, 0.94, 1.08, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.span
        className="gawa-ambient-orb orb-3"
        animate={{
          x: [0, 18, -22, 0],
          y: [0, 16, -12, 0],
        }}
        transition={{ duration: 21, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

/**
 * Slim fixed scroll-progress indicator at the very top of the viewport.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="gawa-scroll-progress"
      style={{ scaleX }}
    />
  );
}

/**
 * Scroll-linked parallax wrapper using useScroll + useTransform.
 */
export function ParallaxSection({
  children,
  offset = 24,
  className = "",
  style,
}: {
  children: ReactNode;
  offset?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className} style={style}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

/**
 * Smoothly rolling numeric ticker that preserves prefixes (₱), commas, decimals, and suffixes (%).
 */
export function AnimatedCounter({
  value,
  duration = 0.85,
  className = "",
}: {
  value: string | number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.3 });
  const raw = String(value);
  const match = raw.match(/^([^0-9.-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/);

  const [display, setDisplay] = useState(raw);

  useEffect(() => {
    if (!match) {
      setDisplay(raw);
      return;
    }
    const [, prefix, numStr, suffix] = match;
    const target = parseFloat(numStr.replace(/,/g, ""));
    if (!Number.isFinite(target)) {
      setDisplay(raw);
      return;
    }
    const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
    const useCommas = numStr.includes(",") || Math.abs(target) >= 1000;

    if (!isInView) return;

    const controls = animate(0, target, {
      duration,
      ease: GAWA_EASE,
      onUpdate: (latest) => {
        const formatted = useCommas
          ? latest.toLocaleString("en-US", {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
            })
          : latest.toFixed(decimals);
        setDisplay(`${prefix}${formatted}${suffix}`);
      },
    });
    return () => controls.stop();
  }, [raw, isInView, duration]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}

/**
 * Shared-element layoutId morphing filter/tab pills.
 */
export function MorphingTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  className = "filter-chips",
  indicatorClassName = "gawa-morph-pill",
}: {
  items: { value: T; label: ReactNode }[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  className?: string;
  indicatorClassName?: string;
}) {
  return (
    <div className={`gawa-morph-tabs ${className}`}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <motion.button
            key={item.value}
            type="button"
            whileTap={{ scale: 0.96 }}
            className={active ? "active" : ""}
            onClick={() => onChange(item.value)}
            style={{ position: "relative", zIndex: 1 }}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className={indicatorClassName}
                transition={GAWA_FAST_SPRING}
              />
            )}
            <span style={{ position: "relative", zIndex: 2, display: "inline-flex", alignItems: "center", gap: 6 }}>
              {item.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/**
 * SVG checkmark with pathLength draw-in animation.
 */
export function AnimatedCheckmark({
  size = 18,
  color = "currentColor",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.36, ease: GAWA_EASE }}
      />
    </svg>
  );
}

/**
 * Morphing submit button: idle -> spinning loader -> drawn checkmark success.
 */
export function MorphingSubmitButton({
  status = "idle",
  idleLabel,
  loadingLabel = "Please wait…",
  successLabel = "Done",
  className = "btn btn-primary full btn-lg",
  style,
  disabled = false,
  type = "submit",
  onClick,
}: {
  status?: "idle" | "loading" | "success";
  idleLabel: ReactNode;
  loadingLabel?: ReactNode;
  successLabel?: ReactNode;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
}) {
  return (
    <MagneticButton
      type={type}
      disabled={disabled || status === "loading"}
      onClick={onClick}
      className={`${className} ${status === "loading" ? "is-loading" : ""}`}
      style={style}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === "loading" ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: GAWA_EASE }}
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <Loader2 size={16} className="gawa-spin" aria-hidden="true" />
            {loadingLabel}
          </motion.span>
        ) : status === "success" ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={GAWA_SPRING}
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <AnimatedCheckmark size={17} />
            {successLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: GAWA_EASE }}
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            {idleLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </MagneticButton>
  );
}

/**
 * Live pulsing status dot + spring-popping notification badge.
 */
export function LivePulseDot({ color = "#22c55e" }: { color?: string }) {
  return (
    <span className="gawa-live-pulse" aria-hidden="true">
      <span className="gawa-live-pulse-ring" style={{ background: color }} />
      <span className="gawa-live-pulse-core" style={{ background: color }} />
    </span>
  );
}

export function AnimatedCountBadge({ count }: { count: number }) {
  return (
    <AnimatePresence mode="popLayout">
      {count > 0 && (
        <motion.span
          key={count}
          className="gawa-count-badge"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 20 }}
        >
          {count > 99 ? "99+" : count}
        </motion.span>
      )}
    </AnimatePresence>
  );
}
