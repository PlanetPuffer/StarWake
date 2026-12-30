# The Breaking Shore, second half: its fights

Spec: `docs/superpowers/specs/2026-12-29-rogue-sector-design.md`, section 6. The place is built (`2026-12-30-rogue-shore.md`).

1. **The yards** (`src/gen/shore.js`): two or three whole hulls, each with four mounts along its back and, on the bare sand before its bow,
   **the ship's own reactor**, dragged out and set running to feed the guns, a cable from it up to them. It is the one thing to break:
   big, lit, on the ground, open from inland and to both sides, and over the hull's back from the sea. The ordinary sites, their black
   links and the camps go.
2. **The fight** (`src/sim/yards.js`): the reactors are the surface's targets (`role: reactor`), as tough and as well paid together as an
   ordinary surface's. The guns are the ground guns there are, in one navy's paint a yard, on rogue mounts, dealt by sector; they may be shot
   off or left. The reactor gone, they go dead one after another. Each sees past no hull, and goes for you or a wingman as ground guns do.
3. **The waves** (`src/sim/shorewaves.js`): what the rogues fly, along the row from either end, over the backs or over the water, and out
   of the open hull's mouths; each starts out of sight or far off, flies its way in at speed and fights once near. With one yard left, one
   wave more, for whoever is over the sea.
4. **Getting about** (`src/sim/greatguide.js`): why a gunboat stands still against a plate, in the space and here; a way round for a ship
   whose way to its mark is shut. `amongwrecks.mjs` measures both places.
5. **Drawn:** mounts, cables and what is left of a broken yard are kinds of the shore's own, there from the first frame and shown as they come
   to be; the reactor by the ship kit. Smoke from the reactor's wreck.
6. **Words:** HUD, comms, radar, encyclopaedia.
7. One yard looked at, review, then `surfacefight` beside desert and ice in sectors 5, 8, 12; `gpuframe`, `planetload`, `simtrace`.
