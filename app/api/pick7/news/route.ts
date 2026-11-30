import { NextResponse } from "next/server";
import { captaincyNews } from "@/lib/league/captaincy";
import { handle } from "@/lib/server/http";
import { getState } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** Live "selected by" news for the open gameweek (counts only, never anyone's seven). */
export const GET = handle(async () => {
  const news = captaincyNews(await getState());
  return NextResponse.json({ news, at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
});
