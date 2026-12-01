/* THE NETWORK HALF, WITH THE NETWORK ANSWERED HERE. Every call goes to a scripted stub, so no real code is ever
   booked. Each story runs through the typed converter and the live one (Skypredict lib/convert.js, global fetch
   stubbed the same way): same result, same calls, same request bodies. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { bookPicks, convert, type Deps } from "../src/converter/book.ts";
import type { AnyBook, Leg } from "../src/converter/types.ts";

const LIVE = fileURLToPath(new URL("../../Skypredict/lib/convert.js", import.meta.url));
const there = existsSync(LIVE);
const js = there ? createRequire(import.meta.url)(LIVE) : null;

const H = 36e5, T0 = Date.now();
const feedBody = { matches: [
  { eventId: "sr:match:111", homeTeam: "Arsenal", awayTeam: "Chelsea", startTime: T0 + 6 * H },
  { eventId: "sr:match:222", homeTeam: "Manchester United", awayTeam: "Newcastle United", startTime: T0 + 8 * H },
  { eventId: "sr:match:333", homeTeam: "Inter", awayTeam: "Genoa", startTime: T0 + 9 * H },
] };
const bbBody = { matches: [{ eventId: "bb9", homeTeam: "Lakers", awayTeam: "Celtics", startTime: T0 + 10 * H }] };
const legs: Leg[] = [
  { home: "Arsenal", away: "Chelsea", kickoff: T0 + 6 * H, prediction: "OVER_2" },
  { home: "Man United", away: "Newcastle", kickoff: T0 + 8 * H, prediction: "GG" },
  { home: "Inter Milan", away: "Genoa", kickoff: T0 + 9 * H, prediction: "1X" },
  { home: "Lakers", away: "Celtics", kickoff: T0 + 10 * H, prediction: "BB_OV_220" },
  { home: "Some", away: "Game", kickoff: T0 + 5 * H, prediction: "1" },
];

type Reply = (body: { selections: Array<Record<string, unknown>> }) => unknown;
/** A fetch that answers feeds with `feeds` and each booking call with the next of `bookings`. Anything else throws. */
function stub(bookings: Reply[], feeds: Record<string, unknown> = { "/api/fixtures": feedBody, "/api/bet9ja": feedBody, "/api/betway": feedBody, "/api/basketball/fixtures": bbBody, "/api/bet9ja/basketball": bbBody }) {
  const calls: string[] = [];
  let n = 0;
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    const body = init && init.body ? JSON.parse(String(init.body)) : null;
    calls.push((init?.method || "GET") + " " + u.pathname + (body ? " " + JSON.stringify(body) : ""));
    if (init?.method === "POST") {
      const r = bookings[n++];
      if (!r) throw new Error("unexpected booking call");
      return new Response(JSON.stringify(r(body)));
    }
    if (u.pathname in feeds) return new Response(JSON.stringify(feeds[u.pathname]));
    throw new Error("unexpected call " + u.pathname);
  }) as typeof fetch;
  return { f, calls };
}

async function both(to: AnyBook, bookings: Reply[], feeds?: Record<string, unknown>) {
  const a = stub(bookings, feeds), b = stub(bookings, feeds);
  const typed = await convert(legs, to, { fetch: a.f } satisfies Deps);
  const real = globalThis.fetch;
  globalThis.fetch = b.f;
  try { return { typed, live: await js.convert(legs, to), tc: a.calls, lc: b.calls }; } finally { globalThis.fetch = real; }
}

const ok = (code: string, extra = {}) => (body: { selections: unknown[] }) => ({ code, booking_code: code, odds: 1 + body.selections.length, ...extra });

test("booked first time: same code, picks, stuck legs, line changes and calls", { skip: !there }, async () => {
  for (const to of ["sporty", "bet9ja", "betway"] as const) {
    const r = await both(to, [ok("ABC123")]);
    assert.deepEqual(r.typed, r.live, to);
    assert.deepEqual(r.tc, r.lc, to + " calls");
    assert.ok("code" in r.typed && r.typed.code === "ABC123", to);
  }
});

test("a refused leg is dropped and the rest re-booked; a basketball line moved by the book is reported", { skip: !there }, async () => {
  const refuse = (b: { selections: Array<Record<string, unknown>> }) => ({ success: false, unbookable: [{ eventId: b.selections[0].eventId, code: b.selections[0].code, prediction: b.selections[0].prediction }] });
  const r = await both("bet9ja", [refuse, ok("B9J777", { relined: [{ eventId: "bb9", from: "BB_OV_220", to: "BB_OV_218.5" }] })]);
  assert.deepEqual(r.typed, r.live);
  assert.deepEqual(r.tc, r.lc);
  assert.ok("changed" in r.typed && r.typed.changed.some((c) => c.to === "BB_OV_218.5"));
});

test("refusals without names, a book that refuses every round, and feeds that will not load", { skip: !there }, async () => {
  for (const story of [
    { to: "sporty" as const, bookings: [() => ({ success: false, detail: "closed" })] },
    { to: "sporty" as const, bookings: [0, 1, 2].map(() => (b: { selections: Array<Record<string, unknown>> }) => ({ success: false, unbookable: [{ eventId: b.selections[0].eventId, prediction: b.selections[0].prediction }] })) },
    { to: "betway" as const, bookings: [], feeds: { "/api/betway": { matches: [] } } },
  ]) {
    const r = await both(story.to, story.bookings, story.feeds);
    assert.deepEqual(r.typed, r.live, JSON.stringify(story.to));
    assert.deepEqual(r.tc, r.lc);
    assert.ok("error" in r.typed);
  }
});

/* These hold on their own. */
test("a started game never reaches the book, and onBooked hears about every code", async () => {
  const s = stub([ok("ZZZ999")]);
  const heard: string[] = [];
  const picks = [{ leg: { kickoff: T0 - H }, eventId: 1, code: "1" }, { leg: { kickoff: T0 + H }, eventId: 2, code: "2" }];
  const r = await bookPicks("betking", picks, [], { fetch: s.f, onBooked: (b) => { heard.push(b.code + " " + b.legs); } });
  assert.ok("code" in r && r.booked.length === 1 && r.stuck[0].why === "already started");
  assert.deepEqual(heard, ["ZZZ999 1"]);
  assert.match(s.calls[0], /"eventId":2,"code":"2"/);
});

test("the API key goes in the header only when set", async () => {
  let seen: Headers | null = null;
  const f = (async (_u: string | URL | Request, init?: RequestInit) => { seen = new Headers(init?.headers); return new Response("{}"); }) as typeof fetch;
  await bookPicks("msport", [{ leg: {}, eventId: 1, code: "1" }], [], { fetch: f, apiKey: "k1" });
  assert.equal(seen!.get("x-sw-key"), "k1");
  await bookPicks("msport", [{ leg: {}, eventId: 1, code: "1" }], [], { fetch: f });
  assert.equal(seen!.get("x-sw-key"), null);
});
