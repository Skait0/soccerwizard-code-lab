/* THE CONVERTER'S CORE, TYPED. A port of the pure half of Skypredict lib/convert.js (the half with no network):
   turn a feed into events, pair a leg with the target book's game, move whole lines a book does not sell, and plan
   what crosses, what is stuck and what changed. test/parity.test.ts runs both versions on the same cases. */
import { base, LABELS, TAKES, WHOLE_LINES } from "./books.ts";
import * as TM from "./teammatch.ts";
import { youthComp } from "./youth.ts";
import type { AnyBook, BookEvent, Changed, Leg, MarketCode, MergePlan, Pick, Plan, Read, Sport, Stuck } from "./types.ts";

const DAY = 864e5;
const NEAREST_LINE: Readonly<Record<string, MarketCode>> = { "OVER_2": "OVER_1.5", "OVER_3": "OVER_2.5", "UNDER_2": "UNDER_2.5", "UNDER_3": "UNDER_3.5" };

/** A whole Asian line moves half a goal in the punter's favour: home -1 becomes -0.5, away +1 becomes +0.5. */
export function ahReline(code: MarketCode | null | undefined): MarketCode | null {
  const m = /^(AH_[12])_(-?\d+)$/.exec(code || "");
  return m ? m[1] + "_" + (Number(m[2]) + (m[1] === "AH_1" ? 0.5 : -0.5)) : null;
}

/** Sportradar's match id: an explicit srId, or SportyBet's "sr:match:" prefix. Never a bare number. */
export function srOf(x: { srId?: string | number; eventId?: string | number } | null | undefined): string | null {
  if (!x) return null;
  if (x.srId) return String(x.srId);
  const m = /^sr:match:(\d+)$/.exec(String(x.eventId || ""));
  return m ? m[1] : null;
}

/** What a feed row may carry. Each book names things its own way. */
export interface FeedRow {
  eventId?: string | number; srId?: string | number;
  homeTeam?: string; awayTeam?: string; home?: string; away?: string; teams?: string;
  startTime?: number; kickoff?: number | string; startdate?: string;
  odds?: Record<string, unknown>;
}

/** One shape for every feed. Rows without an id, both teams or a kickoff are dropped. */
export function events(body: { matches?: FeedRow[] | Record<string, FeedRow> } | null | undefined): BookEvent[] {
  const m = body && body.matches;
  const rows: FeedRow[] = Array.isArray(m) ? m : Object.values(m || {});
  const out: BookEvent[] = [];
  for (const x of rows) {
    let home = x.homeTeam || x.home, away = x.awayTeam || x.away;
    if (!home && typeof x.teams === "string") {
      const i = x.teams.indexOf(" - ");
      if (i > 0) { home = x.teams.slice(0, i); away = x.teams.slice(i + 3); }
    }
    const ko = typeof x.startTime === "number" ? x.startTime : typeof x.kickoff === "number" ? x.kickoff : Date.parse(x.kickoff || x.startdate || "");
    if (x.eventId == null || !home || !away || !isFinite(ko)) continue;
    const e: BookEvent = { id: x.eventId, home, away, ko, odds: x.odds || {} };
    const sr = srOf(x);
    if (sr) e.sr = sr;
    out.push(e);
  }
  return out;
}

const kickoffMs = (l: Leg): number => Number(l.kickoff) || Date.parse(String(l.kickoff || ""));

/** The target book's game for a leg: same Sportradar id, else identical names, else the best fuzzy pair in the same
    kickoff slot (each side 0.6+, together 1.2+). Null rather than a guess. */
export function pair(evs: readonly BookEvent[], leg: Leg): BookEvent | null {
  const ko = kickoffMs(leg);
  if (!isFinite(ko) || !leg.home || !leg.away) return null;
  const f = { home: leg.home, away: leg.away, kickoff: new Date(ko).toISOString() };
  const fh = TM.normTeam(f.home), fa = TM.normTeam(f.away);
  const near = evs.filter((e) => Math.abs(e.ko - ko) < 2 * DAY);
  const sr = srOf(leg);
  const byId = sr ? near.find((e) => e.sr === sr) : undefined;
  if (byId) return byId;
  const exact = near.find((e) => TM.normTeam(e.home) === fh && TM.normTeam(e.away) === fa);
  if (exact) return exact;
  let best: BookEvent | null = null, score = 0;
  for (const e of near) {
    if (!TM.sameSlot(f, { startTime: e.ko })) continue;
    const sh = TM.simTeams(f.home, e.home), sa = TM.simTeams(f.away, e.away);
    if (sh >= 0.6 && sa >= 0.6 && sh + sa > score) { score = sh + sa; best = e; }
  }
  return best && score >= 1.2 ? best : null;
}

