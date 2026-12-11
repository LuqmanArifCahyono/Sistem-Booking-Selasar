"use client";

import React, { useEffect, useRef } from "react";

interface ParallaxLayerProps {
  children?: React.ReactNode;
  speed?: number;
  maxOffset?: number;
  className?: string;
}

/**
 * Lapisan efek parallax berbasis GPU (translate3d) tanpa memicu re-render React saat scroll.
 * Menghormati preferensi `prefers-reduced-motion`.
 */
export function ParallaxLayer({
  children,
  speed = -0.15,
  maxOffset = 140,
  className = "",
}: ParallaxLayerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallScreen = window.matchMedia("(max-width: 639px)").matches;
    if (prefersReduced || isSmallScreen) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const viewportCenter = window.innerHeight * 0.5;
      const elementCenter = rect.top + rect.height * 0.5;
      const delta = elementCenter - viewportCenter;
      const rawOffset = delta * speed;
      const clamped = Math.max(-maxOffset, Math.min(maxOffset, rawOffset));
      el.style.transform = `translate3d(0, ${clamped.toFixed(2)}px, 0)`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [speed, maxOffset]);

  return (
    <div ref={ref} className={`sm:will-change-transform ${className}`}>
      {children}
    </div>
  );
}
