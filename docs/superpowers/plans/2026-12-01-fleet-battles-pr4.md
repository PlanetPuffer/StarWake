# Fleet battles PR 4: the route card, the opening in the bay, pay, standing and Encounters

Spec: `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` §1, §2 and the won half of §6. Branch `fleet-4-route`.

## Steps (each test-first)

1. **The card** (`battle.js`, `sectormix.js`, `territory.js`, `run.js`).
   - `BATTLE_FROM` 7, `BATTLE_ODDS` (a card's odds from sector 7, about 1/8), `BATTLE_DUE` 10.
   - The battle claims its slice of the special share through `SPECIAL_KINDS`: `['battle', runShare(BATTLE_ODDS), 0, 0]`,
     its mix `{ kind: 'battle', wing: 0 }`; its territory is rival 1's space (the side it fights).
   - `routeCards` keeps a battle only from `BATTLE_FROM`, never on a planet card, never right after a battle sector,
     at most one a draw, and never on a rank's extra card; it then has no twist and names its rival (`card.battle`).
     Once `BATTLE_DUE` sectors from `BATTLE_FROM` on offered none, one solo card of the draw becomes one (its own
     stream). Every card of a draw carries `battleOffered`, so the run records the last sector offered one.
   - `advanceRun`: `battle`, the battle arena, `lastBattle`.
   - Measure the rate (cards from sector 7, sectors flown, battles a run).
2. **Pay** (`battle.js`, `world.js`): the win pays `BATTLE_PAY` × the top of the band in all, the rival capital's parts
   sharing `PART_SHARE` of it (their pay scale) and the clear the rest, plus `FINISH_BONUS` of it when you finished the
   core. A lost battle clears with no clear bonus. `sim.battleOver`, `sim.battleRival`.
3. **The books** (`run.js`, `campaign.js`): a lost battle is not a cleared sector for the run (no 100 credits, no
   mastery or standing); a won one counts its boss for mastery and gives three times a cleared sector's standing;
   `run.battlesWon` by rival, banked into `progress.battlesWon`. The war: `fleetWon` / `fleetLost` moved by the
   battle's outcome (tallySector takes the outcome's mover); `MOVES` set and the pace model re-run.
4. **The opening** (`world.js`, `view.js`, `camera.js`, `main.js`): the battle opens with you aboard your capital's bay
   that faces the rival; while your capital drops out of warp the camera watches it from outside and your ship is
   hidden; then the chase camera in the bay; you launch after `OPENING_BAY` or at once on fire, boost or secondary.
   Untouchable throughout (aboard, then the launch's guard). A capital still jumping in keeps you aboard.
5. **UI**: the route card's lines, the front map's `battle` zone on the line and its tag, the clear text, the Encounters
   page's battles won per rival.
6. **Harness**: the battle model on a route card's battle; the step over a battle sector; the perf benches.
7. Docs: Built section, CHANGELOG, backlog, verify checklist, roadmap.
