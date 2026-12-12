"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The peel: anything sealed until kick-off sits under a frosted backing film with an
 * amber corner tab. Before the deadline the film stays on, so you can see that
 * something is there but not what. Once it opens, the film peels back to the corner
 * the first time the block comes into view (instantly with reduced motion).
 *
 * Never put secret data under a sealed film: the film is a visual state, not access
 * control. Pass placeholders while sealed and the real content once open.
 */
export function Sealed({
  open,
  title,
  note,
  openedNote = "Unsealed at kick-off",
  className = "",
  children,
}: {
  open: boolean;
  /** Printed on the film while sealed, e.g. "12 sevens in". */
  title: ReactNode;
  /** Second line on the film, e.g. "Sealed until kick-off, Thu 10 pm". */
  note?: ReactNode;
  /** Shown on the leftover tab once open. */
  openedNote?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [peel, setPeel] = useState<"idle" | "peeling" | "done">(open ? "idle" : "idle");

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    if (!el) return;
    // Reduced motion, or "?still" (screenshots, links shared after the fact): show it settled.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")) {
      setPeel("done");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setPeel("peeling");
      },
      // A low threshold, so a block taller than the screen still peels once it's in view.
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [open]);

  const state = !open ? "sealed" : peel === "idle" ? "ready" : peel;
  return (
    <div ref={ref} className={`seal ${className}`} data-seal={state}>
      <div className="seal-under" aria-hidden={!open || undefined} inert={!open || undefined}>
        {children}
      </div>
      {open ? (
        <>
          {state !== "done" && (
            <div className="seal-film" aria-hidden="true" onAnimationEnd={() => setPeel("done")}>
              <span className="seal-tab" />
            </div>
          )}
          <span className="seal-left">{openedNote}</span>
        </>
      ) : (
        <div className="seal-film" role="note">
          <p className="seal-label">
            <b>{title}</b>
            {note && <span>{note}</span>}
          </p>
          <span className="seal-tab" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
