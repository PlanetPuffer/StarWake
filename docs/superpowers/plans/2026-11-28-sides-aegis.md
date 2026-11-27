# Sides: the Aegis (the Compact's own frigate)

**Goal:** the first side-unique enemy role of the sides design (§2, "Side-unique roles"; PR order item 5): the
Meridian Compact's Aegis frigate. Its ring wards the Compact ships about it while the Aegis lives and its ring stands;
it fires a charged, telegraphed beam lance along its spine.

**Spec:** `docs/superpowers/specs/2026-11-26-sides-design.md`

## Shape

- `sides.js`: `OWN_SIDE` (a side-unique role and the one side that flies it) and `ownSide(role)`.
- `ai.js` ROLE_STATS:
  - `aegis`: a light frigate with a `ward` (`{ radius, takes, from }`) and a `lance` (`{ aim, lock, range, reach,
    damage, rest }`).
  - `aegisring`: its ring, a breakable part.
  - The shielder's ward moves into the same data (`ward: { radius: WARD_RADIUS, takes: WARD_FACTOR }`), so the world's
    `ward()` serves both: an enemy is warded by the first warder of its side in reach, at that warder's `takes`; one
    with a `from` wards only while a part of that role stands (as `shieldFrom`'s pylons).
  - The sniper's aim-and-fire is shared as `lancer` (the sniper's lance spec is its existing numbers), so the Aegis
    aims and fires as the sniper does; the world's `traceAim` and `fireSnipe` read the role's `lance`.
  - Its station: the shield drone's pick (the ally with most others about it), sitting among them.
- `run.js`: `OWN_ROLES` (`{ role: { share, from } }`, its side from `ownSide`); `waveSides(territory)` (the sides
  flying a sector's raider groups, with their shares); `roleMix(..., sides)` adds a side's own roles in proportion to
  that side's share, out of the heavier raiders'; `planWaves` gives such a group its own side. WAVE_CAP 1, WAVE_WEIGHT 2.
  (Rebased onto territory, PR 3, which landed while this was built: the first cut took one `side` for every wave.)
- Look: `sidekits.js` `aegisFrame` (a long spine, a ring mount at mid-length, blade wings, the lance barrel along its
  spine); the ring part's design in `shipplan.js`; `planRole` (sidekits) plans any role, a side-unique one as its side
  builds it, for the catalogue and a bare sim. Type colour green for both.
- POINTS, an Encounters entry (Ships), debug key Shift+Y, the HUD: a warded target is marked; the Aegis's charge is a
  danger arrow and its aim line draws as a sniper's.
- Harness: the Aegis in the threat model (its lance as a beam; its ward modelled as the player killing it first: no
  extra work), the waves planned with the raiders' side, every band for both sides.

## Steps (test first, each seen failing)

1. sides.js `ownSide`; run.js mixes and planWaves with a side; sectors 1–6 plans unchanged.
2. ROLE_STATS, the frame and the ring design; the sidekits and ship-plan tests.
3. The ward data and the world's ward (a warder's `takes`, `from`), shield drone unchanged.
4. lancer shared; the Aegis's behaviour; the world's lance trace and fire.
5. Spawn rule (the world's waves get the side; side-unique ship always its side's look and side).
6. Encounters, POINTS, debug key, HUD, render lines.
7. Harness and bands; CHANGELOG, spec Built section; review.
