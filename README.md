# Soccerwizard Code Lab: move a booking code between 11 bookmakers

**Live demo:** https://skait0.github.io/soccerwizard-code-lab/

In Nigeria, Kenya and Ghana, betting tips travel as *booking codes*: a short code like `GEQ69C` that loads a whole slip on one bookmaker. A code only works on the bookmaker that made it. [Soccerwizard](https://www.soccerwizard.live) reads a code from one bookmaker and books the same games on another. This repo is the TypeScript core of that converter, plus a React demo you can click through.

![Code Lab demo](docs/demo.png)

## The problem

Every bookmaker names the same match differently. SportyBet lists `Nykoebing FC v Broendby IF`, Bet9ja `Nykoebing v Brondby`; one feed has `Blackpool FC v Luton`, the next `Blackpool v Luton Town`. A reserve side (`Stuttgart II`) or a women's side must never be mistaken for the first team, and two clubs called America must stay in two countries. Markets differ too: some books sell whole goal lines (Over 2), others only half lines (Over 1.5), so a leg has to move to the nearest line in the punter's favour or be refused with a reason.

## What is in here

| Part | What it does |
|---|---|
| `src/converter/teammatch.ts` | Team-name matcher: accent and spelling clean-up, club suffixes, aliases, reserve/youth/women markers, word-overlap score, kickoff window. |
| `src/converter/plan.ts` | Pairs each leg with the target bookmaker's game (shared match id, then exact names, then the best fuzzy pair in the same kickoff slot), moves whole lines, and says why a leg cannot cross. Pure. |
| `src/converter/book.ts` | The network half: reads the target's games, books the code, and when the bookmaker refuses named legs, drops exactly those and books again (at most 2 more rounds). Every call goes through an injected `fetch`. |
| `codelab/` | React 19 + Vite demo. The real converter runs in the browser on three real codes and every bookmaker's games, frozen on 1 Dec 2026 (`npm run snapshot`). Nothing is booked. |

## How it was checked

The production site is a single vanilla-JS file. This typed version was written to give the **same answers**, and the tests hold it to that:

- **Team names:** the typed matcher and the production one agree on all **4,213 club names** listed by five feeds on one day, and on **over 10,000 name pairs** (each name against its likeliest partners plus a spread of strangers).
- **Converter:** same plan on all **11 bookmakers**, same merge of several codes into one, same pairing.
- **Network half:** same result, same calls and same request bodies for a first-time booking, a refused leg dropped and re-booked, a basketball line moved by the bookmaker, a bookmaker that refuses every round, and a feed that will not load. The tests answer every call themselves, so no real code is ever booked.

The port also found real bugs in production. Thirteen club aliases could never fire, because names are cleaned (punctuation, `FC`, `SV`) *before* the alias lookup and those keys were written uncleaned. Three were real misses: `FC Bayern München` scored 0.5 out of 2 against `Bayern Munich`, too low to pair the game across bookmakers. The fix is in production with a test that fails on any alias that can never match.

The parity tests run against the production code when it sits next to this repo, and skip otherwise.

## Stack

- TypeScript 5.9, `strict`, `erasableSyntaxOnly`: Node 24 runs the `.ts` files directly, so tests need no build step (`node --test`).
- React 19, Vite 8, plain CSS with the site's own tokens. Each bookmaker in its own wordmark.
- No runtime dependencies besides React.

## Run it

```sh
npm install
npm test          # 16 tests
npm run typecheck
npm run dev       # demo on http://localhost:5180
npm run build     # static demo in dist-codelab/ (published on the gh-pages branch)
```

The booking API is private. `book.ts` reads its address from `SW_UPSTREAM`; without it, nothing can be booked.

Betting is for adults (18+). Play responsibly.
