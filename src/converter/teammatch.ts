/* THE TEAM-NAME MATCHER, TYPED. A port of Skypredict lib/teammatch.js (generated from the site's own matcher), the
   rule that decides two feeds mean the same club. Every rule's reason is written beside it in that file; here the
   code is kept line for line so test/teammatch.test.ts can hold the two to the same answers on real names. */
import { TEAM_ALIASES } from "./aliases.ts";

const MATCH_WINDOW_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 20000;

/** A cache that stops growing at CACHE_MAX entries (club names, but a runaway feed should not grow it forever). */
function capped<V>(): { get(k: string): V | undefined; set(k: string, v: V): void } {
  const m = new Map<string, V>();
  return { get: (k) => m.get(k), set: (k, v) => { if (m.size < CACHE_MAX) m.set(k, v); } };
}

const NT = capped<string>();
/** A club name cleaned to the form both feeds converge on: no accents, punctuation, club suffixes or region tags,
    common abbreviations expanded, then aliased. */
export function normTeam(s: string | null | undefined): string {
  const k = s || "";
  const hit = NT.get(k);
  if (hit !== undefined) return hit;
  const v = normTeamRaw(k);
  NT.set(k, v);
  return v;
}

function normTeamRaw(input: string): string {
  let s = (input || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/ø/g, "o").replace(/æ/g, "ae").replace(/å/g, "a").replace(/ß/g, "ss")
    .replace(/đ/g, "d").replace(/ð/g, "d").replace(/ł/g, "l").replace(/ı/g, "i").replace(/þ/g, "th");
  s = s.replace(/[^a-z0-9 ]/g, " ");
  s = s.replace(/oe/g, "o").replace(/aa/g, "a");
  s = s.replace(/\butd\b/g, "united");
  s = s.replace(/\bdep\b/g, "deportivo").replace(/\batl\b/g, "atletico").replace(/\bind\b/g, "independiente");
  s = s.replace(/\bvienna\b/g, "wien");
  s = s.replace(/\bdynamo\b/g, "dinamo").replace(/\btogliatti\b/g, "tolyatti").replace(/\bjrs\b/g, "juniors").replace(/\bjr\b/g, "juniors");
  s = s.replace(/\bman united\b/g, "manchester united").replace(/\bman city\b/g, "manchester city")
    .replace(/\bpsg\b/g, "paris").replace(/\bparis sg\b/g, "paris").replace(/\bparis saint germain\b/g, "paris")
    .replace(/\bspurs\b/g, "tottenham").replace(/\bwolves\b/g, "wolverhampton")
    .replace(/\bnott m forest\b/g, "nottingham forest").replace(/\bnottm forest\b/g, "nottingham forest")
    .replace(/\bwest brom\b/g, "west bromwich").replace(/\bespanyol\b/g, "espanol")
    .replace(/\bolympiacos\b/g, "olympiakos").replace(/\baustria lustenau\b/g, "lustenau")
    .replace(/\bkrylya\b/g, "krylia").replace(/\brvs\b/g, "rovers")
    .replace(/\ba lustenau\b/g, "lustenau").replace(/\batromitos athinon\b/g, "atromitos");
  s = s.replace(/^\s*sporting\s*$/, "sp lisbon");
  s = s.replace(/\b(pa|sp|rj|mg|rs|sc|pr|ce|ba|go|pe|df|am|mt|ms|es|pb|rn|al|pi|ma|to|ap|ac|ro|rr|se)\b/g, " ");
  s = s.replace(/\b(fc|fk|cf|afc|ac|as|sv|us|ss|ssc|cd|ca|sk|if|bk|clube|club|do|da|de|dos|das|the|ec|se|ad|aa|cr|futebol)\b/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  if (Object.hasOwn(TEAM_ALIASES, s)) s = TEAM_ALIASES[s];
  return s.replace(/oe/g, "o").replace(/aa/g, "a").replace(/\s+/g, " ").trim();
}

const TOK = capped<string[]>();
/** The words of a cleaned name that carry meaning (three letters or more). */
function tokset(s: string): string[] {
  const k = s || "";
  const hit = TOK.get(k);
  if (hit !== undefined) return hit;
  const v = normTeam(k).split(" ").filter((w) => w.length >= 3);
  TOK.set(k, v);
  return v;
}

type Marker = "reserves" | "third" | "youth" | "women";
const MARK = capped<ReadonlySet<Marker>>();
/** What kind of side a name is: reserves, third team, youth or women's. A first team carries none. */
function teamMarkers(s: string | null | undefined): ReadonlySet<Marker> {
  const ck = s || "";
  const hit = MARK.get(ck);
  if (hit !== undefined) return hit;
  const out = new Set<Marker>();
  const orig = String(s == null ? "" : s);
  const raw = " " + orig.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ") + " ";
  if (/ (ii|2|b) $/.test(raw)) out.add("reserves");
  if (/-\s?(2|3|ii|iii)\b/i.test(orig)) out.add("reserves");
  if (/ iii $/.test(raw)) out.add("third");
  if (/ (u ?1[5-9]|u ?2[0-3]) /.test(raw)) out.add("youth");
  if (/ (women|feminin|femenino|femenina|frauen|ladies|zhfk|zhfc|wfc) /.test(raw)) out.add("women");
  if (/ (reserves?|academy|youth|jugend|primavera|junioren) /.test(raw)) out.add("youth");
  if (/ jong /.test(raw)) out.add("reserves");
  if (/ (futures|nxt) $/.test(raw)) out.add("reserves");
  MARK.set(ck, out);
  return out;
}

/** Same kind of side (first team v first team, reserves v reserves). "Willem II" against "Willem II Tilburg" is the
    same club: the marked name is a word-prefix of the unmarked one. */
export function sameVariant(a: string, b: string): boolean {
  const A = teamMarkers(a), B = teamMarkers(b);
  if (A.size === B.size) {
    for (const k of A) if (!B.has(k)) return false;
    return true;
  }
  const marked = A.size > B.size ? a : b;
  const unmarked = A.size > B.size ? b : a;
  const nm = normTeam(marked), nu = normTeam(unmarked);
  if (!nm || !nu) return false;
  return nm.length < nu.length && containsWords(nu, nm) && nu.indexOf(nm) === 0;
}

/** `inner` sits in `outer` on word boundaries (a trailing s or a still ends the word). */
function containsWords(outer: string, inner: string): boolean {
  if (!inner || inner.length > outer.length) return false;
  let i = outer.indexOf(inner);
  while (i >= 0) {
    const beforeOk = i === 0 || outer.charAt(i - 1) === " ";
    let end = i + inner.length;
    if (end < outer.length && (outer.charAt(end) === "s" || outer.charAt(end) === "a")) end++;
    const afterOk = end === outer.length || outer.charAt(end) === " ";
    if (beforeOk && afterOk) return true;
    i = outer.indexOf(inner, i + 1);
  }
  return false;
}

/** How alike two club names are: 2 identical, 1.8 one contains the other, else the share of shared words (0 to 1).
    0 when they are different kinds of side. */
export function simTeams(a: string, b: string): number {
  const na = normTeam(a), nb = normTeam(b);
  if (!na || !nb) return 0;
  if (!sameVariant(a, b)) return 0;
  if (na === nb) return 2.0;
  if (containsWords(na, nb) || containsWords(nb, na)) return 1.8;
  const ta = tokset(a), tb = tokset(b);
  const same = (x: string, y: string): boolean => {
    if (x === y) return true;
    if (x.length >= 4 && y.length >= 4 && (x.indexOf(y) === 0 || y.indexOf(x) === 0)) return true;
    const sx = x.replace(/s$/, ""), sy = y.replace(/s$/, "");
    return sx.length >= 3 && sx === sy;
  };
  let sh = 0;
  for (const x of ta) if (tb.some((y) => same(x, y))) sh++;
  return sh / Math.max(1, Math.min(ta.length, tb.length));
}

/** A feed event's start in ms: a number, a numeric string of ms, or a date string. NaN when absent. */
export function evStart(m: { startTime?: number | string | null } | null | undefined): number {
  const t = m && m.startTime;
  if (t == null) return NaN;
  if (typeof t === "number") return t;
  const n = Number(t);
  if (isFinite(n) && n > 1e11) return n;
  return Date.parse(t);
}

let slotKey: string | undefined, slotMs = NaN;
/** Within a day of each other. Missing or unreadable times never block a match. */
export function sameSlot(f: { kickoff?: string | null } | null | undefined, m: { startTime?: number | string | null } | null | undefined): boolean {
  if (!f || !f.kickoff) return true;
  const t = evStart(m);
  if (!isFinite(t)) return true;
  if (f.kickoff !== slotKey) { slotKey = f.kickoff; slotMs = Date.parse(f.kickoff); }
  if (!isFinite(slotMs)) return true;
  return Math.abs(t - slotMs) <= MATCH_WINDOW_MS;
}
