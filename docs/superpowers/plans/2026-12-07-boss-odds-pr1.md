# Boss odds PR 1: a boss in about half the sectors, an elite-led final wave otherwise, the card's marker

Spec: `docs/superpowers/specs/2026-12-07-boss-odds-design.md` (§1, §2 with the harness, §3, §5's card, marker, HUD
finale text and Encounters line). Planet cards keep their boss (PR 2 lifts that). Tier: full.

## Steps (each test seen failing first)

1. **The draw** (`src/sim/run.js`): `BOSS_ODDS = 0.5`, `BOSSLESS_MAX = 2`. Each card's draw on its own stream
   (`hashSeed(run.seed, 'boss odds', k, route, index)`, one `chance` as its first draw), made after keepObjectives
   and offerBattle; the role still drawn from the route's (or the rank card's) stream, so no other draw shifts. A card
   drawn boss-less carries `boss: null`, but an ordinary card keeps its boss when it is a planet's (PR 1) or the run's
   `bossless` is at BOSSLESS_MAX. `bossSector(x)` (a card or a run: ordinary, with a boss). `run.bossless`: 0 at
   createRun; advanceRun resets it on a boss sector, a raid or a battle, adds one on a boss-less ordinary sector,
   leaves it on an objective. Tests: per-card stream (a card's role, twist, mix, territory, capital as before), the
   streak, sector 1, planet cards, the repeat rule after a boss-less sector, about half over many draws.
2. **The finale plan** (`planWaves` `finale`): the last wave FINALE_SCALE times its size (after the weights; Bloom
   sizes too), led by an elite (`withLoneElite` on `eliteRng.fork('finale')`, or `rng.fork('finale')`, when no lone
   elite came) before kits; with the elite twist the finale is the elite wave (ELITE_SHARE of the finale's size, no
   lead). Tests: size, lead with a kit from sector 1, twist, Bloom, digests unchanged without it.
3. **The world** (`createSim` accepts `boss: null`): an ordinary boss-less sector plans its waves with `finale`;
   `waveStart` carries `finale: true` on the last; `clearWave` on it pays `payClear(0, null)`, delivers the supply
   drop, opens the gate (no bossWarning, no BOSS_DELAY). Tests in a sim run.
4. **The harness** (`tests/curvekit.js`): a sector's shape rides on `held.finale` (sectorWaves, wavesOf's key,
   armedCost, sectorCredits: boss 0, no boss pay). curve.test.js and squadbands.js run every ceiling, floor, "12 harder
   than 6", the mix shift and parity on both shapes; the step boss into finale held to BANDS.kinds, finale into boss
   and finale into finale to BANDS.step; the curve table's finale columns. Tune FINALE_SCALE from 1.3 down by 0.05,
   floor 1.15 (stop and report if it cannot hold).
5. **The player reads**: `cardLines` (BOSS · NAME · N CREDITS; NO BOSS · ELITE-LED FINAL WAVE with its icon), the
   destination's boss mark (icon, ` · BOSS` in its tag and label), `waveText` (FINAL WAVE · ELITE-LED), `phaseLabel`
   (FINAL WAVE n/n, ELITE FINAL WAVE), `arrivalText` (NO BOSS), `clearText` (no boss), the Encounters line.
6. Docs: spec Built section, roadmap line, changes/boss-odds.md, verify-checklist lines, CLAUDE.md if a tool lands.
7. Full suite, opus review, fixes, rebase on origin/main (boss-spot, ground-targets in flight), full suite, PR (not
   merged).
