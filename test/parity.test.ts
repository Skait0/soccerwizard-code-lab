/* PARITY: the typed converter and the live one (Skypredict lib/convert.js) give the same plan for the same legs.
   Skipped when the Skypredict folder is not beside this one (a fresh clone of this repo alone). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { ahReline, events, merge, pair, plan, started } from "../src/converter/plan.ts";
import type { AnyBook, BookEvent, Leg } from "../src/converter/types.ts";

const LIVE = fileURLToPath(new URL("../../Skypredict/lib/convert.js", import.meta.url));
const there = existsSync(LIVE);
const js = there ? createRequire(import.meta.url)(LIVE) : null;

const NOW = Date.parse("2026-12-01T12:00:00Z");
const at = (h: number) => NOW + h * 36e5;

const feed = events({ matches: [
  { eventId: "sr:match:111", homeTeam: "Arsenal", awayTeam: "Chelsea", startTime: at(6) },
  { eventId: 222, home: "Manchester United", away: "Newcastle United", kickoff: new Date(at(8)).toISOString() },
  { eventId: 333, teams: "Inter - Genoa", startTime: at(9) },
  { eventId: 444, srId: 999, homeTeam: "Bayern Munich", awayTeam: "Hertha BSC", startTime: at(7) },
  { eventId: 555, homeTeam: "No kickoff FC", awayTeam: "Nowhere" },
] });
const bb: BookEvent[] = events({ matches: [{ eventId: "bb1", homeTeam: "Lakers", awayTeam: "Celtics", startTime: at(10) }] });

const legs: Leg[] = [
  { home: "Arsenal", away: "Chelsea", kickoff: at(6), prediction: "OVER_2" },                  // whole line moved on most books
  { home: "Man United", away: "Newcastle", kickoff: at(8), prediction: "AH_1_-1" },            // fuzzy names, Asian line moved
  { home: "Inter Milan", away: "Genoa", kickoff: at(9), prediction: "MIX_1_OV_1.5" },          // SportyBet sells it at 2.5 only
  { home: "FC Bayern", away: "Hertha", kickoff: at(7), srId: 999, prediction: "1X" },          // paired by Sportradar id
  { home: "Arsenal", away: "Chelsea", kickoff: at(-1), prediction: "GG" },                     // already started
  { home: "Arsenal", away: "Chelsea", kickoff: at(6), prediction: null },                      // a market we don't carry
  { home: "Arsenal U21", away: "Chelsea U21", kickoff: at(6), prediction: "GG", league: "Premier League 2 U21" },
  { home: "Lakers", away: "Celtics", kickoff: at(10), prediction: "BB_W_1" },                  // basketball list only
  { home: "Some", away: "Game", kickoff: at(5), prediction: "1" },                             // not on the book
  { home: "Arsenal", away: "Chelsea", kickoff: at(6), prediction: "GG", status: "H2" },        // book says it is on
];

const BOOKS: AnyBook[] = ["sporty", "bet9ja", "betking", "betpawa", "onexbet", "bet22", "paripesa", "betway", "msport", "betika", "sportpesa"];

test("plan: same picks, stuck legs and line changes as the live converter, on every book", { skip: !there }, () => {
  for (const to of BOOKS) {
    const live = js.plan(legs, to, feed, NOW, bb, [], []);
    const typed = plan(legs, to, feed, NOW, { basketball: bb });
    assert.deepEqual(typed, live, "book " + to);
  }
});

test("merge: same result as the live converter, duplicates counted once", { skip: !there }, () => {
  const reads = [
    { book: "sporty" as const, legs: [{ eventId: "sr:match:111", prediction: "GG", kickoff: at(6), home: "Arsenal", away: "Chelsea" }] },
    { book: "bet9ja" as const, legs: legs.slice(0, 4) },
    { book: "betking" as const, legs: [legs[0]] },
  ];
  for (const to of ["sporty", "bet9ja", "fbcom"] as const) assert.deepEqual(merge(reads, to, feed, NOW), js.merge(reads, to, feed, NOW), to);
});

test("events and pair agree with the live converter", { skip: !there }, () => {
  assert.deepEqual(feed, js.events("sporty", { matches: [
    { eventId: "sr:match:111", homeTeam: "Arsenal", awayTeam: "Chelsea", startTime: at(6) },
    { eventId: 222, home: "Manchester United", away: "Newcastle United", kickoff: new Date(at(8)).toISOString() },
    { eventId: 333, teams: "Inter - Genoa", startTime: at(9) },
    { eventId: 444, srId: 999, homeTeam: "Bayern Munich", awayTeam: "Hertha BSC", startTime: at(7) },
    { eventId: 555, homeTeam: "No kickoff FC", awayTeam: "Nowhere" },
  ] }));
  for (const l of legs) assert.deepEqual(pair(feed, l), js.pair(feed, l));
});

/* These hold on their own, with or without the live copy beside. */
test("whole lines move half a goal in the punter's favour", () => {
  assert.equal(ahReline("AH_1_-1"), "AH_1_-0.5");
  assert.equal(ahReline("AH_2_1"), "AH_2_0.5");
  assert.equal(ahReline("AH_1_1.5"), null);
});

test("a game kicked off, or one the book says is on, never crosses", () => {
  assert.equal(started({ kickoff: at(-1) }, NOW), true);
  assert.equal(started({ kickoff: at(1), status: "Not Start" }, NOW), false);
  assert.equal(started({ status: "Ended" }, NOW), true);
});

test("a leg pairs by Sportradar id, by name, or not at all", () => {
  assert.equal(pair(feed, legs[3])?.id, 444);
  assert.equal(pair(feed, legs[0])?.id, "sr:match:111");
  assert.equal(pair(feed, legs[8]), null);
});
