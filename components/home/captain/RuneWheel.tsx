import type { ReactNode } from "react";

/**
 * The glyph wheel behind the captain: twelve club sigils (ball, whistle, cup,
 * armband…) on a thin double ring with spokes. Pure SVG/CSS: the ring turns
 * slowly and each glyph counter-turns so it stays upright. Decorative only.
 */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const GLYPHS: { name: string; g: ReactNode }[] = [
  { name: "ball", g: <><circle cx="24" cy="24" r="17" {...S} /><path d="M24 16l7.6 5.5-2.9 9h-9.4l-2.9-9z" fill="currentColor" /><path d="M24 16V7M31.6 21.5l8.4-2.8M28.7 30.5l5.3 7.2M19.3 30.5l-5.3 7.2M16.4 21.5L8 18.7" {...S} /></> },
  { name: "armband", g: <><circle cx="24" cy="24" r="18" {...S} /><circle cx="24" cy="24" r="12.5" {...S} strokeWidth={1.6} /><path d="M29.5 18.5a8 8 0 1 0 0 11" {...S} strokeWidth={4} /></> },
  { name: "cup", g: <><path d="M14 8h20v8a10 10 0 0 1-20 0z" fill="currentColor" /><path d="M14 11H8a6 6 0 0 0 7 8M34 11h6a6 6 0 0 1-7 8M24 26v8M16 41h16M19 34h10l2 7H17z" {...S} /></> },
  { name: "whistle", g: <><path d="M8 20a10 10 0 1 0 19 5l13-.5V16H17a10 10 0 0 0-9 4z" fill="currentColor" /><path d="M40 16v-5M24 16v-4" {...S} /><circle cx="17" cy="26" r="3" fill="var(--rw-bg, #1c1a17)" /></> },
  { name: "laurel", g: <><path d="M24 42C12 38 8 26 12 12M24 42c12-4 16-16 12-30" {...S} /><g fill="currentColor"><ellipse cx="9" cy="20" rx="2.6" ry="5" transform="rotate(-25 9 20)" /><ellipse cx="10" cy="29" rx="2.6" ry="5" transform="rotate(-45 10 29)" /><ellipse cx="16" cy="36" rx="2.6" ry="5" transform="rotate(-65 16 36)" /><ellipse cx="39" cy="20" rx="2.6" ry="5" transform="rotate(25 39 20)" /><ellipse cx="38" cy="29" rx="2.6" ry="5" transform="rotate(45 38 29)" /><ellipse cx="32" cy="36" rx="2.6" ry="5" transform="rotate(65 32 36)" /></g></> },
  { name: "knot", g: <><circle cx="24" cy="24" r="17" {...S} strokeWidth={4.4} /><path d="M12 12l24 24M36 12L12 36" {...S} strokeWidth={4.4} /></> },
  { name: "boot", g: <><path d="M15 6h11v17c3 2 9 3 13 5 3 1.5 3 6 0 7H9c-2 0-3-1.5-3-3l4-9c2-4 5-7 5-10z" fill="currentColor" /><path d="M11 40v3M19 40v3M27 40v3M35 40v3" {...S} strokeWidth={2.6} /></> },
  { name: "goal", g: <><path d="M6 40V12h36v28" {...S} strokeWidth={4} /><path d="M12 12v28M18 12v28M24 12v28M30 12v28M36 12v28M6 19h36M6 26h36M6 33h36" {...S} strokeWidth={1.4} /></> },
  { name: "spiral", g: <path d="M24 24c0-2 3-2 3 0 0 4-6 4-6 0 0-6 9-6 9 0 0 8-12 8-12 0 0-10 15-10 15 0 0 12-18 12-18 0" {...S} strokeWidth={3.4} /> },
  { name: "flag", g: <><path d="M14 43V6" {...S} strokeWidth={3.6} /><path d="M15 7c8-3 12 4 22 1v14c-10 3-14-4-22-1z" fill="currentColor" /><path d="M7 43h18" {...S} /></> },
  { name: "star", g: <path d="M24 5l5.6 12.2 13.3 1.5-9.9 9 2.8 13.1L24 34.1l-11.8 6.7 2.8-13.1-9.9-9 13.3-1.5z" fill="currentColor" /> },
  { name: "crown", g: <><path d="M7 36L5 14l11 9 8-14 8 14 11-9-2 22z" fill="currentColor" /><path d="M8 42h32" {...S} /></> },
];

/** Round so the server and browser print identical numbers (no hydration mismatch). */
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function RuneWheel() {
  const n = GLYPHS.length;
  return (
    <div className="rune-wheel" aria-hidden="true">
      <svg className="rune-rings" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="49.6" />
        <circle cx="50" cy="50" r="36.5" />
        {Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) / n) * Math.PI * 2;
          return (
            <line key={i} x1={r3(50 + Math.sin(a) * 36.5)} y1={r3(50 - Math.cos(a) * 36.5)} x2={r3(50 + Math.sin(a) * 49.6)} y2={r3(50 - Math.cos(a) * 49.6)} />
          );
        })}
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2;
          return <line key={`s${i}`} className="spoke" x1="50" y1="50" x2={r3(50 + Math.sin(a) * 36.5)} y2={r3(50 - Math.cos(a) * 36.5)} />;
        })}
      </svg>
      {GLYPHS.map((gl, i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <span
            key={gl.name}
            className="rune"
            style={{ left: `${r3(50 + Math.sin(a) * 43)}%`, top: `${r3(50 - Math.cos(a) * 43)}%`, ["--d" as string]: `${r3(i * 0.11)}s` }}
          >
            <svg viewBox="0 0 48 48">{gl.g}</svg>
          </span>
        );
      })}
    </div>
  );
}

/** A few faint glyphs drifting in the sky, like the stray runes in the storm. */
export function StrayRunes() {
  const spots = [
    { i: 8, x: 9, y: 12, s: 1 },
    { i: 9, x: 88, y: 16, s: 0.8 },
    { i: 10, x: 5, y: 62, s: 0.7 },
    { i: 4, x: 92, y: 55, s: 0.9 },
    { i: 5, x: 78, y: 82, s: 0.6 },
  ];
  return (
    <div className="stray-runes" aria-hidden="true">
      {spots.map((p, k) => (
        <span key={k} style={{ left: `${p.x}%`, top: `${p.y}%`, ["--s" as string]: p.s, ["--k" as string]: k }}>
          <svg viewBox="0 0 48 48">{GLYPHS[p.i].g}</svg>
        </span>
      ))}
    </div>
  );
}
