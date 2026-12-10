/** The Match Centre for a played match: five chapters plus season cards. Server component. */
import { playerName } from "@/config/club";
import type { Side } from "@/lib/league/types";
import type { FantasyLens as Lens, FormResult, HeadToHead, SeasonCards } from "@/lib/matchCentre/league";
import type { MatchCentreData } from "@/lib/matchCentre/types";
import { FantasyLens } from "./Fantasy";
import { FunCards } from "./FunCards";
import { AllTime, Butterfly } from "./HeadToHead";
import { Chapter, SIDE_NAME, SIM_TIP } from "./parts";
import { Players } from "./Players";
import { ShotMap } from "./ShotMap";
import { MomentumGraph, ScoreHeader } from "./Story";
import { XgRace } from "./XgRace";

export function MatchCentre({
  data,
  motm,
  h2h,
  lens,
  cards,
  form,
  date,
}: {
  data: MatchCentreData;
  motm: Partial<Record<Side, string | null>>;
  h2h: HeadToHead;
  lens: Lens;
  cards: SeasonCards;
  form: { playerId: string; side: Side; form: { result: FormResult; date: string }[] }[];
  date: string;
}) {
  const top = (s: Side) => [...data.players].filter((p) => p.side === s).sort((a, b) => b.rating - a.rating)[0];
  const best = [top("A"), top("B")].filter(Boolean).sort((a, b) => b.rating - a.rating)[0];
  const margin = Math.abs(data.score.A - data.score.B);
  return (
    <div className="match-centre stack-lg" aria-label="Match Centre">
      <aside className="mc-intro small" aria-label="About these numbers">
        <p className="label" style={{ margin: 0 }}>Match Centre</p>
        <p style={{ margin: "0.3rem 0 0" }}>
          Score, scorers, assists, minutes, MOTM, team sheets and conduct are real, from the scorecard. Shots, xG, possession, ratings and
          positions aren&apos;t tracked at RSFC, so they&apos;re simulated to fit the real result. They&apos;re marked{" "}
          <span className="sim-badge sim-badge-static" title={SIM_TIP}>Simulated</span>. The same match always shows the same numbers.
        </p>
      </aside>

      <Chapter
        no="01"
        id="mc-story"
        title={data.winner ? <>{SIDE_NAME[data.winner]} by {margin}. <em>{margin >= 4 ? "Not close." : margin >= 2 ? "Comfortable." : "Just."}</em></> : <>Level. <em>Nobody blinked.</em></>}
        lede="Who scored, when, and how the night swung."
      >
        <ScoreHeader data={data} motm={motm} />
        <MomentumGraph data={data} />
      </Chapter>

      <Chapter no="02" id="mc-pitch" title={<>The <em>pitch.</em></>} lede="Where the chances came from, and who made the better ones.">
        <div className="mc-pitch-grid">
          <ShotMap shots={data.shots} xg={{ A: data.sides.A.xg, B: data.sides.B.xg }} />
          <XgRace data={data} />
        </div>
      </Chapter>

      <Chapter
        no="03"
        id="mc-players"
        title={<>The <em>players.</em></>}
        lede={best ? `${playerName(best.playerId)} rated ${best.rating.toFixed(1)}, best on the night. Tap anyone for their radar and heat map.` : undefined}
      >
        <Players data={data} />
      </Chapter>

      <Chapter no="04" id="mc-h2h" title={<>Head <em>to head.</em></>} lede="This match in numbers, and the rivalry so far.">
        <div className="mc-h2h-grid">
          <Butterfly data={data} />
          <AllTime h2h={h2h} />
        </div>
      </Chapter>

      <Chapter no="05" id="mc-fantasy" title={<>Fantasy <em>lens.</em></>} lede="The real points, rule by rule, and how Pick 7 managers played it.">
        <FantasyLens lens={lens} />
      </Chapter>

      <section className="mc-chapter" aria-labelledby="mc-season-title">
        <header className="mc-chapter-head">
          <p className="kicker"><b>Season so far</b></p>
          <h2 id="mc-season-title">The <em>race.</em></h2>
        </header>
        <FunCards cards={cards} form={form} asOf={date} />
      </section>
    </div>
  );
}
