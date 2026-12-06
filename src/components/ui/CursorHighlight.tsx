"use client";

import React, { useEffect, useState } from "react";

/**
 * Animasi kursor lingkaran transparan (Transparent Circle Follower).
 * Bergerak halus mengikuti posisi kursor dengan garis tepi melingkar dan latar tembus pandang.
 */
export function CursorHighlight() {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frameId: number;

    const handlePointerMove = (e: PointerEvent) => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        setPos({ x: e.clientX, y: e.clientY });
        setVisible(true);
      });
    };

    const handlePointerLeave = () => {
      setVisible(false);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 transition-opacity duration-200 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        transform: `translate3d(${pos.x - 18}px, ${pos.y - 18}px, 0)`,
        willChange: "transform",
      }}
    >
      <div className="w-9 h-9 rounded-full bg-[#6D9773]/15 dark:bg-[#FFBA00]/15 backdrop-blur-[0.5px] transition-transform duration-75 ease-out" />
    </div>
  );
}
