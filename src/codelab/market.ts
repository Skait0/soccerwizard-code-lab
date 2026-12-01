/* A market code in plain words, with the teams' own names (never "home" or "away"). Unknown codes stay as written. */
export function marketText(code: string | null | undefined, home = "Home side", away = "Away side"): string {
  const c = code || "";
  const side = (s: string) => (s === "1" ? home : s === "2" ? away : "Draw");
  const line = (dir: string, n: string) => (dir === "OV" ? "over " : "under ") + n;
  const fixed: Record<string, string> = { "1": home + " to win", X: "Draw", "2": away + " to win", "1X": home + " or draw", X2: away + " or draw",
    "12": "Either side to win", GG: "Both teams score", NG: "Not both teams score" };
  if (fixed[c]) return fixed[c];
  let m: RegExpExecArray | null;
  if ((m = /^(OVER|UNDER)_(\d+(?:\.\d+)?)$/.exec(c))) return (m[1] === "OVER" ? "Over " : "Under ") + m[2] + " goals";
  if ((m = /^DNB_([12])$/.exec(c))) return side(m[1]) + ", draw no bet";
  if ((m = /^UP([12])_([12])$/.exec(c))) return side(m[2]) + " to win, paid early at " + m[1] + (m[1] === "1" ? " goal" : " goals") + " up";
  if ((m = /^MIX_([12X])_(OV|UN)_(\d+(?:\.\d+)?)$/.exec(c))) return (m[1] === "X" ? "Draw" : side(m[1]) + " to win") + " and " + line(m[2], m[3]) + " goals";
  if ((m = /^AH_([12])_(-?\d+(?:\.\d+)?)$/.exec(c))) return side(m[1]) + " " + (Number(m[2]) > 0 ? "+" : "") + m[2] + " head start";
  return c || "A market we don't carry";
}
