import { setAbsence } from "@/lib/league/ledger";
import type { AbsenceReason } from "@/lib/league/types";
import { HttpError, body, handle, requireAdmin } from "@/lib/server/http";
import { ctx, mutate } from "@/lib/server/store";

/** Admin: mark a player away over a date range (travelling, injured…). */
export const POST = handle(async (req) => {
  await requireAdmin();
  const b = await body<{ playerId?: string; reason?: AbsenceReason; from?: string; until?: string | null; note?: string }>(req);
  if (!b.playerId || !b.reason || !b.from) throw new HttpError(400, "Choose a player, a reason and the first day away.");
  await mutate((s) => setAbsence(s, { playerId: b.playerId!, reason: b.reason!, from: b.from!, until: b.until ?? null, note: b.note }, ctx()));
});
