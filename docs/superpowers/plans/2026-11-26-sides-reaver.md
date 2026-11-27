# Sides: the Reaver (§2, side-unique roles)

Spec: `docs/superpowers/specs/2026-11-26-sides-design.md` §2 "Side-unique roles". The rogues' own frigate: it strips
wrecks, bolts their plating on, fights with a stolen turret and two escorts, never runs, and carries a big bounty.

## Steps (each test seen failing first)

1. **Wrecks carry a side and a strip hook** (`wreck.js` `createHulk`): every hulk made by `breakUp` (and the tests'
   hand-made ones) is one record: `side` (the dead ship's), `stripped` (false; true once a Reaver has stripped it, so
   the creature expansion's waking skips it), `left` (the share of it not yet taken apart: its sphere and drawn chunk
   shrink with it). `sim.addWreck(pos, radius, side)` for tests and the show.
2. **The role** (`ai.js` `ROLE_STATS.reaver`, `scrap`): armoured frigate, its `strip` and `plating` numbers; `POINTS`;
   `ROLE_RADIUS`; type colour red; `QUARRY_ROLES` gains it (it goes for everyone).
3. **Its look** (`sidekits.js` `reaverFrame`, `OWN_FRAMES`; `sides.js` `OWN_SIDE`; `planRole`): a Compact frigate's airframe with its shield
   ring broken off (stubs where it stood), Hegemony armour collars bolted round the hull, one turret dome on its back
   (a gun mount, as the gunboat's), the rogue finish with three rings; its plate slots (`plates`, mirrored pairs).
   `scrapDesign` in `shipplan.js`: a bolted slab of graphite.
4. **Behaviour** (`ai.js` `reaver`, `reaverGuns`): the nearest unstripped, non-Bloom wreck within strip range while
   under its plate cap: fly to it and hang on it; else hold station off its quarry as a gunboat does. Its turret tracks
   and fires at its quarry wherever it flies. It never flees or warps out.
5. **Stripping** (`world.js` `stepStrips`): a Reaver within reach of its wreck takes it apart over `strip.time`; done,
   the wreck is `stripped`, a plate is bolted on (`addPart`, `scrap`), and its turret takes the wreck's side's kind
   (Compact energy, Hegemony kinetic; any other keeps it). It starts with a kind drawn from its look. Plates armour the
   hull (`plating.cover` a plate) while they stand.
6. **Escorts**: two rogue darts spawn with it, fly on its flanks, and break off after whoever hurts it (held on them,
   as a raid on its freighter); with the Reaver gone they fly as darts.
7. **Bounty**: `ROGUE_BOUNTY.reaver`, `ROGUE_RINGS.reaver`; a part never pays a bounty.
8. **Waves** (`run.js`): from `REAVER_FROM`, a rogue raid is a Reaver's (it and its escorts in place of the plain
   rogues) with `REAVER_ODDS` (`REAVER_OPEN_ODDS` in open space), on its own fork `'reaver'`. HUD: "REAVER · STRIPPING
   WRECKS · BOUNTY n" as it jumps in.
9. **Catalogue and debug**: Encounters entry (under Ships, beside the Aegis), parts (the plate), the show stages wrecks for
   it; debug key Shift+' spawns one with its escorts and two wrecks.
10. **Harness**: the Reaver's threat (its turret, kinds split by its starting draw), soak with its modelled plates, its
    escorts; the `'reaver'` fork passed; every band for both playable sides in every territory.
11. Spec "Built" section, CHANGELOG, backlog, review, merge.
