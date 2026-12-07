# The Bloom playable, PR 4b: its first three abilities (Rider, Wake, Shoal)

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §5 (the ability list) and "Built: PR 4a"; the
pattern is the sides design's "Side abilities (§5)" sections. The owner's split: 4b the first three rungs (Rider and
Wake at rank 1, Shoal at rank 2), 4c the last three, gear PR 5. Every number is the builder's, tuned so the bands hold.

## Shape

- **Items** (`arsenal.js`, kind `ability`, side `bloom`): `launchrider` (Rider, rank 1), `wakewreck` (Wake, rank 1),
  `callshoal` (Shoal, rank 2). No `damageKind` on any: what they bring fires its own kind (a ridden ship its host's, a
  woken fusion its host's, a skimmer acid), and an item kind would add acid to the kinds your weapons deal
  (`matchups.js WEAPON_KINDS`) ahead of the gear. Prices 500, 500, 700 (the ladders' first three).
- **What they bring fights for you as ships of the Bloom in `sim.enemies`**, friendly to a Bloom pilot (`makeShip`
  `friendly`), so the existing machinery does the rest: they take the nearest hostile ship as their quarry, your fire
  passes them, the navies' fire hurts them, they wear the ally mark. Each is marked `called` (the ability's id). They
  take no room under the field's cap (`freeEnemies`), hold no wave open, and their kills (shots carry `source`) are
  the wing's, at `WING_SHARE`, as the calls' fighters' are. With no quarry they follow you (`ai.js goesFor`).
- **Rider:** your target, within `reach`, that a rider could take (`rideable`, not fenced, a part, a ground target, a
  capital or already ridden): a rider (role `rider`, the Bloom's) leaps from you onto it (`riderLaunch`), latched at
  once; the ship is taken and turned at once (no limp: it is yours from the start), for `duration`; then the rider
  lets go and is gone, the ship back on its side. Never fused. Shot off, the ship is freed and the ability ends.
  Breaks a cloak (`ATTACKS`).
- **Wake:** the world keeps the ships that died lately (`fallen`: those `wake.js wakeAs` allows, of a role that takes
  a quarry, so it fights) for `recent` seconds. The nearest within `reach` rises at once as a fusion of its host, on
  your side, at `hull` of its fused toughness, `woken` (never wakes again), for `duration`; then it falls apart (it
  dies again, unscored). None in reach: refused, "NO FRESH WRECK NEAR".
- **Shoal:** `count` skimmers burst from your tail and hunt for `duration`, then leave. Refused in the calm phases (as
  the calls are).
- **Ending:** each ends early when what it brought is gone (the rider shot off, the woken ship killed, the whole shoal
  killed), as a clamp does when its ship is gone. A run carried into a planet's next leg brings nothing along.
- **UI:** HUD icons (a hooked claw leaping, a rising hulk, three mantas), refusal texts per ability, the Loadout's
  shown numbers, sounds (a wet hiss, a burst, a launch), effects for the new events.

## The harness

- `pilot()` records its `side`; `armedCost` plans a Bloom pilot's own waves (`you`), as the per-pilot bands do.
- The model (each at its cycle's average, used when ready): Rider silences one ship of the field's average size for
  its run and turns that ship's fire on the field (`RIDDEN_FIRE` of one slot's threat); Wake adds one field ship's
  fire (`WOKEN_FIRE`) for its run; Shoal adds `count` skimmers' acid bolts landing `SHOAL_LANDS` of the time.
- **The floor:** at 4a's numbers a Bloom pilot's border sits at 0.901× gunned (floor 0.9×), so any ability worth more
  than 0.1% breaks it. Measured levers: the refit's edge and flesh move the border floor, the raid floor and the
  Hegemony-space ceiling together (no room); a Bloom pilot's navies' border a little fuller (`BLOOM_BORDER_WEIGHT`,
  1.05: about one more ship a wave) lifts its gunned floor to 0.959× with every band holding. Built so, a number left
  to the builder (4a's ruling on that border), reported for the owner.
- Bands with each fitted in every territory a Bloom pilot meets; parity: each Bloom rung within 5% of the Compact's
  or the Hegemony's same rung (a ratio of gains, as the navies' test).

## Steps (test-first)

1. Items, prices, the ladder test for three sides; Shop and dock tests flipped (the Bloom has abilities now).
2. Rules in `abilities.js` (refusals, the shoal's spots, what Wake may raise and picks), unit-tested.
3. World: allies, Rider, Wake, Shoal, endings, scoring, field room, waves; `abilitiessim3.test.js`.
4. Events, render, sound, HUD and Loadout.
5. Harness: `you` in armedCost, the model, LADDERS for three, the parity rule, the border weight; tune.
6. Docs: spec "Built: PR 4b", CHANGELOG, verify checklist, backlog. Review, fixes, PR (not merged).
