import type { AnyBook, BookKey, Sport } from "./types.ts";

export const NAMES: Record<BookKey, string> = { sporty: "SportyBet", bet9ja: "Bet9ja", betking: "BetKing", betpawa: "betPawa", onexbet: "1xBet",
  bet22: "22Bet", paripesa: "Paripesa", betway: "Betway", msport: "MSport", betika: "Betika", sportpesa: "SportPesa" };
export const LABELS: Record<AnyBook, string> = { ...NAMES, fbcom: "football.com" };

/** The book that actually books a key: football.com books through SportyBet. */
export const base = (k: AnyBook): BookKey => (k === "fbcom" ? "sporty" : k);

/** Books that sell whole goal lines (Over 2, Asian -1) and push on them. */
export const WHOLE_LINES: Partial<Record<AnyBook, true>> = { sporty: true, onexbet: true, bet22: true, paripesa: true };

/** Which books take each other sport. A missing book does not take it. */
export const TAKES: Record<Sport, ReadonlySet<BookKey>> = {
  basketball: new Set<BookKey>(["sporty", "bet9ja", "betking", "onexbet", "bet22", "paripesa", "betika", "sportpesa"]),
  tennis: new Set<BookKey>(["sporty", "bet9ja", "betking", "onexbet", "bet22", "paripesa", "betika", "sportpesa"]),
  hockey: new Set<BookKey>(["sporty", "onexbet", "bet22", "paripesa", "betika", "sportpesa"]),
};
