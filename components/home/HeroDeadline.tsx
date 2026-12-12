"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The home page's thesis: the Pick 7 deadline as shirt numbers in the armband's amber.
 * Ticks every second on the client; the server renders it from `now` so there's no jump.
 */
export function HeroDeadline({ at, serverNow }: { at: string; serverNow: number }) {
  const skew = useState(() => serverNow - Date.now())[0];
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const tick = () => setNow(Date.now() + skew);
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [skew]);

  const ms = Math.max(0, new Date(at).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const parts = d > 0 ? ([[d, "days"], [h, "hrs"], [m, "min"]] as const) : ([[h, "hrs"], [m, "min"], [s, "sec"]] as const);
  return (
    <p className="hero-deadline" suppressHydrationWarning>
      {ms === 0 ? (
        <span className="hd-locked">Locked</span>
      ) : (
        parts.map(([v, unit]) => (
          <span key={unit} className="hd-part">
            <b suppressHydrationWarning>{pad(v)}</b>
            <small>{unit}</small>
          </span>
        ))
      )}
    </p>
  );
}
