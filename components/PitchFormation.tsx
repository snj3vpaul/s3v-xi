"use client";

import { useMemo, type CSSProperties } from "react";
import { getPlayer, playerName, type Position } from "@/config/club";
import type { Side } from "@/lib/league/types";
import { Mascot } from "@/components/Mascot";

/**
 * A team from the team sheet laid out on a pitch in a tactical shape.
 *
 * The scorecard records who played, not where, so this is an illustration:
 * players go to slots that suit their usual position. It is drawn from a seed
 * (match + side), so the same match always shows the same picture, and it
 * says so on the card. Only seven are on at once; anyone beyond seven is shown
 * on the touchline, because everyone rotates through rolling subs.
 */

export const ON_FIELD = 7;

type Role = "GK" | Position;
/** x: 0 = own goal line, 100 = opponent's. y: 0 = top touchline, 100 = bottom. */
interface Slot { x: number; y: number; role: Role }
type Line = [x: number, role: Role, n: number];

/** Tactical shapes by number of outfield players (field minus the keeper). */
const SHAPES: Record<number, { name: string; lines: Line[] }[]> = {
  6: [
    { name: "2-3-1", lines: [[27, "DEF", 2], [55, "CM", 3], [83, "ATT", 1]] },
    { name: "3-2-1", lines: [[26, "DEF", 3], [53, "CM", 2], [83, "ATT", 1]] },
    { name: "2-1-2-1", lines: [[25, "DEF", 2], [44, "CM", 1], [63, "CAM", 2], [85, "ATT", 1]] },
    { name: "3-1-2", lines: [[26, "DEF", 3], [51, "CM", 1], [78, "ATT", 2]] },
    { name: "2-2-2", lines: [[27, "DEF", 2], [53, "CM", 2], [80, "ATT", 2]] },
    { name: "1-3-2", lines: [[25, "DEF", 1], [50, "CM", 3], [78, "ATT", 2]] },
  ],
  5: [
    { name: "2-2-1", lines: [[27, "DEF", 2], [55, "CM", 2], [83, "ATT", 1]] },
    { name: "2-1-2", lines: [[27, "DEF", 2], [50, "CM", 1], [78, "ATT", 2]] },
    { name: "1-2-1-1", lines: [[25, "DEF", 1], [46, "CM", 2], [66, "CAM", 1], [85, "ATT", 1]] },
  ],
  4: [
    { name: "2-1-1", lines: [[28, "DEF", 2], [55, "CM", 1], [82, "ATT", 1]] },
    { name: "1-2-1", lines: [[28, "DEF", 1], [54, "CM", 2], [82, "ATT", 1]] },
  ],
  3: [{ name: "1-1-1", lines: [[30, "DEF", 1], [55, "CM", 1], [80, "ATT", 1]] }],
  2: [{ name: "1-1", lines: [[35, "DEF", 1], [70, "ATT", 1]] }],
  1: [{ name: "1", lines: [[55, "CM", 1]] }],
};

/** Which positions suit a slot, best first. */
const SUITS: Record<Role, (Position | null)[]> = {
  GK: [],
  DEF: ["DEF", "CM"],
  CM: ["CM", "CAM", "DEF"],
  CAM: ["CAM", "CM", "ATT"],
  ATT: ["ATT", "CAM"],
};

const BENCH_Y = 116; // touchline strip under the pitch

/** Small deterministic PRNG (mulberry32) seeded from a string. */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let t = h >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: readonly T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Lineup {
  shape: string;
  slots: Slot[];
  /** Player per slot. */
  start: string[];
  /** On the touchline (rolling subs). */
  bench: string[];
}

export function drawLineup(ids: string[], seed: string): Lineup {
  const rnd = seeded(seed);
  const fieldN = Math.min(ON_FIELD, ids.length);
  const outfield = Math.max(0, fieldN - 1);
  const options = SHAPES[outfield] ?? [];
  const shape = options.length ? options[Math.floor(rnd() * options.length)] : { name: "", lines: [] as Line[] };
  const slots: Slot[] = fieldN ? [{ x: 7, y: 50, role: "GK" }] : [];
  for (const [x, role, n] of shape.lines) for (let i = 0; i < n; i++) slots.push({ x, y: ((i + 1) * 100) / (n + 1), role });

  const order = shuffle(ids, rnd);
  const bench = order.slice(fieldN);
  const starters = order.slice(0, fieldN);

  // Place the starters by position; the keeper is whoever is left.
  const start = new Array<string>(slots.length);
  const used = new Set<string>();
  for (let pass = 0; pass < 3; pass++) {
    slots.forEach((s, i) => {
      if (s.role === "GK" || start[i]) return;
      const want = SUITS[s.role][pass];
      if (!want) return;
      const p = starters.find((id) => !used.has(id) && getPlayer(id)?.position === want);
      if (p) { start[i] = p; used.add(p); }
    });
  }
  slots.forEach((_, i) => {
    if (start[i]) return;
    const p = starters.find((id) => !used.has(id))!;
    start[i] = p;
    used.add(p);
  });
  return { shape: shape.name, slots, start, bench };
}

export function PitchFormation({ ids, side, matchId, label }: { ids: string[]; side: Side; matchId: string; label: string }) {
  const lineup = useMemo(() => drawLineup(ids, `${matchId}:${side}`), [ids, matchId, side]);

  // Touchline spots, spread along the strip under the pitch.
  const benchX = (i: number, n: number) => 50 + (i - (n - 1) / 2) * 13;

  type Person = { id: string; x: number; y: number; gk: boolean; benched: boolean };
  const people: Person[] = [];
  lineup.start.forEach((id, i) => people.push({ id, x: lineup.slots[i].x, y: lineup.slots[i].y, gk: lineup.slots[i].role === "GK", benched: false }));
  lineup.bench.forEach((id, i) => people.push({ id, x: benchX(i, lineup.bench.length), y: BENCH_Y, gk: false, benched: true }));

  const n = ids.length;
  return (
    <figure className={`pitch-card pitch-${side}`} aria-label={`${label}, illustrative shape`}>
      <div className="pitch-head">
        <span>{n}-a-side{lineup.shape ? ` · ${lineup.shape}` : ""}</span>
        <span className="pitch-count">{Math.min(ON_FIELD, n)} on{n > ON_FIELD ? ` · ${n - ON_FIELD} off` : ""}</span>
      </div>
      <div className="pitch-wrap">
        <div className="pitch" aria-hidden="true">
          <i className="pl-half" />
          <i className="pl-circle" />
          <i className="pl-box pl-box-l" />
          <i className="pl-box pl-box-r" />
        </div>
        {n > ON_FIELD && <div className="bench-line" aria-hidden="true"><span>Subs</span></div>}
        <ul className="pitch-players">
          {people.map((p, i) => (
            <li
              key={p.id}
              className={`pp${p.gk ? " pp-gk" : ""}${p.benched ? " pp-bench" : ""}`}
              style={{ left: `${p.x}%`, top: `${(p.y / 124) * 100}%`, ["--i" as string]: i } as CSSProperties}
            >
              <Mascot id={p.id} side={side} variant="head" size={38} />
              <span className="pp-name">{playerName(p.id)}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="pitch-cap">
        Illustrative shape: the scoresheet records who played, not where.{n > ON_FIELD ? " Rolling subs, so everyone takes a turn off." : ""}
      </figcaption>
    </figure>
  );
}
