"use client";

import { Icon, Stars } from "@/components/Icon";
import { DropInBadge } from "@/components/ui";

import type { OutFlag } from "@/lib/league/ledger";
import { REASON_ICON, REASON_LABEL, untilText } from "@/lib/league/absenceText";import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CLUB, FORMATION_RANGE, PICK7, PICKABLE, POSITIONS, POSITION_LABEL, getPlayer, playerName, rangeLabel, rangeSummary, type Position } from "@/config/club";
import { canAdd, checkTeam, formationName, isFormationValid, starsTotal, stillNeeded, swapOptions, type StarMap } from "@/lib/league/pick7";
import { api } from "./api";
import { emitPick7 } from "./pick7Live";
import { Mascot } from "./Mascot";
import type { Side } from "@/lib/league/types";
import { reducedMotion } from "@/lib/client/motion";


/** Pitch rows for the seven, attack at the top (FPL-style); open "any position" seats last. */
const PITCH_ROWS = ["ATT", "CAM", "CM", "DEF", "ANY"] as const;

/** Fixed-position copy of an element's mascot, used for flights between the squad and the slots. */
function ghostOf(svg: Element, rect: DOMRect): HTMLDivElement {
  const g = document.createElement("div");
  g.className = "mascot-ghost";
  Object.assign(g.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  const copy = svg.cloneNode(true) as SVGElement;
  copy.style.width = "100%";
  copy.style.height = "100%";
  g.appendChild(copy);
  document.body.appendChild(g);
  return g;
}

interface PickerProps {
  /** Picks to start the editor with (an old seven already trimmed to what fits the formation). */
  initial: string[];
  /** The user's saved seven exactly as stored (for "dirty" and the over-budget allowance). */
  saved: string[];
  /** The saved captain (one of `saved`), if any. */
  savedCaptain: string | null;
  /** The saved vice-captain (one of `saved`), if any. */
  savedVice?: string | null;
  /** The saved bench player (outside `saved`), if any. */
  savedBench?: string | null;
  /** Players out for the next match day (week flags and admin-set absences). */
  unavailable?: Record<string, OutFlag>;
  /** e.g. "Thu 26 Nov", for the "out" flag. */
  nextLabel?: string | null;
  /** Current star rating per player. */
  stars: StarMap;
  /** Live share (0..1) of current sevens that include each player this gameweek. */
  ownership: Record<string, number>;
  deadlineLabel: string | null;
  /** Logged out: build a seven to try the game; saving stashes it and goes to sign-up. */
  guest?: boolean;
  /** Bib each player wears (White = A, Red = B), for drawing their shirt. */
  sides?: Record<string, Side>;
}

/** A guest's seven, kept in the browser until they have an account to save it to. */
const DRAFT_KEY = "rsfc-draft-seven";
type Draft = { picks: string[]; captain: string | null; vice: string | null; bench: string | null };


export function TeamPicker({
  initial,
  saved,
  savedCaptain,
  savedVice = null,
  savedBench = null,
  unavailable = {},
  nextLabel = null,
  stars,
  ownership,
  deadlineLabel,
  guest = false,
  sides = {},
}: PickerProps) {
  const router = useRouter();
  const [picks, setPicks] = useState<string[]>(initial);
  /** Exactly one of the seven: their points count double. */
  const [captain, setCaptain] = useState<string | null>(savedCaptain && initial.includes(savedCaptain) ? savedCaptain : null);
  /** Optional: takes the armband if the captain doesn't play. */
  const [vice, setVice] = useState<string | null>(savedVice && initial.includes(savedVice) && savedVice !== savedCaptain ? savedVice : null);
  /** A new account picks up the seven they built as a guest. */
  useEffect(() => {
    if (guest || saved.length) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Draft;
      if (!Array.isArray(d.picks) || !d.picks.length) return;
      setPicks(d.picks);
      setCaptain(d.captain);
      setVice(d.vice);
      setBench(d.bench);
      setMsg({ ok: true, text: "Here’s the seven you built before signing up. Save it to enter." });
    } catch {
      /* a bad draft is just ignored */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Optional: one player outside the seven who comes on for a starter who doesn't play. */
  const [bench, setBench] = useState<string | null>(savedBench && !initial.includes(savedBench) ? savedBench : null);
  /** The next tap on a squad player puts them on the bench. */
  const [benchMode, setBenchMode] = useState(false);
  const outNote = (id: string) => {
    const u = unavailable[id];
    if (!u) return null;
    const what = u.reason ? `${REASON_LABEL[u.reason]}, ${untilText(u.until)}` : "Flagged out";
    return `${what}${nextLabel ? ` (misses ${nextLabel})` : ""}${u.note ? `: ${u.note}` : ""}`;
  };
  const outIcon = (id: string) => {
    const r = unavailable[id]?.reason;
    return r ? REASON_ICON[r] : "⚑";
  };
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [said, setSaid] = useState("");
  /** A player tapped while their position was full: choose who they replace. */
  const [swapIn, setSwapIn] = useState<string | null>(null);
  /** Two-step removal: first tap arms it, second tap removes. */
  const [confirmRemove, setConfirmRemove] = useState(false);
  const need = CLUB.picksPerSelector;
  const dirty =
    picks.length !== saved.length || picks.some((p) => !saved.includes(p)) || captain !== savedCaptain || vice !== savedVice || bench !== savedBench;
  const toggleCaptain = (id: string) => {
    const next = captain === id ? null : id;
    setCaptain(next);
    if (next && vice === next) setVice(null);
    setSaid(next ? `${playerName(id)} is your captain: their points count double.` : "Captain removed. Choose one before saving.");
  };
  const toggleVice = (id: string) => {
    const next = vice === id ? null : id;
    setVice(next);
    if (next && captain === next) setCaptain(null);
    setSaid(next ? `${playerName(id)} is your vice-captain: they take the armband if your captain doesn't play.` : "Vice-captain removed.");
  };
  const putOnBench = (id: string) => {
    setBench(id);
    setBenchMode(false);
    setSwapIn(null);
    setSaid(`${playerName(id)} is on your bench: they come on if one of your seven doesn't play.`);
  };
  const clearBench = () => {
    setBench(null);
    setSaid("Bench cleared.");
  };

  const check = checkTeam(picks, stars, saved);
  const total = check.starsTotal;
  const savedTotal = isFormationValid(saved) ? starsTotal(saved, stars) : 0;
  /** Over-budget teams may be changed, but never to a higher total. */
  const cap = Math.max(PICK7.starBudget, savedTotal);
  const complete = picks.length === need;
  const posOf = (id: string) => getPlayer(id)?.position ?? null;
  const picksIn = (pos: Position) => picks.filter((id) => posOf(id) === pos);

  const slotsRef = useRef<HTMLDivElement>(null);
  /** Where each slotted mascot was before the last change (for the FLIP shuffle). */
  const before = useRef<Map<string, DOMRect>>(new Map());
  /** A mascot that should fly in from its squad chip after the next render. */
  const incoming = useRef<{ id: string; from: DOMRect } | null>(null);

  const slotMascot = (id: string) => slotsRef.current?.querySelector<SVGElement>(`[data-slot="${id}"] .mascot`) ?? null;

  const snapshot = () => {
    before.current = new Map();
    slotsRef.current?.querySelectorAll<HTMLElement>("[data-slot]").forEach((el) => {
      const svg = el.querySelector(".mascot");
      if (svg) before.current.set(el.dataset.slot!, svg.getBoundingClientRect());
    });
  };

  const tumble = (id: string) => {
    const svg = slotMascot(id);
    if (!svg || reducedMotion()) return;
    // Tumble out: a little hop, then fall off the bench and spin away.
    const g = ghostOf(svg, svg.getBoundingClientRect());
    const dir = Math.random() < 0.5 ? -1 : 1;
    g.animate(
      [
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dir * 14}px,-34px) rotate(${dir * -10}deg)`, opacity: 1, offset: 0.28 },
        { transform: `translate(${dir * 60}px,240px) rotate(${dir * 220}deg)`, opacity: 0 },
      ],
      { duration: 760, easing: "cubic-bezier(.3,.1,.6,1)" },
    ).finished.finally(() => g.remove());
  };

  const flyFromChip = (id: string) => {
    const chip = document.querySelector(`[data-chip="${id}"] .mascot`);
    if (chip && !reducedMotion()) incoming.current = { id, from: chip.getBoundingClientRect() };
  };

  const add = (id: string) => {
    flyFromChip(id);
    snapshot();
    const next = [...picks, id];
    setPicks(next);
    if (bench === id) setBench(null);
    setSwapIn(null);
    setSaid(`Added ${playerName(id)}. ${next.length} of ${need} picked.`);
  };

  const remove = (id: string) => {
    tumble(id);
    snapshot();
    const next = picks.filter((x) => x !== id);
    setPicks(next);
    if (captain === id) setCaptain(null);
    if (vice === id) setVice(null);
    setSaid(`Removed ${playerName(id)}. ${next.length} of ${need} picked.${captain === id ? " Choose a new captain." : ""}`);
  };

  /** Atomic swap, so the team is never shown half-changed. */
  const swap = (outId: string, inId: string) => {
    tumble(outId);
    flyFromChip(inId);
    snapshot();
    setPicks(picks.map((x) => (x === outId ? inId : x)));
    if (captain === outId) setCaptain(null);
    if (vice === outId) setVice(null);
    if (bench === inId) setBench(null);
    setSwapIn(null);
    setSaid(`Swapped ${playerName(outId)} for ${playerName(inId)}.`);
  };

  /** Why a player can't be added right now (null = they can). Position-full is handled by the swap sheet. */
  const blockReason = (id: string): string | null => {
    const over = total + (stars[id] ?? 0) - cap;
    return over > 0 ? `Over budget by ${over} ${over === 1 ? "star" : "stars"}` : null;
  };
  const swapBlock = (outId: string, inId: string): string | null => {
    const over = total - (stars[outId] ?? 0) + (stars[inId] ?? 0) - cap;
    return over > 0 ? `Over budget by ${over} ${over === 1 ? "star" : "stars"}` : null;
  };

  const toggle = (id: string) => {
    if (benchMode && !picks.includes(id)) return putOnBench(id);
    if (bench === id) return clearBench();
    if (picks.includes(id)) return remove(id);
    const pos = posOf(id);
    if (!pos) return;
    if (!canAdd(picks, pos)) {
      setSwapIn(swapIn === id ? null : id);
      return;
    }
    if (!blockReason(id)) add(id);
  };

  useLayoutEffect(() => {
    const root = slotsRef.current;
    if (!root || reducedMotion()) {
      incoming.current = null;
      return;
    }
    // Slide the mascots that changed seat (someone left from in front of them).
    root.querySelectorAll<HTMLElement>("[data-slot]").forEach((el) => {
      const id = el.dataset.slot!;
      const svg = el.querySelector<SVGElement>(".mascot");
      const was = before.current.get(id);
      if (!svg || !was || incoming.current?.id === id) return;
      const now = svg.getBoundingClientRect();
      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      svg.animate(
        [
          { transform: `translate(${dx}px,${dy}px)` },
          { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 18}px)`, offset: 0.5 },
          { transform: "translate(0,0)" },
        ],
        { duration: 420, easing: "cubic-bezier(.3,.7,.3,1)" },
      );
    });
    before.current = new Map();

    // Hop in: jump from the squad chip along an arc and land in the slot.
    const job = incoming.current;
    incoming.current = null;
    if (!job) return;
    const target = slotMascot(job.id);
    if (!target) return;
    const to = target.getBoundingClientRect();
    const g = ghostOf(target, to);
    target.style.visibility = "hidden";
    const sx = job.from.width / to.width;
    const dx = job.from.left + job.from.width / 2 - (to.left + to.width / 2);
    const dy = job.from.top + job.from.height / 2 - (to.top + to.height / 2);
    const lift = Math.min(-90, dy * 0.5 - 90);
    g.animate(
      [
        { transform: `translate(${dx}px,${dy}px) scale(${sx})`, offset: 0 },
        { transform: `translate(${dx * 0.45}px,${lift}px) scale(${(1 + sx) / 2}) rotate(-8deg)`, offset: 0.5 },
        { transform: "translate(0,0) scale(1) rotate(0deg)", offset: 1 },
      ],
      { duration: 640, easing: "cubic-bezier(.25,.6,.35,1)" },
    ).finished.finally(() => {
      g.remove();
      target.style.visibility = "";
      target.classList.remove("is-landing");
      void target.getBoundingClientRect();
      target.classList.add("is-landing");
    });
  }, [picks]);

  // Clean up any stray ghosts if the page navigates mid-flight.
  useEffect(() => () => document.querySelectorAll(".mascot-ghost").forEach((g) => g.remove()), []);

  /** What the save button says when the team isn't ready yet. */
  const needed = stillNeeded(picks);
  const missing = picks.length < need ? (needed[0] ?? null) : null;
  const saveLabel = busy
    ? "Saving…"
    : missing
      ? `Pick ${missing.short} more ${missing.short === 1 ? POSITION_LABEL[missing.pos].one : POSITION_LABEL[missing.pos].many}`
      : picks.length < need
        ? `Pick ${need - picks.length} more`
      : !check.valid
        ? check.errors[0]
        : !captain
          ? "Tap C to choose your captain"
          : guest
            ? "Create an account to enter this seven"
            : saved.length
              ? "Save changes"
              : `Lock in my ${need}`;

  // Seats: the picks in position order, then empty seats, first for positions
  // still under their minimum, then open seats for any position.
  const owed = needed.flatMap(({ pos, short }) => Array.from({ length: short }, () => pos));
  const seats: { pos: Position | null; id: string | null; n: number }[] = [
    ...POSITIONS.flatMap((pos) => picksIn(pos).map((id, n) => ({ pos, id, n }))),
    ...Array.from({ length: Math.max(0, need - picks.length) }, (_, n) => ({ pos: owed[n] ?? null, id: null, n })),
  ];
  const pct = Math.min(100, (total / PICK7.starBudget) * 100);

  return (
    <div className="stack">
      <div className="pick7-status" aria-label="Team status">
        <span className={`formation-name${complete && check.valid ? " is-done" : ""}`} title="Defenders-CMs-CAMs-attackers">
          <small>Formation</small> <b className="num">{complete ? formationName(check.counts) : `${formationName(check.counts)}…`}</b>
        </span>
        {POSITIONS.map((pos) => {
          const have = picksIn(pos).length;
          const done = have >= FORMATION_RANGE[pos].min && have <= FORMATION_RANGE[pos].max;
          return (
            <span key={pos} className={`pos-pill${done ? " is-done" : ""}`} title={`${POSITION_LABEL[pos].many}: ${rangeLabel(pos)}`}>
              {pos} <b className="num">{have}</b> <small className="muted num">{rangeLabel(pos)}</small>
              {done && <span aria-hidden="true"> ✓</span>}
            </span>
          );
        })}
        <span className={`budget${total > PICK7.starBudget ? " is-over" : ""}`}>
          <span className="budget-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
          <span className="num budget-n">{total} / {PICK7.starBudget} <Icon name="star" label="stars" /></span>
        </span>
      </div>
      {check.grandfathered && (
        <p className="small muted" style={{ margin: 0 }}>
          Ratings moved and your seven is now over budget. It stays legal; changes can only bring it down until it fits.
        </p>
      )}

      <p className="small cap-hint" style={{ margin: 0 }}>
        <span className="cap-badge" aria-hidden="true">C</span>
        {captain ? (
          <span><b>{playerName(captain)}</b> is your captain: their points count double. Tap another C to change.</span>
        ) : (
          <span className={complete ? "neg" : "muted"}>Tap <b>C</b> on one of your seven to make them captain. Their points count double.</span>
        )}
      </p>
      <p className="small cap-hint" style={{ margin: 0 }}>
        <span className="cap-badge cap-badge-v" aria-hidden="true">V</span>
        {vice ? (
          <span><b>{playerName(vice)}</b> is vice-captain: they take the armband if {captain ? playerName(captain) : "your captain"} doesn&apos;t play.</span>
        ) : (
          <span className="muted">Optional: tap <b>V</b> to pick a vice-captain, who takes the armband if your captain doesn&apos;t play.</span>
        )}
      </p>

      <div className="bench pitch7" ref={slotsRef}>
        {PITCH_ROWS.map((row) => {
          const inRow = seats.filter((s) => (s.id ? posOf(s.id) : s.pos ?? "ANY") === row);
          if (!inRow.length) return null;
          return (
            <div key={row} className={`pitch7-row pitch7-${row.toLowerCase()}`}>
              {inRow.map(({ pos, id, n }) =>
          id ? (
            <div key={id} className={`bench-slot${captain === id ? " is-captain" : ""}`} data-slot={id}>
              <button
                type="button"
                className="bench-cap"
                aria-pressed={captain === id}
                aria-label={captain === id ? `${playerName(id)} is captain (double points)` : `Make ${playerName(id)} captain (double points)`}
                title={captain === id ? "Captain: double points" : "Make captain (double points)"}
                onClick={() => toggleCaptain(id)}
              >
                C
              </button>
              <button
                type="button"
                className="bench-cap bench-vice"
                aria-pressed={vice === id}
                disabled={captain === id}
                aria-label={vice === id ? `${playerName(id)} is vice-captain` : `Make ${playerName(id)} vice-captain (takes the armband if your captain doesn't play)`}
                title={captain === id ? "Already captain" : vice === id ? "Vice-captain" : "Make vice-captain (takes the armband if your captain doesn't play)"}
                onClick={() => toggleVice(id)}
              >
                V
              </button>
              <Mascot id={id} side={sides[id]} size={92} />
              <span className="bench-name">{playerName(id)}</span>
              <span className="bench-pos">{posOf(id)} · <Stars n={stars[id] ?? 0} /></span>
              {outNote(id) && <span className="out-flag" title={outNote(id)!}>{outIcon(id)} {unavailable[id]?.reason === "travel" ? "Away" : "Out"}</span>}
              <button type="button" className="bench-remove" aria-label={`Remove ${playerName(id)}`} onClick={() => remove(id)}>
                <Icon name="close" />
              </button>
            </div>
          ) : (
            <div key={`empty-${pos ?? "any"}-${n}`} className="bench-slot empty">
              <svg className="bench-ghost" viewBox="0 0 200 220" aria-hidden="true">
                <path d="M70 18 Q100 34 130 18 L168 34 Q184 41 190 58 L198 92 L166 104 L160 86 L160 206 Q100 216 40 206 L40 86 L34 104 L2 92 L10 58 Q16 41 32 34 Z" />
              </svg>
              <span className="bench-name muted">{pos ? POSITION_LABEL[pos].one : "Any"}</span>
            </div>
          ),
              )}
            </div>
          );
        })}
      </div>

      <div className="subs" aria-label="Bench">
        <div className="subs-label">
          <b>Bench</b>
          <span className="small muted">
            Any position, not in your seven, and not counted in the star budget. Comes on for one of your seven who doesn&apos;t play.
          </span>
        </div>
        {bench ? (
          <div className="bench-slot is-sub" data-slot={bench}>
            <Mascot id={bench} side={sides[bench]} size={72} />
            <span className="bench-name">{playerName(bench)}</span>
            <span className="bench-pos">SUB · {posOf(bench)}</span>
            {outNote(bench) && <span className="out-flag" title={outNote(bench)!}>{outIcon(bench)} {unavailable[bench]?.reason === "travel" ? "Away" : "Out"}</span>}
            <button type="button" className="bench-remove" aria-label={`Take ${playerName(bench)} off the bench`} onClick={clearBench}>
              <Icon name="close" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={`bench-slot empty sub-empty${benchMode ? " is-armed" : ""}`}
            aria-pressed={benchMode}
            onClick={() => {
              setBenchMode(!benchMode);
              setSwapIn(null);
              setSaid(benchMode ? "" : "Tap any player in the squad below to put them on the bench.");
            }}
          >
            <svg className="bench-ghost" viewBox="0 0 200 220" aria-hidden="true" style={{ height: 66 }}>
              <path d="M70 18 Q100 34 130 18 L168 34 Q184 41 190 58 L198 92 L166 104 L160 86 L160 206 Q100 216 40 206 L40 86 L34 104 L2 92 L10 58 Q16 41 32 34 Z" />
            </svg>
            <span className="bench-name">{benchMode ? "Now tap a player" : "+ Add a sub"}</span>
          </button>
        )}
      </div>
      {benchMode && <p className="small cap-hint" style={{ margin: 0 }}>Tap any player below who isn&apos;t in your seven to put them on the bench.</p>}

      <div className="stack">
        <h3>Choose from the squad</h3>
        <p className="small muted" style={{ margin: 0 }}>
          Any {need}, with {rangeSummary()}, at most {PICK7.starBudget} <Icon name="star" label="stars" /> in total.
          When a player can&apos;t just be added, tap them to choose who they replace.
        </p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{said}</p>
        {POSITIONS.map((pos) => {
          const list = PICKABLE.filter((p) => p.position === pos);
          const have = picksIn(pos);
          const full = !canAdd(picks, pos);
          const atMax = have.length >= FORMATION_RANGE[pos].max;
          const pendingSwap = swapIn && posOf(swapIn) === pos ? swapIn : null;
          return (
            <div key={pos} className="pos-group">
              <div className="pos-head">
                <span>{POSITION_LABEL[pos].many}</span>
                <span className={`num${atMax ? " pos-full" : ""}`}>{have.length} selected · {rangeLabel(pos)}</span>
              </div>
              <div className="chips">
                {list.map((p) => {
                  const on = picks.includes(p.id);
                  const onBench = bench === p.id;
                  const block = on || onBench || benchMode || full ? null : blockReason(p.id);
                  const own = ownership[p.id];
                  const out = outNote(p.id);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      className={`chip chip-face${full && !on && !benchMode ? " chip-swap" : ""}${pendingSwap === p.id ? " is-swapping" : ""}${onBench ? " is-bench" : ""}${out ? " is-out" : ""}`}
                      data-chip={p.id}
                      aria-pressed={on || onBench}
                      disabled={!!block || (benchMode && on)}
                      title={[
                        out,
                        onBench ? "On your bench: tap to take them off" : null,
                        block ?? (full && !on && !onBench && !benchMode ? `${atMax ? `${POSITION_LABEL[pos].many} full` : `Your ${need} is full`}: tap to swap or bench` : null),
                      ]
                        .filter(Boolean)
                        .join(" · ") || undefined}
                      onClick={() => toggle(p.id)}
                    >
                      <Mascot id={p.id} side={sides[p.id]} variant="head" size={26} />
                      {p.name}
                      <span className="chip-stars"><Stars n={stars[p.id] ?? 0} /></span>
                      {own !== undefined && <span className="chip-own num">{Math.round(own * 100)}%</span>}
                      {onBench && <span className="chip-sub">SUB</span>}
                      {out && (
                        <span className="chip-out" aria-label={out}>
                          {outIcon(p.id)}
                        </span>
                      )}
                      {p.kind === "dropin" && (
                        <DropInBadge />
                      )}
                    </button>
                  );
                })}
              </div>
              {pendingSwap && (
                <div className="swap-sheet" role="group" aria-label={`Swap ${playerName(pendingSwap)} in`}>
                  <span className="small">
                    {atMax ? `${POSITION_LABEL[pos].many} full (at most ${FORMATION_RANGE[pos].max}).` : picks.length >= need ? `Your ${need} is full.` : "That would leave no room for a position you still need."}{" "}
                    Swap <b>{playerName(pendingSwap)}</b> in for:
                  </span>
                  {swapOptions(picks, pos).map((outId) => {
                    const why = swapBlock(outId, pendingSwap);
                    return (
                      <button key={outId} type="button" className="btn btn-sm" disabled={!!why} title={why ?? undefined} onClick={() => swap(outId, pendingSwap)}>
                        {playerName(outId)}{posOf(outId) !== pos ? ` (${posOf(outId)})` : ""}{why ? ` (${why})` : ""}
                      </button>
                    );
                  })}
                  <button type="button" className="btn btn-sm" onClick={() => putOnBench(pendingSwap)}>
                    Put on bench{bench && bench !== pendingSwap ? ` (instead of ${playerName(bench)})` : ""}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setSwapIn(null)}>Cancel</button>
                </div>
              )}
            </div>
          );
        })}
        {Object.keys(ownership).length > 0 && <p className="small muted" style={{ margin: 0 }}>% = share of teams that have them this gameweek, right now.</p>}
        {Object.keys(unavailable).length > 0 && (
          <p className="small muted" style={{ margin: 0 }}>
            <span className="chip-out" aria-hidden="true">✈</span> travelling, <span className="chip-out" aria-hidden="true">✚</span> injured,{" "}
            <span className="chip-out" aria-hidden="true">⚑</span> out{nextLabel ? ` for ${nextLabel}` : " this week"}. Hover or long-press for details.
          </p>
        )}
      </div>

      {/* Docks to the bottom of the screen while there are unsaved changes, so Save is never
          two screens away from the squad list on a phone. */}
      <div className={`row save-dock${dirty || (guest && picks.length > 0) ? " is-docked" : ""}`}>
        <button
          className="btn btn-primary"
          disabled={busy || !complete || !check.valid || !captain || (!dirty && !guest)}
          onClick={async () => {
            if (guest) {
              try {
                localStorage.setItem(DRAFT_KEY, JSON.stringify({ picks, captain, vice, bench } satisfies Draft));
              } catch {
                /* storage blocked: they pick again after signing up */
              }
              router.push("/join");
              return;
            }
            setBusy(true);
            setMsg(null);
            emitPick7({ kind: "optimistic", status: "picked" }); // the table shows you on 0 right away
            try {
              await api("/api/me/squad", "PUT", { picks, captain, viceCaptain: vice, bench });
              emitPick7({ kind: "settled", ok: true });
              try { localStorage.removeItem(DRAFT_KEY); } catch { /* fine */ }
              setMsg({ ok: true, text: deadlineLabel ? `Saved. Locked in for ${deadlineLabel} — and every week after until you change it.` : "Saved." });
              router.refresh();
            } catch (e) {
              emitPick7({ kind: "settled", ok: false });
              setMsg({ ok: false, text: (e as Error).message });
            } finally {
              setBusy(false);
            }
          }}
        >
          {saveLabel}
        </button>
        {dirty && saved.length > 0 && (
          <button
            className="btn btn-sm"
            onClick={() => {
              setPicks(initial);
              setCaptain(savedCaptain);
              setVice(savedVice);
              setBench(savedBench);
              setSwapIn(null);
              setBenchMode(false);
            }}
          >
            Undo
          </button>
        )}
        {saved.length > 0 && !dirty && (
          <button
            type="button"
            className={`btn btn-sm${confirmRemove ? " btn-danger" : ""}`}
            disabled={busy}
            onBlur={() => setConfirmRemove(false)}
            onClick={async () => {
              if (!confirmRemove) return setConfirmRemove(true);
              setConfirmRemove(false);
              setBusy(true);
              setMsg(null);
              emitPick7({ kind: "optimistic", status: "no_pick" });
              try {
                await api("/api/me/squad", "DELETE");
                emitPick7({ kind: "settled", ok: true });
                setPicks([]);
                setMsg({ ok: true, text: "Team removed. You won't be entered until you pick again." });
                router.refresh();
              } catch (e) {
                emitPick7({ kind: "settled", ok: false });
                setMsg({ ok: false, text: (e as Error).message });
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmRemove ? "Tap again to remove" : "Remove my team"}
          </button>
        )}
        {msg && <span className={`small ${msg.ok ? "" : "neg"}`} role="status">{msg.text}</span>}
      </div>
    </div>
  );
}

export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useStateTick(setNow);
  const ms = Math.max(0, new Date(to).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return <span className="countdown num" suppressHydrationWarning>{ms === 0 ? "Locked" : `${d ? `${d}d ` : ""}${h}h ${String(m).padStart(2, "0")}m`}</span>;
}

function useStateTick(set: (n: number) => void) {
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [set]);
}
