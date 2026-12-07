# The Bloom playable, PR 4c: its last three abilities (Regrow, Acid spit, Shed)

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §5 (the ability list) and "Built: PR 4b" (the
frame); the pattern is the sides design's "Side abilities (§5), the rest of each ladder". The ladder ends at ranks
[1, 1, 2, 3, 4, 5]: this PR builds rungs 4 to 6. Every number is the builder's, tuned so the bands hold.

## Shape

- **Items** (`arsenal.js`, kind `ability`, side `bloom`): `regrow` (Regrow, rank 3), `acidspit` (Acid spit, rank 4),
  `shed` (Shed, rank 5). Prices 900, 1,100, 1,300 (the ladders' last three). None carries a `damageKind` (see Acid
  spit).
- **Regrow** (instant): flesh knits over your wounds: `heal` of your hull's maximum restored at once, to the hull first
  (the layer nothing else of the Bloom's regrows) and what is left into the flesh. Not the shield. Refused, costing
  nothing, with hull and flesh whole ("NOTHING TO REGROW"). The navies have no heal on their ladders; their rank-3 rungs
  are the aegis bubble (a buffer before the hits) and the ram prow; Regrow is the Bloom's rank-3 defence, after the hits.
  Beside the Repair module (hull only, over 3 s) it stacks.
- **Acid spit** (instant): a gout of acid from your nose: every foe within `reach` and SPIT_CONE of your nose (not behind
  a dome) is struck for `damage` of acid (×1.5 on a shield: it strips them), and its hull burns: `burn` a second for
  `burnTime` (a `burn` on the ship, acid, yours: shield first, as every hit). It breaks a cloak (ATTACKS). The kind is
  `abilities.js SPIT_KIND` ('acid', the Bloom's fire: `sides.js fireKind`), not an item `damageKind`, so acid stays out
  of "the kinds your weapons deal" until the Bloom's gear (PR 5) brings an acid weapon.
- **Shed** (runs `duration`): you throw off your skin: every leech and rider on you is shed (the latch's `shed`), and for
  its `duration` nothing eating at your skin lands (a leech's drain, an acid cloud's; a danger zone, a place's harm, still does);
  your old skin is left behind as a husk, thrown out of your tail as a decoy is (`sim.decoy`, `husk: true`), drawing
  the quarry roles within `reach` and turning missiles within `pull` for its `duration`. A husk takes the place of a
  decoy already out.
- **UI:** HUD icons, refusal text, the Loadout's shown numbers, sounds (repair's for Regrow, acid's for the spit, a pop
  for Shed), looks (a green ripple, the ovarch's acid stream look, the husk drawn as a hollow shell in the Bloom's
  colours).

## The harness

- Regrow: `heal` × your bare hull a cycle off what the field deals (as the aegis bubble's soak).
- Acid spit: `damage` + `burn` × `burnTime` on SPIT_CATCHES ships a cycle, acid, your hit (the edge on it).
- Shed: while the husk is out, the field's quarry roles' fire on you (a new `quarryPerSlot` share) falls by HUSK_DRAWS
  (those within its reach).
- Bands with each fitted in every territory a Bloom pilot meets; parity for rungs 4–6 against the aegis bubble / ram
  prow, Needles / Talons, barrier / siege lock.

## Steps (test-first)

1. Items, prices, the ladder test for all six; Shop, dock and hangar tests for six.
2. Rules in `abilities.js` (regrow's split, the spit's cone, SPIT_KIND), unit-tested.
3. World: Regrow, Acid spit and its burn, Shed and its husk; `abilitiessim4.test.js`.
4. Events, render, sound, HUD and Loadout.
5. Harness: the three models, `quarryPerSlot`; tune to the bands and parity.
6. Docs: spec "Built: PR 4c", CHANGELOG, verify checklist, backlog. Review, fixes, PR (not merged).
