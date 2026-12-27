import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

const COLORS = [
  "#0071E3",
  "#2997FF",
  "#34C759",
  "#FF9F0A",
  "#FF375F",
  "#AF52DE",
  "#FFD60A",
];

function createParticles(width, height, count = 95) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const fromLeft = i % 2 === 0;
    const originX = fromLeft ? width * 0.16 : width * 0.84;
    const originY = height * 0.34;
    const angle = fromLeft
      ? -Math.PI / 2 + 0.35 + (Math.random() - 0.5) * 0.9
      : -Math.PI / 2 - 0.35 + (Math.random() - 0.5) * 0.9;
    const speed = 7 + Math.random() * 10;

    particles.push({
      x: originX + (Math.random() - 0.5) * 28,
      y: originY + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      size: 6 + Math.random() * 6,
      aspect: 0.45 + Math.random() * 0.55,
      color: COLORS[i % COLORS.length],
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.24,
      gravity: 0.2 + Math.random() * 0.08,
      drag: 0.985,
      opacity: 1,
      shape: i % 5 === 0 ? "circle" : "rect",
    });
  }
  return particles;
}

export default function BookingConfetti({ active, onComplete }) {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active) return;

    if (reducedMotion) {
      onComplete?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    const particles = createParticles(width, height, 100);
    const durationMs = 2800;
    const startTime = performance.now();
    let frameId;

    const render = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;

        if (progress > 0.62) {
          p.opacity = Math.max(0, 1 - (progress - 0.62) / 0.38);
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(
            -p.size / 2,
            (-p.size * p.aspect) / 2,
            p.size,
            p.size * p.aspect
          );
        }
        ctx.restore();
      }

      if (progress < 1) {
        frameId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
        onComplete?.();
      }
    };

    frameId = requestAnimationFrame(render);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, reducedMotion, onComplete]);

  if (!active || reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
}
