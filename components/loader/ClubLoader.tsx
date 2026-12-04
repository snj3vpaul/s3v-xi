"use client";

import { useEffect, useRef, useState } from "react";
import { LOADER_KEY, markLoaderDone } from "@/lib/client/loaderGate";
import { reducedMotion } from "@/lib/client/motion";
import { ClubCrest } from "./ClubCrest";

/** Each lights up as the count passes it. */
const PRINCIPLES = [
  { at: 25, name: "Respect" },
  { at: 55, name: "No hard fouls" },
  { at: 85, name: "A fun 60 minutes" },
] as const;

const BEAT = 1.25; // seconds per heartbeat (48 bpm, calm): one pulse and one light sweep each
const DURATION = 700; // ms from 1 to 100: kept short, it should never stand between someone and the page
const HOLD = 150; // at 100, a beat before the site opens
const REDUCED = 400;
const MAX_STEP = 34; // a stalled frame advances the count by at most ~2 frames' worth

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/**
 * Opening loader: the club crest with a heartbeat. On every beat the crest
 * pulses (lub-dub), a band of light sweeps left to right across its lines, and
 * the trace below lights up in step. The count runs 1 → 100 and the three
 * principles light up on the way.
 *
 * No WebGL: the crest is SVG and the motion is CSS plus one SVG
 * animateTransform, so it starts on the first frame. Plays once
 * per browser, and only when someone lands on the home page: a deep link
 * (say, /squad from the group chat) opens straight onto that page. Skip to
 * jump in. Rendered on the server so there's no flash of the page underneath;
 * an inline script in the layout hides it before first paint otherwise.
 */
export function ClubLoader() {
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const countEl = useRef<HTMLSpanElement>(null);
  const skip = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let seen = false;
    try {
      seen = localStorage.getItem(LOADER_KEY) === "1" || window.location.pathname !== "/";
    } catch {}
    if (seen) {
      markLoaderDone();
      setGone(true);
      return;
    }
    const html = document.documentElement;
    html.classList.add("loader-on");
    const reduce = reducedMotion();
    let raf = 0;
    let leaving = false;
    let timers: number[] = [];
    let lastCount = 0;

    const finish = () => {
      if (leaving) return;
      leaving = true;
      try {
        localStorage.setItem(LOADER_KEY, "1");
      } catch {}
      el.classList.add("is-leaving");
      html.classList.remove("loader-on");
      timers.push(
        window.setTimeout(() => {
          setGone(true);
          // Only now may the home page start its own 3D.
          markLoaderDone();
        }, reduce ? 200 : 350),
      );
    };
    const paint = (count: number) => {
      if (count === lastCount) return;
      lastCount = count;
      if (countEl.current) countEl.current.textContent = String(count);
      el.setAttribute("aria-valuenow", String(count));
      el.dataset.stage = String(PRINCIPLES.filter((p) => count >= p.at).length);
    };
    skip.current = () => {
      paint(100);
      finish();
    };

    // Count by rendered frames, so a stall pauses the count instead of letting it jump.
    const total = reduce ? REDUCED : DURATION;
    let prev = 0;
    let elapsed = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const step = prev ? Math.min(MAX_STEP, now - prev) : 0;
      prev = now;
      elapsed += step;
      const p = ease(Math.min(1, elapsed / total));
      paint(Math.max(1, Math.ceil(p * 100)));
      if (p >= 1) {
        cancelAnimationFrame(raf);
        el.classList.add("is-full");
        timers.push(window.setTimeout(finish, reduce ? 150 : HOLD));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      timers = [];
      html.classList.remove("loader-on");
    };
  }, []);

  if (gone) return null;
  return (
    <div
      ref={root}
      className="club-loader theme-night"
      role="progressbar"
      aria-label="Loading RSFC League"
      aria-valuemin={1}
      aria-valuemax={100}
      aria-valuenow={1}
      data-stage="0"
      style={{ ["--beat" as string]: `${BEAT}s` }}
    >
      <div className="club-loader-glow" aria-hidden="true" />
      <div className="club-loader-center">
        <div className="club-loader-crest">
          <ClubCrest sweep beat={BEAT} className="club-loader-mark" title="RSFC" />
        </div>

        {/* Heart trace: a dim line, with a light that runs along it left to right on every beat. */}
        <svg className="club-loader-ecg" viewBox="0 0 300 60" aria-hidden="true" preserveAspectRatio="none">
          <path className="ecg-base" d={ECG} pathLength={100} />
          <path className="ecg-light" d={ECG} pathLength={100} />
        </svg>

        <div className="club-loader-meter">
          <span ref={countEl} className="club-loader-count">
            1
          </span>
          <ol className="club-loader-principles" aria-label="How we play">
            {PRINCIPLES.map((p, i) => (
              <li key={p.name} data-at={i + 1}>
                {p.name}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <button type="button" className="club-loader-skip" onClick={() => skip.current()}>
        Skip <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

/** Flat, a small P wave, the QRS spike, a T wave, flat. */
const ECG = "M0 32 H96 Q103 24 110 32 H124 L130 36 L138 6 L147 56 L153 32 H168 Q180 20 192 32 H300";
