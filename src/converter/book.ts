/* THE CONVERTER'S NETWORK HALF, TYPED. A port of Skypredict lib/convert.js convert / bookPicks / post: read the target
   book's games, plan the legs (plan.ts), book them on the booking API, and when the book refuses named legs drop
   exactly those and try again, at most ROUNDS more times. Every network call goes through `deps.fetch`, so tests
   answer it themselves and nothing here can book a real code by accident. Never throws. */
import { base, LABELS } from "./books.ts";
import { events, plan, started } from "./plan.ts";
import type { AnyBook, BookEvent, BookKey, Changed, Leg, MarketCode, Pick, Sport, Stuck } from "./types.ts";

/** The booking API. Private: set SW_UPSTREAM to use it; the default goes nowhere. */
export const UPSTREAM = process.env.SW_UPSTREAM || "https://booking-api.invalid";
export const SITE = "https://www.soccerwizard.live";
const ROUNDS = 2;

/** Where each book's games are read (through the site's cached proxies). 22Bet and Paripesa list 1xBet's games. */
export const FEED: Record<BookKey, string> = { sporty: "/api/fixtures", bet9ja: "/api/bet9ja", betking: "/api/betking", betpawa: "/api/betpawa",
  onexbet: "/api/onexbet", bet22: "/api/onexbet", paripesa: "/api/onexbet", betway: "/api/betway", msport: "/api/msport", betika: "/api/betika",
  sportpesa: "/api/sportpesa" };
/** Where each book's codes are booked, on the booking API. */
export const BOOK_PATH: Record<BookKey, string> = { sporty: "/api/generate-booking-code", bet9ja: "/api/bet9ja/booking-code",
  betking: "/api/betking/booking-code", betpawa: "/api/betpawa/booking-code", onexbet: "/api/onexbet/booking-code", bet22: "/api/bet22/booking-code",
  paripesa: "/api/paripesa/booking-code", betway: "/api/betway/booking-code", msport: "/api/msport/booking-code", betika: "/api/betika/booking-code",
  sportpesa: "/api/sportpesa/booking-code" };
/** Other sports' lists, read straight from the booking API. A book missing from a sport does not take it. */
export const SPORT_FEED: Record<Sport, Partial<Record<BookKey, string>>> = {
  basketball: { sporty: "/api/basketball/fixtures", bet9ja: "/api/bet9ja/basketball", betking: "/api/betking/basketball", onexbet: "/api/onexbet/basketball",
    bet22: "/api/onexbet/basketball", paripesa: "/api/onexbet/basketball", betika: "/api/betika/basketball", sportpesa: "/api/sportpesa/basketball" },
  tennis: { sporty: "/api/tennis/fixtures", bet9ja: "/api/bet9ja/tennis", betking: "/api/betking/tennis", onexbet: "/api/onexbet/tennis",
    bet22: "/api/onexbet/tennis", paripesa: "/api/onexbet/tennis", betika: "/api/betika/tennis", sportpesa: "/api/sportpesa/tennis" },
  hockey: { sporty: "/api/hockey/fixtures", onexbet: "/api/onexbet/hockey", bet22: "/api/onexbet/hockey", paripesa: "/api/onexbet/hockey",
    betika: "/api/betika/hockey", sportpesa: "/api/sportpesa/hockey" },
};
const SPORT_PREFIX: Record<Sport, RegExp> = { basketball: /^BB_/, tennis: /^TN_/, hockey: /^HK_/ };

export interface BookedEvent { book: BookKey; code: string; legs: number; odds: number | null; picks: Pick[] }
export interface Deps {
  fetch: typeof fetch;
  /** The booking API's key (x-sw-key). Unset: no header, as the live server does. */
  apiKey?: string;
  /** Told about every code booked, and waited on (the bot logs it to History). Its failure never undoes the code. */
  onBooked?: (b: BookedEvent) => unknown;
  now?: () => number;
}

/** What the booking API answers. SportyBet names the code booking_code, every other book code. */
interface BookReply {
  success?: boolean; code?: string; booking_code?: string; odds?: number | string; detail?: string;
  unbookable?: Array<{ eventId: string | number; prediction?: string; code?: string; reason?: string }>;
  relined?: Array<{ eventId: string | number; from: MarketCode; to: MarketCode }>;
}
export interface Booked { code: string; booked: Pick[]; stuck: Stuck[]; odds: number | null; relined: NonNullable<BookReply["relined"]> }
export interface Refused { error: string; stuck?: Stuck[] }
export type Converted = (Booked & { changed: Changed[] }) | Refused;

const selOf = (to: BookKey, p: Pick) => (to === "sporty" ? { eventId: p.eventId, prediction: p.code } : { eventId: p.eventId, code: p.code });
const codeOf = (to: BookKey, d: BookReply | null) => (to === "sporty" ? d && d.booking_code : d && d.code);
const oddsOf = (d: BookReply | null): number | null => (d && +(d.odds ?? NaN) > 1 ? +(d.odds as number | string) : null);

