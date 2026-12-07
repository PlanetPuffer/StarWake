# The Bloom playable, PR 4a: the side, its refit and look, its route

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §5. The owner's calls (2026-12-06): PR 4 is
split in three (4a this: the side, refit, allies' look, route, bands, the ability slot empty; 4b the first three
abilities; 4c the last three; gear stays PR 5); a Bloom pilot flies **solo raids only** (no war, squadron, objective
or fleet-battle sectors until a Bloom capital exists); the rank ladder is **shared**, its capital, squadron and war
perks idle for the Bloom.

## Shape

- **Two lists, not one.** `SIDE_IDS` keeps meaning the two navies at war (the war, named pilots, squadrons,
  objectives, fleet battles, raider builds, fusion hosts, wake hosts, the Reaver's steals all mean that). A new
  `PLAYABLE_SIDES = [...SIDE_IDS, 'bloom']` is the sides you can fly for: the side-choice screen, the Shop's side
  cards, standing, switching, the per-side ability pick. Everything still keyed on `SIDE_IDS` treats a Bloom pilot as
  it treats an unaligned one, which is the solo-only route: territory (rival 1 the Compact, rival 2 the Hegemony, their
  border, open space), the sector mix (solo), no war line, no squadron, no capital.
- **The Bloom's record** moves from `NPC_SIDES` to `SIDES`: class `creature`, its refit line and edits.
- **The refit:** shield −10%, a share of the hull grown as flesh (healing after the shield's quiet, as a fusion's:
  `ship.flesh`, armed into `player.dmg`), and an acid edge on shields (`ship.shieldEdge`: your hits on a shield
  multiplied). Numbers are the builder's, tuned to the bands.
- **The look:** a Bloom worn paint and dress paint (palettes.js), your ship overgrown (playerlook.js), your wingmen
  your ships overgrown and fused (world.js addWingman). The HUD's hull bar counts flesh with the hull.
- **Gates:** a distress call needs a freighter of your side: none for a Bloom pilot. Debug keys that need a navy say so.
- **The harness:** a Bloom pilot (`pilot(…, 'bloom')`: flesh and the edge), and a wave's ships on your own side
  (the field's creatures, for a Bloom pilot) neither soak your fire nor threaten you; they still stand beside the
  navies' ships as hostiles to them. Every band must hold for the Bloom in every territory it meets, without
  loosening one; if one cannot, stop and report.

## Steps (test-first)

1. `PLAYABLE_SIDES`; Bloom in `SIDES`; flip the "Bloom is not playable" tests; standing, chooseSide, mergeProgress,
   the loadout's ability picks, the side cards and Shop sections on the new list.
2. Bloom paints; `wornPaints('bloom')`; player look and wingmen overgrown; wing fused.
3. The refit in `shipStats` (`flesh`, `shieldEdge`), armed in `armLoadout`, the edge in `hurt`; HUD hull with flesh.
4. Gates: distress calls, debug keys; the war screen's wording for a Bloom pilot.
5. Harness: `you` through sectorWaves; Bloom in PILOTS; refit parity across three sides; tune.
6. Docs: spec "Built: PR 4a", CHANGELOG, verify checklist, backlog.
