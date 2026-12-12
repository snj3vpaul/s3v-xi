/**
 * The site's icons: drawn on a 16-unit grid, 1.75 stroke, square caps, in currentColor.
 * One weight everywhere, so arrows, carets and stars read as one set. Decorative unless
 * `label` is given.
 */
const PATHS: Record<IconName, React.ReactNode> = {
  "arrow-right": <path d="M2.5 8h10M8.5 4l4 4-4 4" />,
  "arrow-left": <path d="M13.5 8h-10M7.5 4l-4 4 4 4" />,
  "arrow-up-right": <path d="M4.5 11.5l7-7M5.5 4.5h6v6" />,
  "arrow-down": <path d="M8 2.5v10M4 8.5l4 4 4-4" />,
  up: <path d="M8 3.5l5 8H3z" fill="currentColor" stroke="none" />,
  down: <path d="M8 12.5l5-8H3z" fill="currentColor" stroke="none" />,
  star: <path d="M8 1.8l1.9 4 4.3.5-3.2 2.9.9 4.3L8 11.3l-3.9 2.2.9-4.3-3.2-2.9 4.3-.5z" fill="currentColor" stroke="none" />,
  menu: <path d="M2.5 5h11M2.5 11h11" />,
  close: <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />,
};

export type IconName = "arrow-right" | "arrow-left" | "arrow-up-right" | "arrow-down" | "up" | "down" | "star" | "menu" | "close";

export function Icon({ name, label, className = "" }: { name: IconName; label?: string; className?: string }) {
  return (
    <svg
      className={`icon icon-${name} ${className}`}
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
      strokeLinejoin="miter"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[name]}
    </svg>
  );
}

/** A change marker: a filled caret and the size of the move ("▲2" / "▼1"). */
export function Delta({ v, className = "" }: { v: number; className?: string }) {
  return (
    <>
      <Icon name={v > 0 ? "up" : "down"} className={className} />
      {Math.abs(v)}
    </>
  );
}

/** A star rating, drawn (1–3 for Pick 7). */
export function Stars({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`${n} ${n === 1 ? "star" : "stars"}`}>
      {Array.from({ length: n }, (_, i) => (
        <Icon key={i} name="star" />
      ))}
    </span>
  );
}
