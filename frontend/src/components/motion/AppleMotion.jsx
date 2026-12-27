import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export const APPLE_EASE = [0.22, 1, 0.36, 1];

export function PageTransition({ children }) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.1 : 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Lightweight section wrapper without mid-scroll IntersectionObserver / transform churn
 * so native trackpad & wheel scrolling stays smooth at 60/120fps.
 */
export function AppleReveal({ children, className = "" }) {
  return <div className={className}>{children}</div>;
}

/**
 * Clean clipped cover container without per-frame JS scroll-parallax repaints.
 */
export function ParallaxFrame({ children, className = "" }) {
  return <div className={`overflow-hidden ${className}`}>{children}</div>;
}

const AURA_PALETTES = [
  "radial-gradient(ellipse 90% 100% at 50% -10%, rgba(168, 124, 255, 0.36) 0%, rgba(255, 140, 210, 0.16) 45%, transparent 78%)",
  "radial-gradient(ellipse 90% 100% at 50% -10%, rgba(255, 118, 168, 0.36) 0%, rgba(255, 175, 110, 0.16) 45%, transparent 78%)",
  "radial-gradient(ellipse 90% 100% at 50% -10%, rgba(255, 172, 92, 0.36) 0%, rgba(255, 212, 118, 0.16) 45%, transparent 78%)",
  "radial-gradient(ellipse 90% 100% at 50% -10%, rgba(72, 208, 148, 0.32) 0%, rgba(96, 195, 255, 0.16) 45%, transparent 78%)",
  "radial-gradient(ellipse 90% 100% at 50% -10%, rgba(64, 156, 255, 0.36) 0%, rgba(168, 124, 255, 0.16) 45%, transparent 78%)",
];

export function AppleTopGradientAura() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % AURA_PALETTES.length);
    }, 2800);
    return () => clearInterval(id);
  }, [reduced]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[340px] overflow-hidden">
      {AURA_PALETTES.map((gradient, i) => (
        <motion.div
          key={gradient}
          initial={false}
          animate={{ opacity: i === index ? 1 : 0 }}
          transition={{ duration: reduced ? 0 : 2.2, ease: "easeInOut" }}
          style={{ backgroundImage: gradient }}
          className="absolute inset-0 will-change-[opacity]"
        />
      ))}
    </div>
  );
}
