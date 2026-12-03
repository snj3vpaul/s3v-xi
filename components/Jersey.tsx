import { CREST_PATHS } from "@/components/loader/ClubCrest";
import type { Side } from "@/lib/league/types";

/**
 * An RSFC shirt as a flat SVG: White (home) or Red, with the club crest on the
 * chest. No gradients or ids, so any number can sit on one page, and no
 * animation of its own (the parent can move it with CSS). Server-safe.
 *
 * `mark` replaces the crest with short text (an initial) for small sizes,
 * where the crest's lines would blur together.
 */
const KIT: Record<Side, { body: string; shade: string; trim: string; crest: string; mark: string; seam: string }> = {
  A: { body: "#f5f0e6", shade: "#e2d7c3", trim: "#9e3b2e", crest: "#9c7a46", mark: "#9e3b2e", seam: "#cbbba0" },
  B: { body: "#a8402f", shade: "#86301f", trim: "#f5f0e6", crest: "#e3c47c", mark: "#f5f0e6", seam: "#7a2a1c" },
};

const BODY =
  "M70 18 Q100 34 130 18 L168 34 Q184 41 190 58 L198 92 L166 104 L160 86 L160 206 Q100 216 40 206 L40 86 L34 104 L2 92 L10 58 Q16 41 32 34 Z";

export function Jersey({
  side,
  size = 120,
  mark,
  captain = false,
  className = "",
  title,
}: {
  side: Side;
  size?: number;
  mark?: string;
  captain?: boolean;
  className?: string;
  title?: string;
}) {
  const k = KIT[side];
  return (
    <svg
      className={`jersey jersey-${side} ${className}`}
      viewBox="0 0 200 220"
      width={size}
      height={(size * 220) / 200}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={BODY} fill={k.body} stroke={k.seam} strokeWidth="2" strokeLinejoin="round" />
      {/* Side shading and the sleeve seams. */}
      <path d="M40 86 L40 206 Q50 208 58 209 L58 96 Z" fill={k.shade} opacity="0.7" />
      <path d="M160 86 L160 206 Q150 208 142 209 L142 96 Z" fill={k.shade} opacity="0.7" />
      <path d="M40 86 L32 34 M160 86 L168 34" stroke={k.seam} strokeWidth="1.6" fill="none" />
      {/* Collar and cuffs in the trim colour. */}
      <path d="M70 18 Q100 34 130 18 L124 14 Q100 26 76 14 Z" fill={k.trim} />
      <path d="M78 22 Q100 44 122 22" stroke={k.trim} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M2 92 L34 104 L36 96 L4 84 Z" fill={k.trim} />
      <path d="M198 92 L166 104 L164 96 L196 84 Z" fill={k.trim} />
      {/* Hem stripe. */}
      <path d="M40 196 Q100 206 160 196 L160 202 Q100 212 40 202 Z" fill={k.trim} opacity="0.9" />
      {mark ? (
        <text x="100" y="128" textAnchor="middle" dominantBaseline="middle" fill={k.mark} fontSize="62" fontWeight="700" fontFamily="var(--display, serif)">
          {mark}
        </text>
      ) : (
        // The crest, centred on the chest (crest artwork is 240 × 300).
        <g transform="translate(76 60) scale(0.2)" fill="none" stroke={k.crest} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
          {CREST_PATHS.crown.map((d) => <path key={d} d={d} />)}
          <path d={CREST_PATHS.shield[0]} strokeWidth="8" />
          <g strokeWidth="11" strokeLinecap="butt" strokeLinejoin="miter">
            {CREST_PATHS.monogram.map((d) => <path key={d} d={d} />)}
          </g>
        </g>
      )}
      {!mark && (
        <text x="100" y="140" textAnchor="middle" fill={k.crest} fontSize="11" letterSpacing="3" fontFamily="var(--mono, monospace)">
          RSFC
        </text>
      )}
      {captain && (
        <g>
          <path d="M166 58 L192 66 L188 80 L162 72 Z" fill="#c9a85c" stroke="#85663a" strokeWidth="1.5" />
          <text x="177" y="72" textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="800" fill="#2b2118" transform="rotate(16 177 72)" fontFamily="var(--mono, monospace)">
            C
          </text>
        </g>
      )}
    </svg>
  );
}
