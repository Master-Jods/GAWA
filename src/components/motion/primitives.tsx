"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "framer-motion";
import { Loader2, Inbox } from "lucide-react";
import { AmbientBackground } from "./interactive";
import {
  GAWA_EASE,
  GAWA_SPRING,
  pageVariants,
  revealVariants,
  staggerContainerVariants,
  staggerItemVariants,
} from "./tokens";

export function PageTransition({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className = "",
  style,
  delay = 0.03,
  stagger = 0.055,
  inView = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  stagger?: number;
  inView?: boolean;
}) {
  const customVariants = {
    hidden: staggerContainerVariants.hidden,
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: stagger,
        delayChildren: delay,
      },
    },
  };

  if (inView) {
    return (
      <motion.div
        variants={customVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        className={className}
        style={style}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={customVariants}
      initial="hidden"
      animate="visible"
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
  style,
  layout = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  layout?: boolean | "position" | "size";
}) {
  return (
    <motion.div
      variants={staggerItemVariants}
      layout={layout}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export function RevealSection({
  children,
  className = "",
  id,
  style,
  delay = 0,
  as = "section",
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  style?: CSSProperties;
  delay?: number;
  as?: "section" | "div";
}) {
  const Component = as === "div" ? motion.div : motion.section;
  return (
    <Component
      id={id}
      variants={revealVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.38, delay, ease: GAWA_EASE }}
      className={className}
      style={style}
    >
      {children}
    </Component>
  );
}

export interface InteractiveCardProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  lift?: number;
  pressScale?: number;
}

export function InteractiveCard({
  children,
  className = "",
  lift = -4,
  pressScale = 0.985,
  ...rest
}: InteractiveCardProps) {
  return (
    <motion.div
      whileHover={{ y: lift, transition: GAWA_SPRING }}
      whileTap={{ scale: pressScale, transition: { duration: 0.12 } }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedModal({
  open,
  onClose,
  children,
  className = "",
  panelStyle,
  ariaLabel = "Dialog",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  panelStyle?: CSSProperties;
  ariaLabel?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          className="gawa-motion-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: GAWA_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`panel gawa-motion-modal ${className}`}
            style={panelStyle}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.26, ease: GAWA_EASE }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AnimatedDrawer({
  open,
  onClose,
  children,
  side = "left",
  className = "",
  ariaLabel = "Navigation menu",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  side?: "left" | "right";
  className?: string;
  ariaLabel?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const initialX = side === "left" ? "-100%" : "100%";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          className={`gawa-motion-drawer-backdrop is-${side}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: GAWA_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`gawa-motion-drawer is-${side} ${className}`}
            initial={{ x: initialX }}
            animate={{ x: 0 }}
            exit={{ x: initialX }}
            drag="x"
            dragConstraints={side === "right" ? { left: 0, right: 320 } : { left: -320, right: 0 }}
            dragElastic={0.18}
            onDragEnd={(_, info) => {
              if (side === "right" && (info.offset.x > 80 || info.velocity.x > 300)) {
                onClose();
              } else if (side === "left" && (info.offset.x < -80 || info.velocity.x < -300)) {
                onClose();
              }
            }}
            transition={GAWA_SPRING}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AnimatedInlineAlert({
  message,
  tone = "error",
  className = "",
}: {
  message?: string | null;
  tone?: "error" | "info" | "success";
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key={message}
          role={tone === "error" ? "alert" : "status"}
          initial={{ opacity: 0, y: -6, height: 0, x: 0 }}
          animate={
            tone === "error"
              ? { opacity: 1, y: 0, height: "auto", x: [0, -6, 5, -3, 2, 0] }
              : { opacity: 1, y: 0, height: "auto" }
          }
          exit={{ opacity: 0, y: -4, height: 0 }}
          transition={{ duration: tone === "error" ? 0.36 : 0.24, ease: GAWA_EASE }}
          style={{ overflow: "hidden" }}
        >
          <div className={`gawa-inline-alert is-${tone} ${className}`}>
            {message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="gawa-spin" aria-hidden="true" />;
}

export function ShimmerSkeleton({
  variant = "card",
  count = 3,
  className = "",
}: {
  variant?: "card" | "stat" | "row" | "panel";
  count?: number;
  className?: string;
}) {
  const items = Array.from({ length: count });

  if (variant === "stat") {
    return (
      <div className={`stat-grid ${className}`} aria-busy="true" aria-label="Loading metrics">
        {items.map((_, i) => (
          <div key={i} className="gawa-skel-card gawa-skel-stat">
            <div className="gawa-skel-box gawa-skel-circle" />
            <div className="gawa-skel-lines">
              <div className="gawa-skel-box" style={{ width: "48%", height: 12 }} />
              <div className="gawa-skel-box" style={{ width: "36%", height: 26, marginTop: 8 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === "row") {
    return (
      <div className={`gawa-skel-stack ${className}`} aria-busy="true" aria-label="Loading list">
        {items.map((_, i) => (
          <div key={i} className="gawa-skel-row">
            <div className="gawa-skel-box gawa-skel-avatar" />
            <div className="gawa-skel-lines">
              <div className="gawa-skel-box" style={{ width: "58%", height: 14 }} />
              <div className="gawa-skel-box" style={{ width: "38%", height: 11, marginTop: 8 }} />
            </div>
            <div className="gawa-skel-box" style={{ width: 76, height: 26, borderRadius: 99 }} />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div className={`panel gawa-skel-panel ${className}`} aria-busy="true" aria-label="Loading content">
        <div className="gawa-skel-box" style={{ width: "32%", height: 14 }} />
        <div className="gawa-skel-box" style={{ width: "62%", height: 24, marginTop: 12 }} />
        <div className="gawa-skel-box" style={{ width: "100%", height: 14, marginTop: 16 }} />
        <div className="gawa-skel-box" style={{ width: "86%", height: 14, marginTop: 8 }} />
        <div className="gawa-skel-box" style={{ width: "100%", height: 120, marginTop: 22, borderRadius: 14 }} />
      </div>
    );
  }

  return (
    <div className={`project-grid ${className}`} aria-busy="true" aria-label="Loading items">
      {items.map((_, i) => (
        <div key={i} className="gawa-skel-card">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="gawa-skel-box gawa-skel-avatar" />
            <div className="gawa-skel-lines">
              <div className="gawa-skel-box" style={{ width: "52%", height: 13 }} />
              <div className="gawa-skel-box" style={{ width: "30%", height: 10, marginTop: 6 }} />
            </div>
          </div>
          <div className="gawa-skel-box" style={{ width: "78%", height: 20, marginTop: 18 }} />
          <div className="gawa-skel-box" style={{ width: "100%", height: 13, marginTop: 10 }} />
          <div className="gawa-skel-box" style={{ width: "84%", height: 13, marginTop: 6 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <div className="gawa-skel-box" style={{ width: 68, height: 24, borderRadius: 99 }} />
            <div className="gawa-skel-box" style={{ width: 82, height: 24, borderRadius: 99 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AnimatedEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: GAWA_EASE }}
      className={`gawa-empty-state ${className}`}
    >
      <AmbientBackground variant="subtle" />
      <span className="gawa-empty-icon" aria-hidden="true">
        {icon || <Inbox size={26} />}
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && onAction && (
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
          className="btn btn-primary"
          onClick={onAction}
        >
          {actionLabel}
        </motion.button>
      )}
    </motion.div>
  );
}
