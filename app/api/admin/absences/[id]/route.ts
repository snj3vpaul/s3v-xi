import { deleteAbsence, setAbsence } from "@/lib/league/ledger";
import type { AbsenceReason } from "@/lib/league/types";
import { HttpError, body, handle, requireAdmin } from "@/lib/server/http";
import { ctx, mutate } from "@/lib/server/store";

type P = { id: string };

/** Admin: change an absence (e.g. "back now" sets the return date). */
export const PUT = handle<P>(async (req, { id }) => {
  await requireAdmin();
  const b = await body<{ playerId?: string; reason?: AbsenceReason; from?: string; until?: string | null; note?: string }>(req);
  if (!b.playerId || !b.reason || !b.from) throw new HttpError(400, "Choose a player, a reason and the first day away.");
  await mutate((s) => setAbsence(s, { id, playerId: b.playerId!, reason: b.reason!, from: b.from!, until: b.until ?? null, note: b.note }, ctx()));
});

/** Admin: remove an absence entirely. */
export const DELETE = handle<P>(async (_req, { id }) => {
  await requireAdmin();
  await mutate((s) => deleteAbsence(s, id, ctx()));
});
