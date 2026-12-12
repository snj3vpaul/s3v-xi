/**
 * Lets heavy client work (the home page's 3D scenes) wait until the opening
 * loader has finished, so the loader isn't fighting the page it covers for the
 * GPU and main thread. Resolves at once when the loader isn't showing.
 */
export const LOADER_KEY = "rsfc-loader-seen";
/** The intro replays at most this often per device. */
export const LOADER_EVERY_MS = 30 * 86_400_000;

/**
 * Whether the opening loader should play: only when someone lands on the home
 * page, and at most once a month per device. It used to play once per browser
 * session on whichever page was opened, and links opened from the club chat start
 * a fresh session in most in-app browsers, so regulars sat through ~2.6 s of intro
 * on nearly every visit, including deep links to /team on match night.
 * Kept in sync with the inline script in app/layout.tsx (LOADER_GATE_JS).
 */
export function loaderDue(): boolean {
  if (window.location.pathname !== "/") return false;
  // "?noloader" skips the intro (links shared after the fact, screenshots).
  if (new URLSearchParams(window.location.search).has("noloader")) return false;
  try {
    const at = Number(localStorage.getItem(LOADER_KEY));
    return !(at && Date.now() - at < LOADER_EVERY_MS);
  } catch {
    return false;
  }
}

/** Remembers that the loader has played on this device. */
export function markLoaderSeen(): void {
  try { localStorage.setItem(LOADER_KEY, String(Date.now())); } catch {}
}

/** Inline, pre-paint version of loaderDue(): hides the server-rendered loader before first paint when it shouldn't play. */
export const LOADER_GATE_JS = `try{var a=+localStorage.getItem(${JSON.stringify(LOADER_KEY)});if(location.pathname!=="/"||/[?&]noloader/.test(location.search)||(a&&Date.now()-a<${LOADER_EVERY_MS}))document.documentElement.classList.add("no-loader")}catch(e){document.documentElement.classList.add("no-loader")}`;
export const LOADER_DONE_EVENT = "rsfc:loader-done";

type W = Window & { __rsfcLoaderDone?: boolean };

export function markLoaderDone(): void {
  const w = window as W;
  if (w.__rsfcLoaderDone) return;
  w.__rsfcLoaderDone = true;
  window.dispatchEvent(new Event(LOADER_DONE_EVENT));
}

export function loaderShowing(): boolean {
  const w = window as W;
  if (w.__rsfcLoaderDone) return false;
  if (document.documentElement.classList.contains("no-loader")) return false;
  return !!document.querySelector(".club-loader");
}

/**
 * Resolves once the loader is done (or isn't showing). The loader always
 * signals when it finishes; the long safety timeout only covers a loader that
 * crashed, and is checked against the loader still being on the page.
 */
export function afterLoader(maxMs = 30000): Promise<void> {
  if (typeof window === "undefined" || !loaderShowing()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { window.removeEventListener(LOADER_DONE_EVENT, done); clearInterval(t); resolve(); };
    const started = Date.now();
    const t = window.setInterval(() => { if (!document.querySelector(".club-loader") || Date.now() - started > maxMs) done(); }, 1000);
    window.addEventListener(LOADER_DONE_EVENT, done);
  });
}

let webgl2: boolean | null = null;
/** One shared WebGL2 check (each probe canvas is a real GPU context, so only make one and release it). */
export function hasWebGL2(): boolean {
  if (webgl2 !== null) return webgl2;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl2 = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2 = false;
  }
  return webgl2;
}
