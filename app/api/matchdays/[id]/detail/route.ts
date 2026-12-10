import { setMatchDetail } from "@/lib/league/ledger";
import type { DetailInput } from "@/lib/matchCentre/detail";
import { body, handle, requireAdmin } from "@/lib/server/http";
import { ctx, mutate } from "@/lib/server/store";

/** Detailed stats for the Match Centre (shots, saves, possession, goal minutes…). No points effect. */
export const PUT = handle<{ id: string }>(async (req, { id }) => {
  await requireAdmin();
  const input = await body<DetailInput>(req);
  await mutate((s) => setMatchDetail(s, id, input && typeof input === "object" ? input : {}, ctx()));
});
