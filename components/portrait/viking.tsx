import type { PortraitLook } from "@/config/portraits";

/**
 * Viking kit for the squad portraits, in the style of an ink-drawn war
 * poster: the figure in greys and black, with blaze-orange war paint and
 * markings (the card behind is the same orange). The player's own face,
 * beard, skin tone (as a grey), glasses and smile are kept, so they stay
 * recognisable; the gear is picked per player, deterministically.
 */
export const BLAZE = "#ff6a00";
const INK = "#111111";

export interface VikingGear {
  head: "helm" | "braids";
  paint: 0 | 1 | 2;
  weapon: "axe" | "spear";
  shield: boolean;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function vikingGear(id: string, look: PortraitLook): VikingGear {
  const h = hash(id);
  // Caps become helms; shaved/crop heads mostly get helms too, so nobody looks bald under the braids.
  const helm = look.hair === "shaved" || look.hair === "crop" ? true : look.cap || look.hair === "receding" ? h % 4 !== 0 : h % 2 === 0;
  return { head: helm ? "helm" : "braids", paint: (h % 3) as 0 | 1 | 2, weapon: (h >> 3) % 3 === 0 ? "spear" : "axe", shield: (h >> 5) % 4 !== 0 };
}

/** Any colour → an ink grey with a bit more contrast (the duotone look). */
export function ink(hex: string): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  let s = m[1];
  if (s.length === 3) s = [...s].map((c) => c + c).join("");
  const n = parseInt(s, 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  const v = Math.round(Math.max(18, Math.min(236, (l - 128) * 1.3 + 122)));
  const x = v.toString(16).padStart(2, "0");
  return `#${x}${x}${x}`;
}

/** The look in ink greys. Kit becomes the tunic under the mail. */
export function inkLook(look: PortraitLook): PortraitLook {
  return {
    ...look,
    skin: ink(look.skin),
    shade: ink(look.shade),
    hairColor: ink(look.hairColor),
    beardColor: ink(look.beardColor),
    iris: "#2a2a2a",
    kit: ink(look.kit),
    kitTrim: ink(look.kitTrim),
    glasses: look.glasses ? { ...look.glasses, frame: "#151515" } : undefined,
    cap: undefined,
    extras: undefined,
  };
}

const CX = 100;

/** Behind the body: shield over the left shoulder, axe or spear over the right. */
export function VikingBack({ gear, g }: { gear: VikingGear; g: (s: string) => string }) {
  return (
    <g>
      {gear.weapon === "axe" ? (
        <g>
          <path d="M150 240 L182 96" stroke="#3a3a3a" strokeWidth="7" strokeLinecap="round" />
          <path d="M150 240 L182 96" stroke="#6d6d6d" strokeWidth="2" strokeLinecap="round" />
          {/* bearded axe head */}
          <path d="M176 106 C190 96 206 100 210 112 C202 112 196 120 196 134 C190 124 182 122 174 126 Z" fill="#9a9a9a" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M200 110 C203 116 202 124 197 131" fill="none" stroke="#e8e8e8" strokeWidth="1.6" opacity="0.7" />
          <path d="M178 112 L188 114 M177 118 L186 120" stroke={INK} strokeWidth="1.6" />
        </g>
      ) : (
        <g>
          <path d="M156 240 L186 70" stroke="#3a3a3a" strokeWidth="5" strokeLinecap="round" />
          <path d="M186 70 L182 56 L194 40 L192 60 L188 72 Z" fill="#a0a0a0" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M184 78 L190 80 M183 84 L189 86" stroke={BLAZE} strokeWidth="2.4" />
        </g>
      )}
      {gear.shield && (
        <g>
          <circle cx="24" cy="206" r="50" fill="#5b5b5b" stroke={INK} strokeWidth="4" />
          <clipPath id={g("shield")}>
            <circle cx="24" cy="206" r="48" />
          </clipPath>
          <g clipPath={`url(#${g("shield")})`}>
            {[-22, -6, 10, 26, 42, 58].map((x) => (
              <path key={x} d={`M${x} 150 L${x} 260`} stroke={INK} strokeWidth="1.2" opacity="0.5" />
            ))}
            <path d="M24 206 L24 150 A56 56 0 0 1 80 206 Z" fill={BLAZE} />
            <path d="M24 206 L24 262 A56 56 0 0 1 -32 206 Z" fill={BLAZE} />
          </g>
          <circle cx="24" cy="206" r="13" fill="#8a8a8a" stroke={INK} strokeWidth="2.4" />
          <circle cx="21" cy="202" r="4" fill="#ddd" opacity="0.6" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2;
            return <circle key={i} cx={24 + Math.cos(a) * 44} cy={206 + Math.sin(a) * 44} r="2" fill={INK} />;
          })}
        </g>
      )}
    </g>
  );
}

