# The radar: what is round you, at a glance

Designed 2026-11-24, from the owner's review of the in-play HUD. **Approved by the owner on 2026-11-24.** Each
choice is marked *(Owner)* when the owner made it and *(My call)* when the designer did; the designer's calls were
approved with the document. One small PR.

## Intent

The owner's words: "Can we also have a radar? Of missiles, enemies/creatures, bosses, dropped items? The color can be
based on their flame?"

The same review asked for two other HUD changes, each in its own work: the missile warning lasting until impact (its
own session, "HUD: missile warning through the flight"), and mines redrawn so they no longer look like pickups (in the
backlog). *(Owner)*

**What the HUD does today** (`src/ui/hud.js`, `src/index.template.html`):
- **Off-screen things get edge arrows.** One arrow per enemy that flies on its own, out to `ARROW_RANGE` (800), at any
  range for a barbshell, and every enemy while a scanner pulse runs. The gate, the descent planet, each objective
  target, a bounty's ace and an enemy locking you get their own markers and arrows. An arrow says which way to turn
  but not how far or what is behind it, and drops and missiles have none.
- **Missiles:** an enemy missile's launch shows `INCOMING MISSILE` for 1.5 s (`main.js`, on the `missile` event), and
  nothing after it. The other session makes that warning last until impact.
