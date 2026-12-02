"use client";

import { useEffect, useRef, useState } from "react";
import { getPlayer, playerName } from "@/config/club";
import { mascotLook } from "@/lib/league/mascot";
import { Mascot } from "@/components/Mascot";
import type { CaptainScene } from "./scene";
import type { Storm } from "./storm";
import { RuneWheel, StrayRunes } from "./RuneWheel";
import { afterLoader, hasWebGL2 } from "@/lib/client/loaderGate";
import { reducedMotion } from "@/lib/client/motion";

/**
 * Home-page stage for the most-captained player, staged like the sword in the
 * stone: their squad mascot in 3D on a snow-dusted rock, a slowly turning
 * wheel of club glyphs behind them, and a storm sky. When the stage scrolls
 * into view the storm "ignites": snow turns to rising embers, the sky and the
 * glyphs go gold and a fire lights the figure from behind. Scroll away and it
 * cools back to frost. Without WebGL it shows the 2D mascot in the same set.
 */
export function CaptainShowcase({ playerId }: { playerId: string }) {
  const stage = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [lit, setLit] = useState(false);
  const sceneRef = useRef<CaptainScene | null>(null);
  const stormRef = useRef<Storm | null>(null);
  const litRef = useRef(false);

  // The 3D figure, built only when it's about to be seen.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!hasWebGL2()) return;
    const reduce = reducedMotion();
    let disposed = false;

    const start = async () => {
      // Don't compete with the opening loader for the GPU.
      await afterLoader();
      if (disposed) return;
      const [T, { createCaptainScene }] = await Promise.all([import("three"), import("./scene")]);
      if (disposed) return;
      const initial = (getPlayer(playerId)?.name ?? playerId).charAt(0).toUpperCase();
      const scene = createCaptainScene(T, el, mascotLook(playerId), initial, reduce);
      scene.setMood(litRef.current ? 1 : 0);
      sceneRef.current = scene;
      setLive(true);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); void start(); }
    }, { rootMargin: "300px" });
    io.observe(el);

    return () => {
      disposed = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setLive(false);
    };
  }, [playerId]);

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
      sceneRef.current?.setMood(on ? 1 : 0);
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
        <div ref={host} className={`captain-canvas${live ? " is-live" : ""}`}>
          {!live && (
            <div className="captain-fallback" aria-hidden="true">
              <Mascot id={playerId} size={260} />
            </div>
          )}
        </div>
      </div>
      <canvas ref={sky} className="cs-weather" aria-hidden="true" />
      <div className="cs-ground" aria-hidden="true" />
      <p className="captain-name">
        <span className="captain-c" aria-hidden="true">C</span>
        {name}
      </p>
      <p className="captain-sub">Most captained this gameweek</p>
    </section>
  );
}
