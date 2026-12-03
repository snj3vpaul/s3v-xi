import { addShot, removeShot } from "@/lib/league/ledger";
import type { ShotOutcome, Side } from "@/lib/league/types";
import { HttpError, body, handle, requireAdmin } from "@/lib/server/http";
import { ctx, mutate } from "@/lib/server/store";

type P = { id: string };

/** Admin: log a shot, attempt on goal or save. Returns the match's shots so the tally stays in step. */
export const POST = handle<P>(async (req, { id }) => {
  await requireAdmin();
  const b = await body<{ side?: Side; outcome?: ShotOutcome; shooterId?: string | null; keeperId?: string | null; assistId?: string | null }>(req);
  if (!b.side || !b.outcome) throw new HttpError(400, "Choose a side and what happened.");
  const s = await mutate((st) => addShot(st, { matchId: id, side: b.side!, outcome: b.outcome!, shooterId: b.shooterId, keeperId: b.keeperId, assistId: b.assistId }, ctx()));
  return { shots: s.matchDays.find((m) => m.id === id)?.shots ?? [] };
});

/** Admin: remove one shot (undo). */
export const DELETE = handle<P>(async (req, { id }) => {
  await requireAdmin();
  const shotId = req.nextUrl.searchParams.get("shot");
  if (!shotId) throw new HttpError(400, "Which shot?");
  const s = await mutate((st) => removeShot(st, id, shotId, ctx()));
  return { shots: s.matchDays.find((m) => m.id === id)?.shots ?? [] };
});
