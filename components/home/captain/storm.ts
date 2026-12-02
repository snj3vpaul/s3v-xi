/**
 * The weather over the captain stage, on one 2D canvas: wind-blown snow in the
 * frost mood, rising embers once the stage ignites. `setMood(0..1)` eases
 * between the two, so flakes slow, warm and turn into sparks rather than
 * swapping. Pauses off-screen; with reduced motion it draws one still frame.
 */
export interface Storm {
  setMood(target: number): void;
  dispose(): void;
}

interface P { x: number; y: number; z: number; ph: number; }

const FROST: [number, number, number] = [228, 238, 248];
const EMBER: [number, number, number] = [255, 190, 92];

export function createStorm(canvas: HTMLCanvasElement, reduce: boolean): Storm {
  const g = canvas.getContext("2d");
  if (!g) return { setMood() {}, dispose() {} };
  let w = 0, h = 0, dpr = 1;
  let ps: P[] = [];
  let mood = 0, target = 0;

  const seed = () => {
    const n = Math.round(Math.min(190, (w * h) / 6500));
    ps = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: 0.25 + Math.random() * 0.75, ph: Math.random() * Math.PI * 2 }));
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (!raf) draw(0, performance.now() / 1000);
  };

  const draw = (dt: number, t: number) => {
    mood += (target - mood) * Math.min(1, dt * 1.3);
    const m = mood;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    const c = FROST.map((f, i) => Math.round(f + (EMBER[i] - f) * m));
    for (const p of ps) {
      // Frost: driven down and to the left by the wind. Ember: a lazy wavering rise.
      const sway = Math.sin(t * 1.3 + p.ph) * 22;
      const vx = (-70 * p.z) * (1 - m) + sway * m;
      const vy = (150 * p.z + 20) * (1 - m) + (-38 * p.z - 16) * m;
      p.x += vx * dt;
      p.y += vy * dt;
      if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
      if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;

      const flicker = 0.65 + 0.35 * Math.sin(t * 6 + p.ph * 3);
      const a = (0.18 + p.z * 0.55) * (1 - m * (1 - flicker));
      const size = (0.6 + p.z * 1.5) * (1 - m * 0.35);
      // Snow streaks along its fall; embers are points with a soft halo.
      const len = (1 - m) * p.z * 9;
      if (len > 0.6) {
        const k = len / Math.hypot(vx, vy || 1);
        g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`;
        g.lineWidth = size;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - vx * k, p.y - vy * k);
        g.stroke();
      } else {
        g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`;
        g.beginPath();
        g.arc(p.x, p.y, size, 0, Math.PI * 2);
        g.fill();
      }
      if (m > 0.05 && p.z > 0.6) {
        g.fillStyle = `rgba(${c[0]},${Math.round(c[1] * 0.75)},${Math.round(c[2] * 0.5)},${0.09 * m * flicker})`;
        g.beginPath();
        g.arc(p.x, p.y, size * 5, 0, Math.PI * 2);
        g.fill();
      }
    }
  };

  let raf = 0;
  let last = 0;
  let visible = true;
  const loop = (now: number) => {
    raf = 0;
    const t = now / 1000;
    const dt = last ? Math.min(0.05, t - last) : 0;
    last = t;
    draw(dt, t);
    if (visible && !reduce) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && !reduce) { last = 0; raf = requestAnimationFrame(loop); } };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
  io.observe(canvas);
  resize();
  kick();

  return {
    setMood(v) {
      target = v;
      if (reduce) { mood = v; draw(0, 0); }
    },
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
    },
  };
}