/** Over the tunic: mail on the chest, a fur mantle on the shoulders, a strap and a brooch. */
export function VikingBody({ g, torso, tunic }: { g: (s: string) => string; torso: string; tunic: string }) {
  // Fur edge: jagged tufts along the bottom of the mantle.
  const tufts = (x0: number, x1: number, y0: number, y1: number, n: number) => {
    let d = "";
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      d += `${i ? " L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} L${(x + (x1 - x0) / n / 2).toFixed(1)} ${(y + 9 + (i % 2) * 4).toFixed(1)}`;
    }
    return d;
  };
  return (
    <g>
      <defs>
        <pattern id={g("mail")} width="6" height="5" patternUnits="userSpaceOnUse">
          <rect width="6" height="5" fill="#4a4a4a" />
          <path d="M0 5 A3 3 0 0 1 6 5 M-3 2.5 A3 3 0 0 1 3 2.5 M3 2.5 A3 3 0 0 1 9 2.5" fill="none" stroke="#8c8c8c" strokeWidth="0.9" />
        </pattern>
      </defs>
      <g clipPath={`url(#${g("torso")})`}>
        <path d={torso} fill={tunic} />
        {/* mail shirt over the tunic */}
        <path d="M46 240 C52 214 70 200 84 196 L116 196 C130 200 148 214 154 240 Z" fill={`url(#${g("mail")})`} />
        {/* blaze rune on the chest, like a painted mark showing through */}
        <path d="M100 206 L100 236 M100 212 L110 204 M100 222 L110 214 M100 214 L90 206" stroke={BLAZE} strokeWidth="3.2" strokeLinecap="round" fill="none" />
        {/* strap across the chest */}
        <path d="M60 200 L150 240" stroke="#2a2a2a" strokeWidth="7" />
        <path d="M60 200 L150 240" stroke="#5a5a5a" strokeWidth="1" strokeDasharray="3 3" />
        {/* fur mantle over both shoulders */}
        <path d={`M10 240 C14 214 40 196 74 190 C70 202 62 212 50 222 C40 230 34 236 30 240 Z`} fill="#2e2e2e" />
        <path d={`M190 240 C186 214 160 196 126 190 C130 202 138 212 150 222 C160 230 166 236 170 240 Z`} fill="#2e2e2e" />
        <path d={tufts(76, 30, 190, 236, 7)} fill="none" stroke="#2e2e2e" strokeWidth="4" strokeLinejoin="round" />
        <path d={tufts(124, 170, 190, 236, 7)} fill="none" stroke="#2e2e2e" strokeWidth="4" strokeLinejoin="round" />
        <g stroke="#7a7a7a" strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
          {[[22, 226], [34, 214], [48, 204], [62, 196], [178, 226], [166, 214], [152, 204], [138, 196]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y} l${x < CX ? 5 : -5} 6`} />
          ))}
        </g>
      </g>
      {/* knot brooch pinning the mantle */}
      <circle cx="68" cy="200" r="7.5" fill="#9a9a9a" stroke={INK} strokeWidth="2" />
      <path d="M63 200 Q68 193 73 200 Q68 207 63 200 Z M68 195 L68 205" fill="none" stroke={INK} strokeWidth="1.3" />
    </g>
  );
}

/** War paint, drawn on the skin (inside the face clip, under the features). */
export function WarPaint({ paint, cw, eyeY, chin }: { paint: VikingGear["paint"]; cw: number; eyeY: number; chin: number }) {
  if (paint === 0)
    // A band across the eyes, ragged at the ends.
    return <path d={`M${CX - cw - 4} ${eyeY - 9} L${CX + cw + 4} ${eyeY - 12} L${CX + cw + 4} ${eyeY + 7} L${CX + cw - 6} ${eyeY + 4} L${CX - cw + 4} ${eyeY + 10} L${CX - cw - 4} ${eyeY + 6} Z`} fill={BLAZE} opacity="0.92" />;
  if (paint === 1)
    // Three claw stripes down over the left eye.
    return (
      <g stroke={BLAZE} strokeWidth="4.2" strokeLinecap="round" opacity="0.95">
        <path d={`M${CX - 30} ${eyeY - 30} L${CX - 34} ${eyeY + 26}`} />
        <path d={`M${CX - 20} ${eyeY - 32} L${CX - 22} ${eyeY + 30}`} />
        <path d={`M${CX - 10} ${eyeY - 30} L${CX - 10} ${eyeY + 22}`} />
      </g>
    );
  // A rune on the brow and a stripe down the chin.
  return (
    <g stroke={BLAZE} strokeWidth="3.6" strokeLinecap="round" fill="none" opacity="0.95">
      <path d={`M${CX} ${eyeY - 40} L${CX} ${eyeY - 18} M${CX} ${eyeY - 34} L${CX + 7} ${eyeY - 40} M${CX} ${eyeY - 34} L${CX - 7} ${eyeY - 40}`} />
      <path d={`M${CX} ${chin - 14} L${CX} ${chin + 4}`} strokeWidth="5" />
    </g>
  );
}

/** A braid with metal rings, hanging from (x, y). */
function Braid({ x, y, len, c }: { x: number; y: number; len: number; c: string }) {
  const n = Math.round(len / 9);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <ellipse key={i} cx={x + (i % 2 ? 1.5 : -1.5)} cy={y + i * 9} rx="5" ry="6" fill={c} stroke={INK} strokeWidth="1.1" />
      ))}
      <rect x={x - 5.5} y={y + len * 0.45} width="11" height="5" rx="1.5" fill="#a8a8a8" stroke={INK} strokeWidth="1" />
      <rect x={x - 5.5} y={y + n * 9 - 6} width="11" height="5" rx="1.5" fill={BLAZE} stroke={INK} strokeWidth="1" />
    </g>
  );
}

/** A braided tail on full and long beards. */
export function BeardBraid({ look, chin }: { look: PortraitLook; chin: number }) {
  if (look.beard !== "full" && look.beard !== "long") return null;
  return <Braid x={CX} y={chin + (look.beard === "long" ? 22 : 12)} len={look.beard === "long" ? 30 : 22} c={look.beardColor} />;
}

/** Head gear, drawn in the front-hair layer. */
export function VikingHead({ gear, look, cw }: { gear: VikingGear; look: PortraitLook; cw: number }) {
  if (gear.head === "braids") {
    return (
      <g>
        <Braid x={CX - cw - 1} y={104} len={62} c={look.hairColor} />
        <Braid x={CX + cw + 1} y={104} len={62} c={look.hairColor} />
        {/* leather headband with a blaze stud */}
        <path d={`M${CX - cw - 2} 86 Q${CX} 72 ${CX + cw + 2} 86`} fill="none" stroke="#2a2a2a" strokeWidth="6" />
        <circle cx={CX} cy={78.5} r="3.6" fill={BLAZE} stroke={INK} strokeWidth="1.2" />
      </g>
    );
  }
  // Nasal helm: an iron dome on a riveted brow band, with a nose guard.
  const L = CX - cw - 6, R = CX + cw + 6;
  return (
    <g>
      <path d={`M${L} 104 C${L - 2} 36 ${R + 2} 36 ${R} 104 Q${CX} 88 ${L} 104 Z`} fill="#7c7c7c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {/* dome shading and highlight */}
      <path d={`M${CX + 6} 44 C${R - 6} 50 ${R} 76 ${R - 1} 98 Q${CX + 20} 90 ${CX + 6} 90 Z`} fill="#4c4c4c" />
      <path d={`M${CX - 30} 64 Q${CX - 22} 46 ${CX - 4} 42`} fill="none" stroke="#e4e4e4" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
      {/* crest ridge and cross bands */}
      <path d={`M${CX} 40 L${CX} 92`} stroke={INK} strokeWidth="5" />
      <path d={`M${CX} 40 L${CX} 92`} stroke="#a6a6a6" strokeWidth="1.6" />
      {/* brow band */}
      <path d={`M${L} 104 Q${CX} 86 ${R} 104 L${R - 1} 96 Q${CX} 78 ${L + 1} 96 Z`} fill="#5a5a5a" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      {Array.from({ length: 7 }, (_, i) => {
        const t = (i + 0.5) / 7;
        const x = L + (R - L) * t;
        const y = 100 - Math.sin(t * Math.PI) * 9;
        return <circle key={i} cx={x} cy={y} r="1.8" fill="#d0d0d0" stroke={INK} strokeWidth="0.8" />;
      })}
      {/* blaze stripe painted on the dome */}
      <path d={`M${CX - 13} 46 Q${CX - 18} 70 ${CX - 16} 90`} fill="none" stroke={BLAZE} strokeWidth="5" strokeLinecap="round" />
      {/* nose guard */}
      <path d={`M${CX - 5} 92 L${CX + 5} 92 L${CX + 3.5} 132 L${CX} 136 L${CX - 3.5} 132 Z`} fill="#8a8a8a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d={`M${CX - 1.5} 96 L${CX - 1} 128`} stroke="#e0e0e0" strokeWidth="1" opacity="0.7" />
    </g>
  );
}
