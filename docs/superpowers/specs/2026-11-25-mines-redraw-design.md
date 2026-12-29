# Mines redrawn: a dark horned mine, never a drop

Designed 2026-11-25. **The redraw itself is the owner's request** (the backlog's owner requests, pre-approved); the
look is the designer's call. Each choice is marked *(Owner)* or *(My call)*. One PR.

## Intent

The owner's words: mines "look too close to perks to pickup". Every mine — a minelayer's, a mortar's or a tender's,
the player's own and the wing's — must never read as a pickup, a perk or a drop at a glance, in play or on the radar.
*(Owner)*

**What the code draws today** (read in `src/render/ordnance.js`, `src/render/pickups.js`, `src/ui/radarmodel.js`,
`src/ui/radar.js`, `src/render/show.js`):

- **A drop** (`render/pickups.js`): an `OctahedronGeometry(1.3)` gem, unlit and fully bright in its kind's colour
  (hull green `#6dff9a`, credits gold `#ffd25a`, consumable violet `#b48cff`), inside an additive halo of the same
  gem at 1.9×. It bobs 0.4 up and down, spins on two axes (0.7 and 1.9 rad/s), and blinks its opacity smoothly at
  4 Hz through its last 4 s.
- **A mine** (`render/ordnance.js`): an `OctahedronGeometry(1.4)` — the drop's own shape at nearly its size — unlit
  and fully bright in its owner's colour (enemy red, player teal, wing azure), turning about z at 1.5 rad/s, shrunk
  to 0.8 while arming and pulsing its scale smoothly once armed. Same silhouette, same glow, similar motion: the
  owner's complaint is exact.
- **The radar** draws drops as a `plus` in their kind's colour and leaves mines off (the radar design's non-goal,
  pending this redraw).
- **The encounters show** draws its actors with the game's own `createActors`, so its mines are the game's: there
  is no separate entry to change.

## Looks considered

1. **A horned sea mine** — a dark faceted ball with six horns, their tips lit in the owner's colour. Spiky outline
   against the drop's smooth diamond; dark body against the drop's full glow; no halo. The shape everyone already
   reads as "explodes if touched".
2. **A proximity disc** — a flat saucer with a lit rim, spinning flat. Distinct from a gem, but a lit ring is what
   bursts, EMP pulses, shockwaves and the jelly's shell already draw, and edge-on it is a line.
3. **A caltrop star** — a stellated, all-spikes shape, fully lit. Spiky, but fully lit in a bright colour it is
   still a glowing jewel, just a pointier one.

**The pick: the horned sea mine.** *(My call)* It is the only one that changes all three cues the drop relies on at
once — silhouette (spikes, not facets), brightness (a dark body with lit tips, not a solid glow with a halo) and
motion (below) — and it borrows nothing another effect already uses.

## The look

- **Shape** *(My call)*: a flat-shaded icosahedron body (radius 0.9) with six horns along ±x, ±y, ±z, open cones
  reaching 1.9 from the centre, their open roots wholly inside the body. One merged geometry of 150 vertices (no
  normals: it is unlit), so it stays one instanced mesh with one draw call and no extra pass, as now.
- **Colour** *(My call)*: the geometry carries vertex colours that the instance's owner colour multiplies: the body
  facets 0.12–0.26 (a dark, shaded hull in the owner's hue, below the bloom threshold even armed), each horn running
  from that to 1.0 at its tip, so only the tips glow. No additive shell. The owner colours stay as they are (enemy
  red, player teal, wing azure: the colours the wing and beam looks already key on), each at least 30° of hue from
  every drop colour.
- **Motion** *(My call)*: no bob, no scale pulse. A mine turns slowly (0.6 rad/s) about a tilted axis of its own, so
  its horns roll rather than spin. Arming, its tips glow steady and dim (the arming colour). Armed, they flash like a
  beacon: full for the first 0.15 s of every 0.9 s, at 35% between — a short, hard flash, where a drop's blink is an
  even, smooth fade and only near its end.
- **The radar** *(My call)*: mines stay off. The radar design's other reason still holds — a ringfort keeps 12 or
  more live and a mortar or tender 6 to 8, and a field of mine blips would push what hunts you out of the 48-blip
  cap — and a mine is a short-range hazard you see in the scene. Off the radar, a mine cannot read as a drop there. The backlog's
  "then decide whether they belong on it" is decided with this PR.

## Non-goals

- Mine behaviour, sizes in the sim, damage, sounds. Only the drawing changes.
- The drops' own look. They keep theirs; the mine moves away from it.

## Build plan

1. Tests first (`tests/mines-look.test.js`) for the checks below.
2. `render/ordnance.js`: `mineGeometry()` (the merged, vertex-coloured mesh) and `mineFlash(time, index)` (the beacon),
   exported; the `mine` instanced mesh takes them with `vertexColors`, and `sync` drops the bob-like scale pulse for
   the slow tilted roll and the flash. `MINE_LOOKS` stays the owner table.
3. `docs/backlog.md`: the owner request and the radar's "decide whether they belong on it" lines go; CHANGELOG entry.
4. One browser check of a mine beside a drop.

## Testing

Pure checks in node: the mine geometry's horn tips are its furthest and brightest points and its body is dark;
its outline is spiky where the drop's octahedron is not (its tips reach twice as far as any other vertex); each
horn's open root sits inside the body, so no slit shows; the beacon flash's duty and the arming glow; each owner's mine hue away from every drop hue; and the ordnance view still builds one `mine` mesh
with normal (not additive) blending, placed at the mine's own position (no bob). One browser check of a mine beside
a drop.

## Redrawn again (space-small, December 2026)

The owner picked mine B of `docs/mockups/space-wrecks/minesgate.jpg`: `src/render/mine.js`, ten blades round a banded heart.
Every mine wears it: the minelayer's, the mortar's, the tender's, the courier's, a carrier's keel mines and the Ghost's (all one drawing, an
enemy's), and, dark with lit tips as before, yours and the wing's, so there is one shape to learn and the colours say whose. A
Bloom pilot's spore pods, the Starwake's stars and an ovarch's eggs are not mines and keep their own looks. An enemy's is drawn
larger past 110 off, 1.8 times at 200 and 2.2 at most (4.2 out, well inside its fuse of 12); the red climbs its blades by
`heat`: asleep, awake (it has a target), and within 2.2 fuses of it, about to blow.
