/* Freezes what the Code Lab demo needs: a few real tickets read from their bookies, and every book's football games
   around those kickoffs (each feed turned into events by plan.ts, odds dropped). Read only: GETs, never a booking.
     node scripts/snapshot-codelab.ts GEQ69C:sporty 63CSKZ7:bet9ja ...   (npm run codelab:snapshot)
   Writes codelab/data.json. The demo then runs the real converter (plan.ts + teammatch.ts) in the browser on it. */
import { writeFileSync } from "node:fs";
import { BOOKS, type BookKey, type Leg } from "../src/converter/types.ts";
import { FEED, SITE, UPSTREAM } from "../src/converter/book.ts";
import { events } from "../src/converter/plan.ts";
import { SHARED, type DemoData, type DemoLeg, type DemoTicket } from "../src/codelab/data.ts";

const WINDOW = 3 * 36e5;
const get = async (url: string): Promise<unknown> => (await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30000) })).json();
const ko = (l: Leg) => Number(l.kickoff) || Date.parse(String(l.kickoff || ""));

const tickets: DemoTicket[] = [];
for (const arg of process.argv.slice(2)) {
  const [code, book] = arg.split(":") as [string, BookKey];
  if (!BOOKS.includes(book)) throw new Error("unknown book " + book);
  const j = (await get(UPSTREAM + "/api/slip?book=" + book + "&code=" + encodeURIComponent(code))) as { success?: boolean; legs?: Array<Record<string, unknown>> };
  if (!j || !j.success || !Array.isArray(j.legs)) { console.log("skip", code, "does not read"); continue; }
  const legs: DemoLeg[] = j.legs.map((l) => ({ home: l.home as string, away: l.away as string, kickoff: l.kickoff as number, prediction: (l.prediction as string) ?? null,
    league: l.league as string, eventId: l.eventId as string, ...(l.srId ? { srId: l.srId as string } : {}), ...(Number(l.odds) > 1 ? { odds: Number(l.odds) } : {}) }));
  tickets.push({ book, code, legs });
  console.log(code, book, legs.length, "games");
}
const kicks = tickets.flatMap((t) => t.legs.map(ko)).filter(isFinite);
const feeds: DemoData["feeds"] = {};
for (const b of BOOKS) {
  if (SHARED[b]) continue;
  const evs = events((await get(SITE + FEED[b]).catch(() => null)) as Parameters<typeof events>[0]);
  const kept = evs.filter((e) => kicks.some((k) => Math.abs(e.ko - k) <= WINDOW)).map(({ odds: _odds, ...e }) => e);
  feeds[b] = kept;
  console.log(b, evs.length, "games on the feed,", kept.length, "kept");
}
writeFileSync(new URL("../codelab/data.json", import.meta.url), JSON.stringify({ at: Date.now(), tickets, feeds } satisfies DemoData));
