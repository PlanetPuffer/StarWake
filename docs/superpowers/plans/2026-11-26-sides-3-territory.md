# Sides, PR 3: territory on the route (§3)

Spec: `docs/superpowers/specs/2026-11-26-sides-design.md`, §3. Test-first, each step's tests seen failing first.

1. **Territory** (`src/sim/territory.js`, new). The map's slots (yours, rival 1, rival 2, border, open) and their
   odds; `drawTerritory(rng, side)` fills them from your side: rival 1 the first other playable side, rival 2 the
   second or, with none, the rogues; a front line's attacker one playable rival drawn per card, and its wing (2–4).
   Unaligned has no territory of its own: "yours" falls to open space. Returns `{ kind, sides, wing }`, `sides[0]` the
   holder (the fenced ships' side).
2. **Route** (`run.js`). `routeCards` draws each card's territory on its own stream (`'territory'`); `createRun` draws
   sector 1's; `advanceRun` carries the card's; `sectorOptions` passes it. Remove the patrol twist's draw.
3. **Waves** (`run.js planWaves`). With a territory: a front line's waves are `1 + FRONT_BASE + FRONT_STEP` a wingman times a solo one's,
   with room on the field for them (`fieldRoom`); a border sector before `BORDER_FROM` is the first rival's; every
   group carries `side` (a creature the Bloom's; a border's groups drawn between its two sides on `sideRng`; the
   ace a rogue); a rogue raid (`raidRng`, `RAID_ODDS` from `RAID_FROM`, `OPEN_RAID_ODDS` in open space) joins the middle wave as rogue groups.
4. **Sim** (`world.js`). `raiders` defaults to the territory's holder (rogues with none); a group spawns on its side,
   a raid warps in; a front line's wing arrives on the first leg (the patrol's arrival, its count the card's); wing
   kills in a front line pay full points; rogue bounties (plain, elite, ace) with rings; `sim.acePaid` for the tag.
   Delete `rivalSide`, the patrol twist and its tests, the `'raider side'` fork.
5. **Run end.** +1 standing per front-line sector cleared (`frontsCleared` on the run).
6. **UI.** The card's territory lines (routemodel), the HUD arrival note for a front line, the raid's message;
   debug key Y cycles the sector's territory. Remove the patrol's card, HUD and summary text, and the `cut` line kind.
7. **Harness.** `sectorWaves` takes a territory: group sides, raids, infighting between every pair of sides, a front
   line's wing (its guns at an uptime, drawing quarry fire). Bands for both sides in solo, front-line, border and open
   sectors; re-measure the PR 2 backlog notes; a credits check of a front line against a solo sector.
8. Docs: the spec's Built section, CHANGELOG, README, backlog.
