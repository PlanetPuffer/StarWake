# Ground sites, PR 2: shields you can trace, and breakable shields

Spec: `docs/superpowers/specs/2026-12-07-ground-sites-design.md`, §4 (with the owner's 2026-12-07 addition, breakable
shields). Branch `ground-shields`. The domes powered by a generator today are a city's districts' (a site's generator
on open ground has its own shield and powers no dome), so that is what this PR links.

## What changes

1. **Dome state in the sim** (`src/sim/domes.js`, new, pure; driven from `sim/world.js`). A dome is
   `{ center, radius, generator, up, strain, breakAt, down, lost, fall }`:
   - *Strain*: what of your side's fire stops at a standing dome (bolts, ordnance, the lance: what calls stopAtDome)
     adds its raw damage; strain leaks away at `breakAt / DOME_WINDOW` a second. At `breakAt` (DOME_BREAK times the
     sector's hull scaling) the dome **breaks**: down for DOME_DOWN, `domeBreak`.
   - *Back*: when its time runs out it comes back (`domeBack`), unless the player or a wingman is under it: it holds,
     charged, until they are clear. Its last DOME_CHARGE seconds down are its charge (the view's flicker).
   - *Lost*: its generator dying starts LINE_DRAIN (the line going dark); then it falls for good (`domeDown`), whether
     standing or broken.
   - `domeHit` carries its owner and generator, so the HUD teaches on the player's first hit only.
2. **Corridors.** The buildings keep out of a strip along each generator's line to its dome (`sim.clearings`).
3. **The view** (`render/domes.js`): one merged ribbon mesh for every line (one draw call), its pulses, flicker, back
   pulse and dark front in its shader from per-line uniforms; each dome's socket in the dome shader; the strain's glow,
   the shimmer on a generator hit, the shatter, the charge flicker and the return. The generator wears the dome's
   colour and pulses with the line (`render/actors.js`). Nothing allocated per frame.
4. **HUD**: the first player hit on a dome in a run: "SHIELDED · DESTROY ITS GENERATOR / OR BREAK IT WITH HEAVY FIRE",
   and the generator's marker (or its edge arrow) blinks. The radar draws a faint line from each live generator to its
   dome. Messages on a break and a return.
5. **Measured**: `tests/tools/domeclear.mjs`, time to break a dome and to clear a district with and without breaking,
   by sector and loadout.

## Tests first

- sim/domes (pure): strain adds and leaks; a burst breaks, the same damage spread past the window does not; back
  after DOME_DOWN; held while occupied; a lost dome never comes back; a break scales with the sector.
- domes (sim): a burst of bolts on a dome breaks it and the next bolt reaches the target; it comes back; the player
  under it holds it; the generator dying drains then drops it, standing or broken; domeHit names owner and generator.
- domeview: the pulse function, the dark front, the back pulse, the charge flicker; the line geometry runs from the
  generator to the socket on the ground.
- radar: a link per live generator; none once it dies.
- hud: the blink on a marker; the message text.
