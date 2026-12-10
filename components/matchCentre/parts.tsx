/** Shared Match Centre pieces: chapter shell, the "simulated" badge, rating colours. */
import type { Side } from "@/lib/league/types";

export const SIDE_NAME: Record<Side, string> = { A: "White", B: "Red" };

/** One line, used by every badge's tooltip. */
export const SIM_TIP = "Not tracked at RSFC. Generated from the real scorecard, so it always agrees with it.";

/** Small "simulated" marker with a one-line tooltip (hover or keyboard focus). */
export function SimBadge({ what }: { what?: string }) {
  return (
    <span className="sim-badge" tabIndex={0} aria-label={`Simulated${what ? `: ${what}` : ""}. ${SIM_TIP}`}>
      <span aria-hidden="true">Simulated</span>
      <span className="sim-tip" role="tooltip" aria-hidden="true">{SIM_TIP}</span>
    </span>
  );
}

/** The opposite marker, for fields an admin entered for real. */
export function RealBadge() {
  return <span className="real-badge" title="Entered by a club admin">Recorded</span>;
}

export function Chapter({ no, id, title, lede, children }: { no: string; id: string; title: React.ReactNode; lede?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mc-chapter" id={id} aria-labelledby={`${id}-title`}>
      <header className="mc-chapter-head">
        <p className="kicker"><b>Chapter / {no}</b></p>
        <h2 id={`${id}-title`}>{title}</h2>
        {lede && <p className="lede">{lede}</p>}
      </header>
      {children}
    </section>
  );
}

/** WhoScored-style colour band for a 1–10 rating. */
export function ratingBand(r: number): "elite" | "great" | "good" | "ok" | "poor" {
  return r >= 9 ? "elite" : r >= 8 ? "great" : r >= 7 ? "good" : r >= 6 ? "ok" : "poor";
}

export function Rating({ v, size = "md" }: { v: number; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={`mc-rating mc-rating-${ratingBand(v)} mc-rating-${size}`} aria-label={`rated ${v.toFixed(1)}`}>
      {v.toFixed(1)}
    </span>
  );
}

export function SideMark({ side }: { side: Side }) {
  return <span className={`bib bib-${side}`} aria-hidden />;
}

export const pct = (v: number) => `${Math.round(v * 100)}%`;
