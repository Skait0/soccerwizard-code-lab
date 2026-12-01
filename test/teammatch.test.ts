/* PARITY ON REAL NAMES: the typed matcher and the live one (Skypredict lib/teammatch.js) agree on every club name
   our feed and four bookies listed on 1 Dec 2026 (test/names.json), and on every pair that matters: each name
   against its likeliest partners (same first word) plus a fixed spread of strangers. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { evStart, normTeam, sameSlot, sameVariant, simTeams } from "../src/converter/teammatch.ts";

const LIVE = fileURLToPath(new URL("../../Skypredict/lib/teammatch.js", import.meta.url));
const there = existsSync(LIVE);
const js = there ? createRequire(import.meta.url)(LIVE) : null;
const NAMES: string[] = JSON.parse(readFileSync(new URL("./names.json", import.meta.url), "utf8"));
const EXTRA = ["Willem II", "Willem II Tilburg", "Stuttgart II", "Dinamo-2 Makhachkala", "Jong Ajax", "Sociedad B", "B 93",
  "Queens Park Rangers", "QPR", "Rangers", "Club América", "America de Cali", "Saint Patrick´s", "St. Patricks", "Brøndby",
  "Broendby", "Vålerenga", "Zhfk Krylya Sovetov Samara", "Krylia Sovetov", "Man Utd", "Paris SG", "", "Djurgardens IF", "Djurgarden"];
const ALL = NAMES.concat(EXTRA);

test("normTeam and sameVariant agree with the live matcher on every name", { skip: !there }, () => {
  for (const n of ALL) {
    assert.equal(normTeam(n), js.normTeam(n), n);
    assert.equal(sameVariant(n, n + " II"), js.sameVariant(n, n + " II"), n);
  }
});

test("simTeams agrees with the live matcher on likely pairs and a spread of strangers", { skip: !there }, () => {
  const byFirst = new Map<string, string[]>();
  for (const n of ALL) { const k = (normTeam(n).split(" ")[0] || ""); byFirst.set(k, (byFirst.get(k) || []).concat(n)); }
  let pairs = 0;
  for (let i = 0; i < ALL.length; i++) {
    const a = ALL[i];
    const near = byFirst.get(normTeam(a).split(" ")[0] || "") || [];
    const far = [ALL[(i * 7919) % ALL.length], ALL[(i * 104729 + 13) % ALL.length], ALL[(i + 1) % ALL.length]];
    for (const b of near.slice(0, 30).concat(far)) {
      assert.equal(simTeams(a, b), js.simTeams(a, b), a + " | " + b);
      pairs++;
    }
  }
  assert.ok(pairs > 10000, "checked " + pairs + " pairs");
});

test("kickoff slot and start-time reading agree with the live matcher", { skip: !there }, () => {
  const ko = "2026-12-01T19:45:00Z", k = Date.parse(ko);
  for (const t of [k, k + 23 * 36e5, k + 25 * 36e5, k - 25 * 36e5, String(k), ko, "nonsense", null, undefined]) {
    assert.equal(sameSlot({ kickoff: ko }, { startTime: t }), js.sameSlot({ kickoff: ko }, { startTime: t }), String(t));
    assert.deepEqual(evStart({ startTime: t }), js.evStart({ startTime: t }), String(t));
  }
  assert.equal(sameSlot(null, { startTime: k }), true);
});

/* These hold on their own. */
test("the matcher's known cases", () => {
  assert.equal(simTeams("Man Utd", "Manchester United"), 2);
  assert.equal(simTeams("Willem II", "Willem II Tilburg"), 1.8, "Willem II is a first team");
  assert.equal(simTeams("Stuttgart", "Stuttgart II"), 0, "a reserve side is another team");
  assert.equal(simTeams("QPR", "Rangers"), 0, "QPR never reaches Glasgow Rangers");
  assert.equal(simTeams("Krylia Sovetov", "Zhfk Krylya Sovetov Samara"), 0, "the women's side is another team");
  assert.equal(normTeam("Brøndby"), normTeam("Broendby"));
});
