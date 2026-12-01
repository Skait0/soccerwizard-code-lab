/* CODE LAB DEMO. The site's converter, typed (src/converter), running in the browser on real tickets and every
   bookie's real games frozen on one afternoon (codelab/data.json, scripts/snapshot-codelab.ts). Pick a code, pick a
   bookie: each game is paired by the same team-name matcher the site uses, lines that bookie does not sell move half
   a goal in the punter's favour, and anything that cannot cross says why. Nothing is booked here. */
import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { plan } from "../src/converter/plan.ts";
import { BOOKS, type BookEvent, type BookKey, type Leg } from "../src/converter/types.ts";
import { feedOf, type DemoData } from "../src/codelab/data.ts";
import { marketText } from "../src/codelab/market.ts";
import raw from "./data.json" with { type: "json" };
import { Mark } from "./Mark.tsx";
import "./codelab.css";

const DATA = raw as unknown as DemoData;
const day = new Date(DATA.at + 36e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/* Kickoff in Lagos time. Books send it as ms or as an ISO date. */
const hhmm = (l: Leg) => { const t = Number(l.kickoff) || Date.parse(String(l.kickoff || "")); return isFinite(t) ? new Date(t + 36e5).toISOString().slice(11, 16) : ""; };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Row = { leg: Leg; kind: "ok" | "moved" | "stuck"; to?: BookEvent; from?: string; next?: string; why?: string };

function App() {
  const [ti, setTi] = useState(0);
  const ticket = DATA.tickets[ti];
  const targets = BOOKS.filter((b) => b !== ticket.book);
  const [pick, setPick] = useState<BookKey>(targets[0]);
  const to = pick === ticket.book ? targets[0] : pick;

  const rows = useMemo<Row[]>(() => {
    const feed = feedOf(DATA, to);
    const p = plan(ticket.legs, to, feed, DATA.at);
    const byId = new Map(feed.map((e) => [String(e.id), e]));
    return ticket.legs.map((leg): Row => {
      const s = p.stuck.find((x) => x.leg === leg);
      if (s) return { leg, kind: "stuck", why: s.why };
      const k = p.picks.find((x) => x.leg === leg)!;
      const c = p.changed.find((x) => x.leg === leg);
      return { leg, kind: c ? "moved" : "ok", to: byId.get(String(k.eventId)), from: c?.from, next: c?.to };
    });
  }, [ticket, to]);
  const found = rows.filter((r) => r.kind !== "stuck").length, moved = rows.filter((r) => r.kind === "moved").length;

  return (
    <main>
      <header>
        <h1>Code Lab</h1>
        <p className="lede">Move a booking code to another bookie. Every game is found on the new bookie, and a line it does not sell moves half a goal your way.</p>
        <p className="demo">Demo on real codes and games from {day}. Nothing is booked here.</p>
      </header>

      <h2 className="step"><span>1</span> Pick a code</h2>
      <div className="tickets" role="radiogroup" aria-label="Code">
        {DATA.tickets.map((t, i) => (
          <button key={t.code} type="button" role="radio" aria-checked={i === ti} className="tk" onClick={() => setTi(i)}>
            <Mark book={t.book} /><b>{t.code}</b><small>{t.legs.length} games</small>
          </button>
        ))}
      </div>

      <h2 className="step"><span>2</span> Move it to</h2>
      <div className="chips" role="radiogroup" aria-label="Bookie">
        {targets.map((b) => (
          <button key={b} type="button" role="radio" aria-checked={b === to} className="chip" onClick={() => setPick(b)}><Mark book={b} /></button>
        ))}
      </div>

      <section className="card" aria-live="polite">
        <div className="sum">
          <b>{found} of {ticket.legs.length}</b>
          <span>games found on <Mark book={to} />{moved ? <em>{moved} {moved === 1 ? "line" : "lines"} moved</em> : null}</span>
        </div>
        <ol className="legs">
          {rows.map((r, i) => (
            <li key={i} className={r.kind}>
              <span className="ko">{hhmm(r.leg)}</span>
              <div>
                <b>{r.leg.home} v {r.leg.away}</b>
                {r.kind === "moved"
                  ? <small className="mv">{marketText(r.from, r.leg.home, r.leg.away)} <i>to</i> {marketText(r.next, r.leg.home, r.leg.away)}</small>
                  : <small>{marketText(r.leg.prediction, r.leg.home, r.leg.away)}</small>}
                {r.to && !(same(r.to.home, r.leg.home || "") && same(r.to.away, r.leg.away || ""))
                  ? <small className="as">Listed as {r.to.home} v {r.to.away}</small> : null}
                {r.kind === "stuck" ? <small className="why">{r.why ? r.why[0].toUpperCase() + r.why.slice(1) : ""}</small> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
      <p className="foot">On soccerwizard.live, Code Lab then books the code. A bookie can still turn down a market it does not sell. 18+ Play responsibly.</p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