/** Started or over: a kickoff already gone, or a book status other than "Not Start". */
export function started(l: Leg, now: number): boolean {
  const ko = kickoffMs(l);
  if (isFinite(ko) && ko <= now) return true;
  return !!l.status && !/^not ?start/i.test(String(l.status));
}

/** Other sports pair only against that sport's own list on the target book. [prefix, sport, word, "game"/"match"] */
const SPORT: ReadonlyArray<readonly [RegExp, Sport, string, string]> = [
  [/^BB_/, "basketball", "basketball", "game"],
  [/^HK_/, "hockey", "ice hockey", "game"],
  [/^TN_/, "tennis", "tennis", "match"],
];

export type OtherSportEvents = Partial<Record<Sport, readonly BookEvent[]>>;

/** What can cross to book `to`, what cannot and why, and what changed on the way. Pure. */
export function plan(legs: readonly Leg[] | null | undefined, to: AnyBook, evs: readonly BookEvent[], now: number, other: OtherSportEvents = {}): Plan {
  const picks: Pick[] = [], stuck: Stuck[] = [], changed: Changed[] = [];
  const name = LABELS[to];
  for (const l of legs || []) {
    if (started(l, now)) { stuck.push({ leg: l, why: "already started" }); continue; }
    if (!l.prediction) { stuck.push({ leg: l, why: "a market we don't carry" }); continue; }
    const pred = l.prediction;
    const sport = SPORT.find(([re]) => re.test(pred));
    if (sport) {
      const [, key, word, thing] = sport;
      if (!TAKES[key].has(base(to))) { stuck.push({ leg: l, why: name + " doesn't take " + word }); continue; }
      const e = pair(other[key] || [], l);
      if (!e) stuck.push({ leg: l, why: name + " doesn't list this " + thing });
      else picks.push({ leg: l, eventId: e.id, code: pred });
      continue;
    }
    if (youthComp(l.league)) { stuck.push({ leg: l, why: "a youth or women's game we don't carry" }); continue; }
    let code = pred;
    if (/^MIX_[12X]_(OV|UN)_(1\.5|3\.5)$/.test(code) && to === "sporty") { stuck.push({ leg: l, why: "SportyBet only sells this at 2.5" }); continue; }
    const e = pair(evs, l);
    if (!e) { stuck.push({ leg: l, why: name + " doesn't list this game" }); continue; }
    const near = NEAREST_LINE[code] || ahReline(code);
    if (near && !WHOLE_LINES[to]) { changed.push({ leg: l, from: code, to: near }); code = near; }
    picks.push({ leg: l, eventId: e.id, code });
  }
  return { picks, stuck, changed };
}

/** Several codes into one on book `to`. Legs already on `to` keep their own ids; a game and market on two codes is
    kept once. Pure. */
export function merge(reads: readonly Read[] | null | undefined, to: AnyBook, evs: readonly BookEvent[], now: number): MergePlan {
  const target = base(to);
  const own: Leg[] = [], foreign: Leg[] = [];
  for (const r of reads || []) for (const l of r.legs || []) (base(r.book) === target ? own : foreign).push(l);
  const p = plan(foreign, target, evs, now);
  const live: Leg[] = [];
  for (const l of own) {
    if (started(l, now)) p.stuck.push({ leg: l, why: "already started" });
    else if (!l.prediction) p.stuck.push({ leg: l, why: "a market we don't carry" });
    else live.push(l);
  }
  const all: Pick[] = live.map((l): Pick => ({ leg: l, eventId: l.eventId, code: l.prediction as MarketCode })).concat(p.picks);
  const seen = new Set<string>(), picks: Pick[] = [];
  for (const x of all) { const k = x.eventId + "|" + x.code; if (!seen.has(k)) { seen.add(k); picks.push(x); } }
  return { picks, stuck: p.stuck, changed: p.changed, dupes: all.length - picks.length };
}
