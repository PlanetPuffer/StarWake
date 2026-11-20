# Physics refresh: impacts and gravity

Date: 2026-11-19. Status: written overnight under the user's "keep building" instruction; the calls below
are mine and are marked as such. Small change: short design.

## Intent

Playtest feedback: "hitting asteroids I just kinda bounce off like a ball", and "when I am near planets
(depending on size), it pulls slightly". A crash should feel like a heavy ship meeting rock: it loses most
of its speed into the surface, scrapes along it, and is knocked off line for a moment. Big bodies should
tug at the ship, more for bigger ones, gently enough that flying near them is a choice, not a trap.

## How it works today

`world.js` `pushOut` puts the ship back on the surface and reflects the closing velocity with restitution
0.4. The heading is untouched, and `flight.js` `stepFlight` then pulls the velocity back onto the nose at
`alignRate` (2.2/s) and the speed back to the throttle target. So the ship springs off and carries on as
if nothing happened: the ball. Bodies (planets, moons, the star) only collide; nothing pulls.

## Approaches

- **Tune restitution down only.** Cheapest, but the ship still snaps back onto its nose in the same frame,
  which is most of what reads as a bounce. Rejected.
- **Impact response plus a knock in the flight model, and size-scaled gravity (chosen).** Contact becomes
  mostly inelastic with friction; a hard hit knocks the ship (a short tumble, and velocity that stays off
  the nose for a moment), scaled by how hard it hit. Each body adds an inverse-square pull whose surface
  strength grows with its radius. Fits the arcade flight model and the AI as they are.
- **Rigid bodies** (mass, inertia, rocks the ship can shove). The most physical, but it fights the arcade
  model, the spatial grid (rocks are static) and the AI's avoidance. A much bigger change. Rejected for now.

## Design (my calls)

Impacts, for rocks, hulks and bodies alike (one `pushOut`):

- Restitution 0.4 → **0.1**: almost no rebound.
- **Severity** = clamp(closing speed / 40, 0, 1). Friction: the speed along the surface drops by
  35% × severity, so a glancing touch slides and a hard hit scrapes.
- **Knock** (closing speed above 2, the existing damage threshold): lasts 0.25 + 0.6 × severity s. While
  it runs the ship has 15% of its grip, easing back to 100% as it ends: the velocity turns onto the nose at
  15% of `alignRate`, so the ship drifts on the line the impact gave it instead of snapping back, and the
  pilot's pitch, yaw and roll work at 15% too, so the tumble below shows even while the aim is held.
- **Tumble**: an angular kick of up to 2.5 rad/s × severity about the axis that turns the nose away from
  the surface, decaying with a 0.25 s time constant (up to about 36° of swing).
- **Engines push along the nose** (found in review): the velocity turns toward the nose by a share of the
  angle between them, not by a lerp of the two directions, which never turned a velocity pointing straight
  back; and speed is only gained as far as the velocity points along the nose, so a head-on bounce does not
  speed up tail-first. Side effect on ordinary flying: in a sustained full-rate turn the velocity lags the
  nose by about 49° instead of 59°, a slightly tighter drift.
- Damage is unchanged.

Gravity, from every planet, moon and the star:

- Surface pull = 0.02 × radius (u/s²): a 500-radius planet pulls 10 at its surface, a 100-radius moon 2.
  Ship acceleration is 40, so every pull can be escaped at any throttle.
- It falls off as (radius / distance)², fading smoothly to nothing between 2 and 3 radii from the centre (body surfaces sit 950–1950 from the
  middle of the sector, so a longer reach would tug across the whole sector).
- It acts on the player and enemies (added to velocity after each flight step, so the flight model turns
  it into drift you steer against). Bolts, missiles, mines, pickups and the drone ignore it: they are fast
  or short-lived, and their tuning assumes straight lines.

## Non-goals

Moving or shoving rocks; mass per ship; orbits; gravity on projectiles; HUD for gravity.

## Tests

- A head-on crash keeps at most 11% of its closing speed; a knock stays off the nose for the first 0.2 s and
  is back on it within 3 s; the nose turns away from the surface, visibly even while the pilot holds the aim.
- After a head-on bounce the ship never speeds up tail-first, and flies on its nose again within 3 s.
- A crash scrapes off more speed along the surface the harder it hits; a knock and its tumble run out to 0.
- A glancing touch (closing speed under 2) slides with no knock.
- `gravityAt`: points at the body, inverse-square, scales with radius, zero past 3 radii, sums bodies.
- In a sim: a ship (and an enemy) flying past a planet is pulled toward it; one at the surface at full throttle away
  still climbs out. Existing crash, AI-avoidance and survival tests keep passing.
