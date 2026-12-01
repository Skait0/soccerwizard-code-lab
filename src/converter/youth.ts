/** A youth, reserve or women's competition, read from its name. Never carried to another book: their events carry
    no league, so the leg would pair with the senior game. */
export function youthComp(s: unknown): boolean {
  const t = " " + String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
  return / (w|women|womens|feminin|feminine|femenino|ladies) /.test(t) ||
    / u(15|16|17|18|19|20|21|23) /.test(t) ||
    / (paf|youth|junior|juniors|academy|reserve|reserves|primavera) /.test(t);
}
