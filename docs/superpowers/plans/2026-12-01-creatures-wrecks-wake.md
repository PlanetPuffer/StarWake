# Plan: wrecks wake (creature expansion §1, second half)

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §1 "Wrecks wake". Branch `creatures-wrecks-wake`.

## Shape

- **The claim is a ship of its own, a `husk`** (a new creature role, the Bloom's): the growth creeping over a wreck.
  Reusing the enemy list gives it every weapon's hit path, the broad phase, the aim assist, the edge arrows and the
  wave's hold for free. `moored` (held in place, outside the field's room), no gun, no AI, scores and drops nothing.
  - Small ship: the husk stands where it died, the size of the ship; its chunks stay visual.
  - Big ship: the husk rides the largest of its wreck hulks (its sphere a little larger than the hulk's, so a shot
    meets the growth before the hulk); the hulk turns the Bloom's (`side`), so no Reaver strips it while it creeps.
    The hulk gone (faded, crushed, stripped before), the claim dies with it.
- **Rising** after `WAKE_TIME`: the husk goes (despawn), the hulk too, and a fusion of the dead ship's role rises in
  its place (`addEnemy` with `host` its host side, its own plan overgrown), at `WAKE_HULL` of its fused toughness,
  `woken: true`, of the wave the husk was of; no pilot, kit, elite or bounty.
- **Who wakes** (`wakeable`): an enemy or a wingman of a shared raider role or a side-unique role (a wingman as its
  called role or, flying a player ship, a strafer), not a creature, a boss or a part, a capital or its parts, a fenced
  ship, a ground target, the freighter, the player; not `woken`. Only in `bloomIn(territory)`, only in space, only
  while a wave is fought (`sim.phase === 'wave'`), and at most `WAKE_CAP` claims a sector.
- **Scoring:** a woken ship pays `WAKE_SCORE` of its points (you or the wing), drops nothing, pays no bounty. A husk
  pays nothing.
- **HUD:** `WRECK WAKING · SHOOT THE GROWTH` on a claim; a waking mark over each husk in view with its seconds left;
  its edge arrow marked danger; `WRECK WOKEN` when one rises. Sound: the claim and the rise.
- **Debug:** a key that spawns a gunboat ahead and wrecks it, claimed wherever you are.
- **Encounters:** a line on the fusion's entry (on the Bloom's page) about waking.
- **Harness:** `measureWaves` adds, in a sector where the Bloom is, each plan's claims (its first `WAKE_CAP`
  non-creature ships killed, wave by wave): `WAKE_STOPPED` of them cost the husk's soak, the rest rise as a group of
  fusions at `WAKE_HULL` toughness in the wave they died in (soak, threat, room).
- **Broad phase** (#189): a woken fusion joins `sim.enemies` mid-step, so the foe lists are marked afresh; test a
  bolt hits it on the step it rises.

## Tests first

`tests/wake.test.js`: claim in a border and not elsewhere; small marker and big hulk; creep and rise; shot during
creep; cap; phase rule; woken never wakes; a fusion wakes once; stripped hulk; wingman's wreck wakes against you; named
pilot's wreck carries no pilot; reduced score, no drop; broad phase; determinism. Harness tests in `tests/curve.test.js`.
