# The Bloom playable, PR 5: its gear (the acid sprayer and the spore pod)

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §5 ("Gear (two items, as the other sides): an
acid sprayer (acid primary) and a spore pod (secondary: a cloud that hangs and eats shields)"), read with "Built: PR
4a/4b/4c"; the pattern is the sides design's "Side gear (§6), built ahead of PRs 2 to 6". Every number is the builder's,
tuned so the bands hold for a Bloom pilot in every kind of sector it meets and the gear's parity holds.

## Shape

- **Items** (`arsenal.js`, side `bloom`): `acidsprayer` (Acid sprayer, primary, `damageKind: 'acid'`, rank 2, 800
  credits) and `sporepod` (Spore pod, secondary `use: 'click'`, no one kind (below), rank 4, 1,000 credits), as the
  navies' rank-2 primaries and rank-4 second items.
- **Acid sprayer:** a short-reach stream of acid droplets (kind `spray`, a few per pull in a narrow cone, fast fire,
  short life). Acid on a shield is ×1.5 (and your refit's edge): it eats shields. A droplet that hurts a ship sets its
  hull burning (`burn` a second for `burnTime`, your hit), refreshed while the stream stays on it: it burns on after you
  sweep to the next. One burn per ship: a new one replaces the old only when it has more left to deal (the spit's
  burn and the spray's share the slot). The burn's kind is the builder's call, set by the harness: untyped
  (`guns.js SPRAY_BURN_KIND`), so an armoured hull burns in full.
- **Spore pod:** a slow pod from your nose (ordnance kind `pod`) that bursts beside the first foe it passes (a fuse,
  as flak's) or at its range, into a cloud of spore puffs (the acid cloud's machinery, `cloud.js`, a second cloud
  `sim.spores`, puffs given their own life) that hangs for its `linger` and eats at every foe inside: `damage` a
  second, your hit: acid while a shield holds (×1.5, its regen held while inside), untyped below it (`matchups.js
  sporeKind`: an all-acid cloud could not hold the bands within parity, see the spec's Built). Never you, your wing, or a ship on your
  side (it reads `foesOf('player')`); not through a standing dome.
- **The acid ruling:** acid becomes one of the kinds your weapons deal (`matchups.js WEAPON_KINDS` gains it from the
  items), so the Encounters' weakness lines show acid on every layer and the dock lists the acid weapons. The acid row
  stays the sides design's (shield 1.5, light 1, armoured 0.75, creature 0.75, structure 1), the same row the
  creatures' own acid fire uses. Acid spit takes `damageKind: 'acid'` (the item kind, as the navies' damage-dealing
  abilities carry theirs); `SPIT_KIND` goes.
- **UI:** the Shop's side category becomes "Bloom gear" (its gear now exists: the navies' naming), gear before
  abilities; the Loadout's shown numbers; looks (the droplets in the Bloom's acid green, the pod as a spore sac, the
  cloud in a spore colour distinct from a leviathan's hostile acid); sounds (a wet hiss for the spray, the flak's
  thump for the pod, a soft burst for the cloud).

## The harness

- The sprayer: its droplets' acid damage per second as any primary's, plus its burn's damage per second on the one
  ship it is held on (its tail after a kill is lost), as a second weapon of the burn's kind (`inKind`).
- The spore pod: its cloud's damage over its `linger` on `CATCHES.sporepod` ships a recharge, of the model's `SPORES`
  kind (acid on a shield, 1 below), in place of the seeker's
  (as a secondary is).
- Bands for the Bloom with each fitted and both, in every territory it meets (`GEAR_FITS.bloom`).
- Parity (my rule, in 4b's spirit): each Bloom piece (primary, second item, both) within 5% of the Compact's same
  piece or the Hegemony's, and the navies' own rule unchanged.

## Steps (test-first)

1. Items, prices, sale, arming and the picker for the Bloom (`sidegear.test.js`); the Shop's category name
   (`shop.test.js`, `hangar.test.js`).
2. The acid ruling: `WEAPON_KINDS` gains acid; the dock's kind names; Acid spit's item kind (`npcsides`, `abilities`,
   `bloomabilities`, `dock` tests).
3. Sim: the spray, its burn, the burn's slot rule; the pod, its burst, the spore cloud, its damage and who it spares
   (`bloomgearsim.test.js`).
4. Looks, sounds, the Loadout's numbers.
5. Harness: the two models; tune to the bands and parity.
6. Docs: spec "Built: PR 5", CHANGELOG, verify checklist, backlog. Review, fixes, PR (not merged).
