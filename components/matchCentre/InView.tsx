"use client";
import { useEffect, useRef } from "react";
import { reducedMotion } from "@/lib/client/motion";

/**
 * Plays a chart's draw-in once it scrolls into view. Charts render complete on
 * the server; only a chart that starts below the fold is primed (hidden) and
 * then drawn, so nothing on screen at load ever flashes, and reduced motion or
 * no JS leaves everything static and visible.
 */
export function InView({ children, className = "", as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "figure" }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !("IntersectionObserver" in window)) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    el.dataset.anim = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={`mc-anim ${className}`}>
      {children}
    </Tag>
  );
}