/** One booking call. Null on a timeout, a network failure or a reply that is not JSON. */
async function post(to: BookKey, picks: Pick[], deps: Deps): Promise<BookReply | null> {
  const ctrl = new AbortController();
  /* SportPesa reads each game's markets before it books: up to 50 games fits in 22 s. */
  const t = setTimeout(() => ctrl.abort(), to === "sportpesa" ? 22000 : 8000);
  try {
    const r = await deps.fetch(UPSTREAM + BOOK_PATH[to], { method: "POST", signal: ctrl.signal,
      headers: { "content-type": "application/json", accept: "application/json", ...(deps.apiKey ? { "x-sw-key": deps.apiKey } : {}) },
      body: JSON.stringify({ selections: picks.map((p) => selOf(to, p)) }) });
    return (await r.json().catch(() => null)) as BookReply | null;
  } catch { return null; } finally { clearTimeout(t); }
}

/** Picks to a code on `to`, dropping only the legs the book names as refused. A started game never goes in. */
export async function bookPicks(toIn: AnyBook, picksIn: readonly Pick[] | null | undefined, stuck0: readonly Stuck[] | null | undefined, deps: Deps): Promise<Booked | Refused> {
  const to = base(toIn), name = LABELS[to];
  const stuck: Stuck[] = (stuck0 || []).slice();
  const now = (deps.now || Date.now)();
  for (const x of picksIn || []) if (x.leg && started(x.leg, now)) stuck.push({ leg: x.leg, why: "already started" });
  let picks = (picksIn || []).filter((x) => !(x.leg && started(x.leg, now)));
  for (let round = 0; round <= ROUNDS && picks.length; round++) {
    const d = await post(to, picks, deps);
    const code = d && d.success !== false && codeOf(to, d);
    if (code) {
      if (deps.onBooked) { try { await deps.onBooked({ book: to, code, legs: picks.length, odds: oddsOf(d), picks }); } catch { /* the code has shipped */ } }
      return { code, booked: picks, stuck, odds: oddsOf(d), relined: (d && d.relined) || [] };
    }
    const bad = d && Array.isArray(d.unbookable) ? d.unbookable : [];
    const key = (b: { eventId: string | number | undefined; prediction?: string; code?: string }) => b.eventId + "|" + (b.prediction || b.code);
    const kill = new Set(bad.map(key));
    const keep = picks.filter((x) => !kill.has(x.eventId + "|" + x.code));
    if (!bad.length || keep.length === picks.length) {
      return { error: name + " wouldn't take this slip" + (d && d.detail ? " (" + d.detail + ")" : ""), stuck };
    }
    const reason = new Map(bad.map((b) => [key(b), b.reason]));
    for (const x of picks) if (!keep.includes(x)) stuck.push({ leg: x.leg, why: /^BB_(H|OV)_/.test(x.code) && reason.get(x.eventId + "|" + x.code) === "not_priced"
      ? name + " has no line as safe as this one" : name + " refused it" });
    picks = keep;
  }
  return { error: "nothing left that " + name + " will take", stuck };
}

async function readJson(deps: Deps, url: string, ms: number): Promise<unknown> {
  try { return await (await deps.fetch(url, { signal: AbortSignal.timeout(ms) })).json(); } catch { return null; }
}

/** Legs read off any code, to a code on `to`, with what was stuck and what changed. Never throws. */
export async function convert(legs: readonly Leg[] | null | undefined, toIn: AnyBook, deps: Deps, now?: number): Promise<Converted> {
  const to = base(toIn);
  if (!BOOK_PATH[to] || !FEED[to]) return { error: "unknown book" };
  const evs = events((await readJson(deps, SITE + FEED[to], 8000)) as Parameters<typeof events>[0]);
  if (!evs.length) return { error: LABELS[to] + "'s games are not loading right now" };
  const other: Partial<Record<Sport, BookEvent[]>> = {};
  for (const sport of ["basketball", "tennis", "hockey"] as const) {
    const path = SPORT_FEED[sport][to];
    if (path && (legs || []).some((l) => SPORT_PREFIX[sport].test(l.prediction || ""))) {
      other[sport] = events((await readJson(deps, UPSTREAM + path, 25000)) as Parameters<typeof events>[0]);
    }
  }
  const p = plan(legs, to, evs, now || (deps.now || Date.now)(), other);
  const r = await bookPicks(to, p.picks, p.stuck, deps);
  if (!("code" in r)) return r;
  /* A basketball line the book does not sell was moved by the booking, in the punter's favour. */
  const legOf = (id: string | number) => (p.picks.find((x) => String(x.eventId) === String(id)) || ({} as Partial<Pick>)).leg as Leg;
  const relined: Changed[] = r.relined.map((x) => ({ leg: legOf(x.eventId), from: x.from, to: x.to }));
  return { ...r, changed: p.changed.concat(relined) };
}
