/**
 * The RSFC crest as a monoline mark: crown, double-line shield, the RSFC
 * monogram in flowing strokes, EST. 2015 and a ball. One stroke weight, round
 * joins, champagne gold, after the club's crest and a minimal line-art
 * reference.
 *
 * `sweep` adds a band of light that travels left to right across every
 * stroke, once per `beat` seconds (SVG animateTransform on the gradient, so it
 * costs no JavaScript).
 */
const W = 240;
const H = 300;

export const CREST_PATHS = {
  crown: [
    "M80 80 L68 46 L93 63 L107 42 L120 22 L133 42 L147 63 L172 46 L160 80",
    "M80 84 Q120 74 160 84",
  ],
  shield: [
    "M40 104 Q120 82 200 104 L200 186 Q200 246 120 282 Q40 246 40 186 Z",
    "M52 114 Q120 96 188 114 L188 186 Q188 238 120 268 Q52 238 52 186 Z",
  ],
  // R S (top row) and F C (bottom row): geometric, square-cut ends, mitred corners,
  // one stroke width, cap height 52 (rows 112–164 and 182–234), true circular curves.
  monogram: [
    "M71.5 164 V112",
    "M71.5 115.5 H92 A12.5 12.5 0 0 1 92 140.5 H71.5",
    "M90 140.5 L106.5 164",
    "M166 115.5 H134.5 A11.25 11.25 0 0 0 134.5 138 H154.5 A11.25 11.25 0 0 1 154.5 160.5 H121",
    "M106 185.5 H71.5 V234",
    "M71.5 208 H98",
    "M167 185.5 H141 A22.5 22.5 0 0 0 141 230.5 H167",
  ],
  rule: ["M60 246 H78", "M162 246 H180"],
} as const;

function Ball({ stroke }: { stroke: string }) {
  return (
    <g stroke={stroke} fill="none" strokeWidth="1.6" strokeLinejoin="round">
      <circle cx="120" cy="262" r="8.5" />
      <path d="M120 257.5 L124.3 260.6 L122.7 265.6 L117.3 265.6 L115.7 260.6 Z" fill={stroke} />
      <path d="M120 253.5 V257.5 M128.3 259.4 L124.3 260.6 M125.7 269 L122.7 265.6 M114.3 269 L117.3 265.6 M111.7 259.4 L115.7 260.6" />
    </g>
  );
}

export function ClubCrest({ sweep = false, beat = 1.25, className, title = "RSFC crest" }: { sweep?: boolean; beat?: number; className?: string; title?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      <defs>
        <linearGradient id="crest-gold" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="285">
          <stop offset="0" stopColor="#f3dca4" />
          <stop offset="0.55" stopColor="#d6ad5c" />
          <stop offset="1" stopColor="#a98236" />
        </linearGradient>
        {sweep && (
          <linearGradient id="crest-sweep" gradientUnits="userSpaceOnUse" x1="-90" y1="0" x2="0" y2="40">
            <stop offset="0" stopColor="#fff6dc" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fffaf0" stopOpacity="1" />
            <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
            <animateTransform attributeName="gradientTransform" type="translate" from="-20 0" to={`${W + 110} 0`} dur={`${beat}s`} repeatCount="indefinite" />
          </linearGradient>
        )}
      </defs>
      <g fill="none" stroke="url(#crest-gold)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <g strokeLinejoin="miter" strokeMiterlimit="6">
          {CREST_PATHS.crown.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path d={CREST_PATHS.shield[0]} strokeWidth="5" />
        <path d={CREST_PATHS.shield[1]} strokeWidth="2.2" opacity="0.85" />
        <g strokeWidth="7" strokeLinecap="butt" strokeLinejoin="miter" strokeMiterlimit="4">
          {CREST_PATHS.monogram.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {CREST_PATHS.rule.map((d) => (
          <path key={d} d={d} strokeWidth="1.6" />
        ))}
      </g>
      <text x="120" y="250" textAnchor="middle" fill="#d6ad5c" fontSize="10.5" fontWeight="600" letterSpacing="3.2" textRendering="geometricPrecision" fontFamily="Manrope Variable, Manrope, system-ui, sans-serif">
        EST. 2015
      </text>
      <Ball stroke="#d6ad5c" />
      {sweep && (
        <g className="crest-sweep" fill="none" stroke="url(#crest-sweep)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          {[...CREST_PATHS.crown, ...CREST_PATHS.shield, ...CREST_PATHS.rule].map((d) => (
            <path key={d} d={d} />
          ))}
          <g strokeWidth="7" strokeLinecap="butt" strokeLinejoin="miter">
            {CREST_PATHS.monogram.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <circle cx="120" cy="262" r="8.5" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}
