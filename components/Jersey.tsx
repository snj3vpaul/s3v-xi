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
  A: { body: "#f4f6f8", shade: "#d6dde4", trim: "#c8503f", crest: "#4f7fa3", mark: "#13161a", seam: "#b7c3ce" },
  B: { body: "#c8503f", shade: "#9b3a2e", trim: "#f4f6f8", crest: "#f4f6f8", mark: "#f4f6f8", seam: "#8a3328" },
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
          <path d="M166 58 L192 66 L188 80 L162 72 Z" fill="#f0ad3c" stroke="#1b1305" strokeWidth="1.5" />
          <text x="177" y="72" textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="800" fill="#1b1305" transform="rotate(16 177 72)" fontFamily="var(--display, sans-serif)">
            C
          </text>
        </g>
      )}
    </svg>
  );
}

/**
 * The back of the shirt: name across the shoulders, a number heat-pressed below
 * (vinyl in the kit's mark colour with a trim-coloured edge). No crest on the back.
 */
export function JerseyBack({ side, name, number, size = 200, className = "" }: { side: Side; name: string; number: number | string; size?: number; className?: string }) {
  const k = KIT[side];
  const label = name.toUpperCase();
  // Long names are squeezed to fit the shoulders, the way a kit printer would.
  const fit = label.length > 8 ? { textLength: 104, lengthAdjust: "spacingAndGlyphs" as const } : {};
  return (
    <svg className={`jersey jersey-back jersey-${side} ${className}`} viewBox="0 0 200 220" width={size} height={(size * 220) / 200} aria-hidden="true">
      <path d={BODY} fill={k.body} stroke={k.seam} strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 86 L40 206 Q50 208 58 209 L58 96 Z" fill={k.shade} opacity="0.7" />
      <path d="M160 86 L160 206 Q150 208 142 209 L142 96 Z" fill={k.shade} opacity="0.7" />
      <path d="M40 86 L32 34 M160 86 L168 34" stroke={k.seam} strokeWidth="1.6" fill="none" />
      {/* Back of the collar: a plain band. */}
      <path d="M70 18 Q100 30 130 18 L127 13 Q100 24 73 13 Z" fill={k.trim} />
      <path d="M2 92 L34 104 L36 96 L4 84 Z" fill={k.trim} />
      <path d="M198 92 L166 104 L164 96 L196 84 Z" fill={k.trim} />
      <path d="M40 196 Q100 206 160 196 L160 202 Q100 212 40 202 Z" fill={k.trim} opacity="0.9" />
      <text x="100" y="58" textAnchor="middle" fill={k.mark} fontSize="19" fontWeight="760" letterSpacing="2.6" fontFamily="var(--display, sans-serif)" {...fit}>
        {label}
      </text>
      <text
        x="100"
        y="160"
        textAnchor="middle"
        fill={k.mark}
        stroke={k.trim}
        strokeWidth="5"
        paintOrder="stroke"
        strokeLinejoin="round"
        fontSize="96"
        fontWeight="860"
        fontFamily="var(--display, sans-serif)"
      >
        {number}
      </text>
    </svg>
  );
}
