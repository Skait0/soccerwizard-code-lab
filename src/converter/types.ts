/** The books that mint codes, in the order the site lists them. */
export const BOOKS = ["sporty", "bet9ja", "betking", "betpawa", "onexbet", "bet22", "paripesa", "betway", "msport", "betika", "sportpesa"] as const;
export type BookKey = (typeof BOOKS)[number];
/** football.com is SportyBet's own book: a name a reader can pick, booked through SportyBet. */
export type AliasKey = "fbcom";
export type AnyBook = BookKey | AliasKey;

/** Market codes, e.g. "OVER_1.5", "AH_2_-1.5", "BB_W_1". Other sports carry a prefix the type can see. */
export type MarketCode = string;
export type BasketballCode = `BB_${string}`;
export type TennisCode = `TN_${string}`;
export type HockeyCode = `HK_${string}`;
export type Sport = "basketball" | "tennis" | "hockey";

/** One leg as a code read gives it. Every field is optional: the books disagree on what they send. */
export interface Leg {
  home?: string;
  away?: string;
  kickoff?: number | string;
  prediction?: MarketCode | null;
  league?: string;
  status?: string;
  eventId?: string | number;
  srId?: string | number;
}

/** One game on the target book's feed, in the one shape all feeds are turned into. */
export interface BookEvent {
  id: string | number;
  home: string;
  away: string;
  ko: number;
  odds: Record<string, unknown>;
  sr?: string;
}

export interface Pick { leg: Leg; eventId: string | number | undefined; code: MarketCode }
export interface Stuck { leg: Leg; why: string }
export interface Changed { leg: Leg; from: MarketCode; to: MarketCode }
export interface Plan { picks: Pick[]; stuck: Stuck[]; changed: Changed[] }
export interface MergePlan extends Plan { dupes: number }

/** A code already read on its own book, for merging several codes into one. */
export interface Read { book: AnyBook; legs: Leg[] }
