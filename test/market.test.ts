import { test } from "node:test";
import assert from "node:assert/strict";
import { marketText } from "../src/codelab/market.ts";

test("market codes read in plain words with the teams' names", () => {
  const t = (c: string) => marketText(c, "Inter", "Genoa");
  assert.equal(t("1"), "Inter to win");
  assert.equal(t("X2"), "Genoa or draw");
  assert.equal(t("OVER_1.5"), "Over 1.5 goals");
  assert.equal(t("UNDER_2"), "Under 2 goals");
  assert.equal(t("DNB_1"), "Inter, draw no bet");
  assert.equal(t("UP2_2"), "Genoa to win, paid early at 2 goals up");
  assert.equal(t("MIX_1_OV_2.5"), "Inter to win and over 2.5 goals");
  assert.equal(t("MIX_X_OV_2.5"), "Draw and over 2.5 goals");
  assert.equal(t("AH_2_1.5"), "Genoa +1.5 head start");
  assert.equal(t("CS_2_1"), "CS_2_1", "unknown codes stay as written");
  assert.equal(t(""), "A market we don't carry");
  assert.ok(!/\b(home|away)\b/i.test(["1", "2", "1X", "X2", "DNB_2", "UP1_1", "MIX_2_UN_3.5", "AH_1_-1"].map(t).join(" ")), "never home or away");
});
