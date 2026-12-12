import { Jersey } from "@/components/Jersey";
import type { Side } from "@/lib/league/types";

/**
 * A player, FPL-style: their shirt. White or Red is the bib they wear (pass `side`
 * when the page knows it, e.g. from `currentSides`); without it, the White home shirt.
 *
 * Kept under the old name so every place that drew a cartoon footballer now draws a
 * shirt. `size` is the height, as before; the "head" variant is a small square-ish shirt
 * for lists and chips.
 */
export function Mascot({
  side,
  size = 96,
  variant = "full",
  className = "",
  label,
}: {
  id?: string;
  side?: Side | null;
  size?: number;
  variant?: "full" | "head";
  className?: string;
  label?: string;
}) {
  const width = variant === "head" ? Math.round(size * 0.95) : Math.round(size / 1.1);
  return <Jersey side={side ?? "A"} size={width} className={`mascot mascot-${variant} ${className}`} title={label} />;
}
