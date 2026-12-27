import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";

export const APPLE_EASE = [0.22, 1, 0.36, 1];

export function PageTransition({ children }) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: reduced ? 0.15 : 0.38, ease: APPLE_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function AppleReveal({ children, delay = 0, className = "", y = 26 }) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{
        duration: reduced ? 0.15 : 0.65,
        delay: reduced ? 0 : delay,
        ease: APPLE_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ParallaxFrame({ children, className = "", offset = 60, scaleRange = [1.04, 1] }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], reduced ? [0, 0] : [-offset, offset]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], reduced ? [1, 1, 1] : [scaleRange[0], 1, scaleRange[1]]);

  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div style={{ y, scale }} className="w-full h-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

export function ScrollProgressLine() {
  const { scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  if (reduced) return null;

  return (
    <motion.div
      style={{ scaleX: scrollYProgress }}
      className="fixed top-0 left-0 right-0 h-[2px] bg-[#0071E3] origin-left z-50 pointer-events-none"
    />
  );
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
