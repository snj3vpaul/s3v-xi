import { setClockStart } from "@/lib/league/ledger";
import { body, handle, requireAdmin } from "@/lib/server/http";
import { ctx, mutate } from "@/lib/server/store";

type P = { id: string };

/** Admin: restart the match clock now ({ now: true }) or put it back on the fixture's kick-off ({ now: false }). */
export const PUT = handle<P>(async (req, { id }) => {
  await requireAdmin();
  const { now } = await body<{ now?: boolean }>(req);
  const c = ctx();
  const s = await mutate((st) => setClockStart(st, id, now ? c.now.toISOString() : null, c));
  return { clockStartedAt: s.matchDays.find((m) => m.id === id)?.clockStartedAt ?? null };
});
