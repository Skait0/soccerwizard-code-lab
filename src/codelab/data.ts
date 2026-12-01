/* The Code Lab demo's frozen data (codelab/data.json, written by scripts/snapshot-codelab.ts). */
import type { BookEvent, BookKey, Leg } from "../converter/types.ts";

export type DemoLeg = Leg & { odds?: number };
export interface DemoTicket { book: BookKey; code: string; legs: DemoLeg[] }
/** A feed's games without odds (the pairing never reads them). */
export type DemoEvent = Omit<BookEvent, "odds">;
export interface DemoData { at: number; tickets: DemoTicket[]; feeds: Partial<Record<BookKey, DemoEvent[]>> }
/** 22Bet and Paripesa list 1xBet's games, so the snapshot stores them once. */
export const SHARED: Partial<Record<BookKey, BookKey>> = { bet22: "onexbet", paripesa: "onexbet" };
/** A book's games as the converter wants them. */
export const feedOf = (d: DemoData, b: BookKey): BookEvent[] =>
  (d.feeds[b] || (SHARED[b] && d.feeds[SHARED[b]]) || []).map((e) => ({ ...e, odds: {} }));
