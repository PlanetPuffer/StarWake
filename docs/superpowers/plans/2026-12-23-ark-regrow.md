# Regrow, the Hive-ark's one order: plan

Spec: `docs/superpowers/specs/2026-12-23-brood-shop-design.md`, cut to Regrow by the owner on 2026-12-23. Full tier.

1. **The order tables** (`src/sim/bayorders.js`): one a side, `SOLD.bay` and `SOLD.maw`; an entry says what an order costs
   (`price`), what it needs (`rank`, `battle`, `not`, `winged`, `refused`) and what it sends (`count`, `ships`, `lift`). Status,
   queue, price and refund read the entry and never an order's name. The navies' answers stay to the last bit (`simtrace`).
2. **Regrow in the sim**: `brood.js` `settleBrood` (a fall bought back), `broodwing.js` `regrow` (the same creature, a hatchling),
   a lift-off from the maw (`docksOf`), its place in the bay's list. Few lines in `world.js`. Tests: `tests/regrow.test.js`.
3. **The panel and the words**: `landing.js` `sendModel`, `ui/bay.js`, `ui/messages.js`. Key `7`; no way to fly, no pilots.
4. **The bands**: `curvekit.js` takes waves sized for one brood and flown by another, and `regrownCost` a fall and a regrow in time.
   `tests/tools/regrowth.mjs` measures in flight how much longer a refill keeps the brood out; `tests/broodregrow-*.test.js`
   hold the bands with it; `broodmargins.mjs --regrow` reports the margins.
5. **Pictures**: the `ark-home` scenario gains the panel's four states and the creature leaving the maw.
6. Docs, changelog, checklist, roadmap; the suite; review; PR.
