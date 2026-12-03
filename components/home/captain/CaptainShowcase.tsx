"use client";

import { useEffect, useRef, useState } from "react";
import { playerName } from "@/config/club";
import { Jersey } from "@/components/Jersey";
import type { Side } from "@/lib/league/types";
import type { Storm } from "./storm";
import { RuneWheel, StrayRunes } from "./RuneWheel";
import { afterLoader } from "@/lib/client/loaderGate";
import { reducedMotion } from "@/lib/client/motion";

/**
 * Home-page stage for the most-captained player: their shirt (White or Red,
 * whichever side they're on this week; White until the team sheet is up) with
 * the club crest and the captain's armband, in front of a slowly turning wheel
 * of club glyphs and a storm sky. When the stage scrolls into view the storm
 * "ignites": snow turns to rising embers, the sky and the glyphs go gold and a
 * fire lights the shirt from behind. Scroll away and it cools back to frost.
 *
 * It used to be a 3D mascot in its own WebGL scene; the flat SVG shirt is far
 * lighter on phones (no second WebGL context, no extra three.js scene code).
 */
export function CaptainShowcase({ playerId, side }: { playerId: string; side: Side | null }) {
  const stage = useRef<HTMLElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const [lit, setLit] = useState(false);
  const stormRef = useRef<Storm | null>(null);
  const litRef = useRef(false);

  // The weather layer and the frost → fire ignition.
  useEffect(() => {
    const el = stage.current;
    const cv = sky.current;
    if (!el || !cv) return;
    const reduce = reducedMotion();
    let disposed = false;
    let timer = 0;

    const setMood = (on: boolean) => {
      litRef.current = on;
      setLit(on);
      stormRef.current?.setMood(on ? 1 : 0);
    };

    void (async () => {
      await afterLoader();
      if (disposed) return;
      const { createStorm } = await import("./storm");
      if (disposed) return;
      stormRef.current = createStorm(cv, reduce);
      stormRef.current.setMood(litRef.current ? 1 : 0);
    })();

    // Ignite a beat after the stage is mostly on screen; cool down when it leaves.
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.intersectionRatio >= 0.45) {
        timer = window.setTimeout(() => { void afterLoader().then(() => { if (!disposed) setMood(true); }); }, reduce ? 0 : 1100);
      } else if (!e.isIntersecting) {
        setMood(false);
      }
    }, { threshold: [0, 0.45] });
    io.observe(el);

    return () => {
      disposed = true;
      clearTimeout(timer);
      io.disconnect();
      stormRef.current?.dispose();
      stormRef.current = null;
    };
  }, []);

  const name = playerName(playerId);
  return (
    <section ref={stage} className={`captain-stage theme-night${lit ? " is-lit" : ""}`} aria-label={`Most captained: ${name}`}>
      <div className="cs-sky cs-sky-frost" aria-hidden="true" />
      <div className="cs-sky cs-sky-ember" aria-hidden="true" />
      <div className="cs-horizon" aria-hidden="true" />
      <StrayRunes />
      <div className="cs-set">
        <RuneWheel />
        <div className="cs-halo" aria-hidden="true" />
        <div className="captain-canvas">
          <div className="captain-shirt">
            <Jersey side={side ?? "A"} size={300} captain title={`${name}'s ${side === "B" ? "Red" : "White"} shirt with the RSFC crest`} />
          </div>
        </div>
      </div>
      <canvas ref={sky} className="cs-weather" aria-hidden="true" />
      <div className="cs-ground" aria-hidden="true" />
      <p className="captain-name">
        <span className="captain-c" aria-hidden="true">C</span>
        {name}
      </p>
      <p className="captain-sub">Most captained this gameweek{side ? ` · playing for ${side === "B" ? "Red" : "White"}` : ""}</p>
    </section>
  );
}