- **The layout:** the status lines top left, the score, combo and FPS (and the frame probe's line) top right, the boss
  bar top centre, the gauges bottom left (`.gauges`, three rows, `min(300px, 40vw)` wide), and the bay bottom right
  (consumables and modules above the secondaries, rising with the slots). Centre messages sit at `24vh`, the lock
  notice at 112 px, the lock warning and the steer hint just under the reticle.
- **Drawing:** one full-screen SVG overlay (`.hud-svg`) of preallocated, pooled elements, moved each frame by
  attribute writes; HTML elements for the panels. Nothing is created per frame.

**Where the colours live today:**
- **A ship's flame:** every ship carries `palette.glow` (`src/gen/palettes.js`), the colour of its engine glow and
  exhaust (`src/render/ships.js`). An enemy role with a type colour wears it (`TYPE_COLORS` by `TYPE_GROUP`: red for
  bolt shooters, amber for contact, orange for missiles and mines, gold for bosses and so on), so the flame already
  says what the enemy does. A role with none keeps its faction palette's glow.
- **A missile's flame:** `FLAME` in `src/render/ordnance.js`, the hot puff along its trail. Every missile wears it,
  either side's.
- **A drop's colour:** `COLORS` in `src/render/pickups.js`, by kind: green hull patches, gold credit chips, violet
  consumables (one colour for every consumable).

## Goals

1. **A radar of missiles, enemies and creatures, bosses and dropped items.** *(Owner)*
2. **Each blip in its flame's colour**, so the radar reads like the field. *(Owner)*
3. **A flat disc**, your ship at the centre, forward up, turning as you turn. *(Owner)*
4. **A missile homing on you stands out from everything else on it.** *(My call)*
5. **Cheap:** a capped number of pooled blips, bounded work each frame. *(My call)*

## Non-goals

- **A toggle key, a zoom or range steps.** The radar is always on, at one range. *(My call)*
- **Terrain, rocks, hazards, the gate or the planet.** They have markers of their own, or are scenery. *(My call)*
- **Mines, flak and eggs.** The owner asked for missiles; mines get their redraw in the backlog, and a field of mines
  would crowd out what is hunting you. *(My call)*
- **The edge arrows and markers.** They stay as they are; the radar adds to them. *(My call)*

## Anti-goals: failures even if everything works

- **A radar that covers the fight.** It sits in a corner clear of the panels and messages, at every window size.
- **A radar that shows what the game hides.** A veiled veilwing or a dormant mimic must not give itself away on it.
- **A radar that costs frames.** No allocation per frame and no unbounded DOM work, however full the field.
- **A blip that lies about its colour.** The colour comes from the same place the scene's flame does, not a copy.

## Constraints

- **Three.js 0.170, ES modules, esbuild, `node --test`.** The radar's model is a pure function under `node --test`,
  with no DOM; the drawing is apart from it.
- **The sim is deterministic,** and the radar only reads it.
- **The missile warning:** the other session adds to `hud.js` a way to find the enemy missiles homing on the player.
  The radar uses that for its red blip, not a second copy.
- **A CHANGELOG `[Unreleased]` entry** under Added. **Semver:** a **minor** bump (a new, backward-compatible feature).

## Approaches

- **A. A flat disc, picked.** *(Owner)* Everything is laid flat onto your ship's own plane, forward up; a blip well
  above or below you carries a small up or down tick. It reads at a glance, costs one element a blip, and its
  question ("which way do I turn?") is the one the fight asks.
- B. A tilted disc with height stalks: the disc drawn in perspective, each blip on a stalk up or down from it. It
  shows height better, but it reads more slowly, it is about twice the elements, and at the HUD's small sizes the
  stalks and the tilt crowd each other. The tick keeps the part of height that matters: whether to pull up or down.

## The design

### The disc *(Owner: flat, centred, forward up; My call: the rest)*

- **Your ship** is a small chevron at the centre, pointing up. The disc turns with you: each thing's offset is taken
  into your ship's frame (its drawn pose, `view.poseOf`), and laid on your plane: right is right, forward is up.
- **The scale is linear,** the rim at the range; a faint ring at half the range.
- **The range is 800** *(My call)*: the edge arrows' `ARROW_RANGE`, and the furthest any enemy acts from (a hive's
  `HIVE_REACH` 800, a mortar's 700, a frigate's and a battery's 600). In or out is by true distance, so a thing
  past the range straight above is out, and anything in range lands inside the disc.
- **Beyond the range,** the boss and a missile homing on you sit pinned on the rim in their direction, faded.
  Everything else drops off. *(My call)*
- **The height tick** *(My call)*: a blip more than 20° above or below your plane, and more than 25 units off it
  (so a thing beside you does not flicker), carries a small tick on its up or down side.

### What shows, and how *(Owner: the kinds and the colours; My call: the shapes)*

| Thing | Shape | Colour |
|---|---|---|
| An enemy or creature that flies | a dot | its `palette.glow` |
| An elite or an ace (it has a kit) | a dot in a ring | its `palette.glow` |
| A ground target (`grounded`: an objective or a gun) | a small square | its `palette.glow` |
| The boss | one large diamond; its parts are left off (`mount`) | its `palette.glow` (gold) |
| A missile homing on you | a small blip, blinking | the HUD's danger red |
| Any other missile (yours, or one lured by a flare) | a small dot | the missile `FLAME` |
| A drop: hull patch, credit chip, consumable | a + | its kind's pickup colour |

- **Hidden things** *(My call)*: an enemy that is `hidden` (a veiled veilwing, a dormant mimic) stays off,
  unless a scanner pulse runs (`sim.scan > 0`); then it shows hollow, as the scan's own marks are
  dashed.
- **Wingmen** in the ally colour once allies land *(My call)*. The allies are not in the game yet, so this build
  draws none; the drone keeps station beside you, where it would sit on your own chevron, so it stays off too.
- **Nothing shows while your ship is destroyed,** as the HUD's markers do not.

### The cap and the order *(My call)*

- **At most 48 blips.** The field holds 8 fliers, two shoals' fins and a hostile satellite, a surface's ground
  targets and guns, 12 drops and the missiles in flight; 48 holds every ship and drop in a full fight with room
  for missiles.
- **Filled by what matters most,** so the cap cuts from the least: the boss, then missiles homing on you, then every
  other ship, then drops, then other missiles. Within each, the sim's own order, so there is no sort.
- **Drawn the other way round,** so the boss and the red blips are on top of what they overlap.

### Placement *(My call)*

- **Bottom left, above the gauges,** in the gauges' column so it rises with them. The top corners hold the status
  lines and the score with the frame probe's line; the bottom right holds the bay, which grows with the secondary
  slots; the centre messages and the notices are in the middle band.
- **Its size** is `clamp(96px, 20vh, 140px)`: at a short window (360 px tall) it tops out about 200 px from the
  bottom, under the status lines and the centre message.
- **Always on in flight, with no toggle key.** It is hidden outside play as the overlay is (`data-mode` not
  `playing`), so it never sits over the pause screen or the dock.

### The cost *(My call)*

- **The drawing:** one small SVG of its own, its disc drawn once, and a pool of 48 `path` elements, one per blip.
  Each frame writes a blip's transform; its shape, colour and classes are written only when they change. Unused
  slots are hidden.
- **The model** fills a preallocated list in place: no allocation per frame. Its work is one pass over the enemies,
  the drops and the active ordnance.

## Delivery

One PR, test-first:

1. **The model,** `src/ui/radarmodel.js`: `radarBlips(sim, me, homing, out)` fills `out` with the frame's blips
   (position on the disc, shape, colour, tick, pinned, hollow) and returns how many. Tests in `tests/radar.test.js`
   for every row of the table, the projection and the turn, the range, pinning, the tick, hidden things and the
   scan, the cap and its order.
2. **The drawing,** `src/ui/radar.js`, called from the HUD's update; its CSS in `src/index.template.html`. The flame
   and pickup colours exported from where the scene draws them.
3. **The red blip** from the missile-warning session's finder, once it has merged.
4. CHANGELOG, a browser check, and the review's deferred minors in `docs/backlog.md` under "Radar".

## Left to the builder

- The exact blip sizes, the disc's look and the fade.
- Whether the colours pass as numbers or CSS strings between the model and the drawing.
- The tick's angle and floor, if 20° and 25 units read wrong in play.

## Built

- **The red blip** is the missile warning's own list: `radarBlips` takes `incomingMissiles(sim)` (`hud.js`, built on
  the sim's `ordnance.homingOn`), soonest first, so the radar and the MISSILE warning always agree on what is
  homing on you.
- **The colours** pass as hex numbers. `MISSILE_FLAME` and `PICKUP_COLORS` are now exported from
  `render/ordnance.js` and `render/pickups.js`, the scene's own constants; `getHex` gives their sRGB value, so the
  missile flame (linear 1, 0.6, 0.3) is `#ffcb95` on the radar, as the scene shows it.
- **The blips are bigger than first drawn** (a dot 4.5 units in the disc's 200-unit box, the boss's diamond 11):
  at 800 × 600 the radar is 120 px across, and the first sizes were about 2 px.
- **Placement, checked at 800 × 600:** clear of the status lines, the score and probe, the bay and the centre
  messages. The left-edge arrows run 40 px in from the edge, so one pointing low on the left passes under the disc,
  as it already passes under the gauges; the disc's fill is see-through, so it still shows.
- **The cost, measured in play** with a temporary timer round the radar's update: about 0.03 ms a frame with 10
  blips and 0.07 ms with 22. The pane's FPS could not be compared fairly: the browser pane was hidden, so the app
  throttled its frames (6–25 FPS with and without the radar alike). The probe's scene time, which holds the HUD,
  stayed under 1 ms.
- **From the review** (a fresh reviewer read the branch against this document):
  - **Each blip keeps its own path.** The list's blip `j` is always drawn by the same path (the first blips the
    last paths, on top), so blips that come and go after it (a missile fired, a drop gone) rewrite nothing before
    them, and the red blip's blink is not restarted by them. As first built, every path took a new blip whenever the count changed.
  - **Past the range, a pinned blip lies where it is on your plane, held in at the rim**, not always on the rim.
    "On the rim in their direction" swung a boss far overhead round the rim as its small sideways offset turned;
    now it stays near the centre, and a pinned thing beyond the range on your plane is on the rim as designed.
  - **"No allocation per frame" is true of the blips and the DOM,** not of everything: the model makes two small
    closures a call, as the sim's and the scene's `forEachActive` loops do, and each shown blip's transform is a
    new string.
  - **The size is `clamp(80px, min(20vh, 36vw), 140px)`**, not `clamp(96px, 20vh, 140px)`: the width term keeps
    it clear of the bay on a narrow window, and the smaller floor keeps it clear of the centre message on a short
    one. Measured at 480 × 360 with a planet sector's arrival line and an elite wave's note: at 96 px its third
    line overlapped the radar's top by 3 px; at 80 px the radar starts at 183, clear of it. A salvage field's note
    is longer still: its fourth line ends at 199, inside the radar's box but only grazing the disc's rim.
- **Wingmen, once allies landed:** the allies' first part (wingmen and the beacon) merged while this was in review,
  so the radar draws them as the design says: each live wingman a dot in its flame, which is the ally colour
  (`ALLY_COLOR`, its palette's glow), after the enemy ships and before the drops. The Wingman drone module's drone
  is not a wingman (`sim.drone`, not `sim.wing`) and stays off, as designed.
- **The wing's roster now tops the left column.** It sat at the left edge, centred on the screen's height, and below
  about 450 px of height a full wing's roster overlapped the radar (by 32 px at 480 × 360, 6 px at 820 × 420). The
  allies design fixes the roster only "at the left edge" and leaves its placement to its builder, so it now stacks
  above the radar in the gauges' column (roster, radar, gauges, from the top) and the three can never overlap. At
  1024 × 768 it sits just above the radar (447–517) instead of centred (349–419). In play a wing is two (a
  beacon's, and one at a time); at 480 × 360 the column then starts at 137, clear of the status block. Four
  (`MAX_WING`, only through the debug `Shift+B` today) reach 99 px, over the calls line (91–106) when it shows.
  On a short window the roster sits under the centre message's lower lines while one shows (at 480 × 360, two
  lines of an arrival message), as it did where it was before.
