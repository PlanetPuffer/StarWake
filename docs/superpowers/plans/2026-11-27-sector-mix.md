# The sector mix: plan

Spec: `docs/superpowers/specs/2026-11-26-objective-sectors-design.md`, "The sector mix". Only that section.

## Shape

- New `src/sim/sectormix.js`: the owner's shares (`SECTOR_MIX`), the per-sector odds that make an ordinary run
  (reaching sector 4 to 10) measure them, the line's two effects (the squadron's share, attack or defence), the
  special kinds' table (empty today), `drawMix(rng, side, sector, line)` on its own stream (always three draws), and
  the squadron's sizing (wing, waves, field room), moved here from `territory.js` and `run.js`: it now belongs to
  the sector's mix, not to who holds the space.
- A card's `mix`: `{ kind: 'solo' }`, `{ kind: 'squadron', role: 'attack' | 'defence', wing }`, or a special kind's
  `{ kind: id }` once one lands. The run carries it as `run.mix`, the sim as `sim.mix`.
- `territory.js`: a territory is `{ kind, sides }` (no wing). The map loses the `yours` slot: your space is a
  squadron defence's, rival 1's an attack's; a solo sector is drawn from the rest. `LINE_SWING` / `territoryMap`
  fold into the mix's attack/defence split (they moved the same odds) and are deleted.
- Every use of "front line = your territory" (world.js wing, full wing pay, field room; run.js wave scale and the extra
  standing; hud note; route card; debug Y) reads the mix instead.
- War tally unchanged in rule (by territory): an attack cleared counts as rival space cleared, a defence lost as a
  front line lost. Re-tune `MOVES` so the pace model holds.

## Order (test first)

1. `tests/sectormix.test.js`: odds, bounds, draw, unaligned, sectors 1–2, stream; the model over real routeCards.
2. sectormix.js; territory.js; run.js (routeCards, createRun, advanceRun, planWaves, standing); campaign.js.
3. world.js, hud.js, routemodel.js, route.js, main.js; their tests.
4. Harness: territories → (territory, mix) kinds incl. attacks; re-measure; credits test for both squadron roles.
5. warpace re-tune; full suite; spec Built section, CHANGELOG, backlog; review; PR.
