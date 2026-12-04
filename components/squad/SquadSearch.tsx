"use client";

import { useEffect, useId, useState } from "react";

/**
 * Name search for the squad grid. The cards are server-rendered; this only
 * hides the ones that don't match (and any position group left empty), so
 * the page works without JavaScript and the filter is instant.
 */
export function SquadSearch() {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState<number | null>(null);
  const id = useId();

  useEffect(() => {
    const needle = q.trim().toLowerCase();
    let count = 0;
    document.querySelectorAll<HTMLElement>("[data-squad-group]").forEach((group) => {
      let any = false;
      group.querySelectorAll<HTMLElement>("[data-squad-name]").forEach((cell) => {
        const hit = !needle || (cell.dataset.squadName ?? "").includes(needle);
        cell.hidden = !hit;
        if (hit) {
          any = true;
          count++;
        }
      });
      group.hidden = !any;
    });
    setShown(needle ? count : null);
  }, [q]);

  return (
    <div className="squad-search">
      <label htmlFor={id} className="sr-only">
        Find a player
      </label>
      <input
        id={id}
        type="search"
        placeholder="Find a player"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setQ("")}
      />
      <span className="squad-search-count" aria-live="polite">
        {shown === 0 ? `Nobody called “${q.trim()}”` : shown !== null ? `${shown} ${shown === 1 ? "player" : "players"}` : ""}
      </span>
    </div>
  );
}
