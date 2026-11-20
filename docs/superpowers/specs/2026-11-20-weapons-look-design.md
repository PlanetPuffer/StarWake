# Look refresh, the weapons: bolts, hits, missiles and explosions to match the new ships

Date: 2026-11-20. Status: built overnight under the user's "keep building" instruction, as the step after
the ships (PR #11) on the roadmap. The direction is the user's: the ships and weapons "look basic", and the
look refresh should make the weapons match the new ships. The calls below are mine.

## Intent

The ships now look built and flown; the weapons still look like coloured sticks and orange dots. Weapon fire
is what the player watches most, so it should read clearly (whose shot, which gun, did it hit, did a shield
take it) and feel weighty, without costing frame time: the user reports frame spikes when shooting and
firing locked missiles, so this step must not add any, and should remove the one cause found.

## How it works today

- `src/render/effects.js`: one pooled additive `Points` buffer (3000 particles) for explosions, sparks and
  puffs; bolts are one `InstancedMesh` of flat-coloured six-sided sticks, scaled per kind (bolt, pellet,
  slug), cyan for yours, orange for theirs, violet slugs.
- `src/render/ordnance.js`: missiles are flat cones, flak shells icosahedra, mines octahedra (all instanced);
  missiles and shells drop one trail particle **per frame** (so twice as many at 120 Hz as at 60 Hz); lance
  beams are a core and glow tube that shrink; bursts and EMPs grow rings.
- No muzzle flash; a hit is ten sparks; a shield hit looks like a hull hit in blue.
- **Shaders compile on first use.** An instanced mesh with no instances is not drawn, so its shader compiles
  the first time something appears, and again when it first gets per-instance colours. Measured on the bench:
  the first enemy volley compiled two new shader programs mid-fight (29 → 31). On Windows (ANGLE) a compile
  can take tens to hundreds of milliseconds: a likely cause of the reported spikes. Effects also allocate a
  `Color` per spark burst and per debris burst.

## Approaches

- **Tune today's pieces** (brighter colours, more particles). Cheap, but sticks stay sticks, and more
  particles is more cost.
- **Per-weapon meshes and shaders** (a custom shader per weapon). The best single look, but many programs to
  compile and keep, which works against the spike problem.
- **Layered effects from a few shared parts (chosen).** Every effect is built from a handful of pooled,
  shared pieces: a two-layer bolt (hot core in a tapered glow), the additive spark buffer, a new smoke buffer
  (normal blending, so smoke and debris can be dark), a shield-bubble pool, a muzzle-flash pool and the
  existing rings. Few programs, all compiled when the view is built; budgets fixed by the pools.

## Design (my calls)

Bolts and shots:

- A bolt is a white-hot core inside a coloured glow that tapers to nothing at the tail, so it reads as a
  streak of light moving head first. Pulse bolts cyan (yours) or orange-red (theirs); scatter pellets short
  and hot; rail slugs long and violet with a fading wake left behind them.
- A muzzle flash on every shot: a small star of light at the gun, about 70 ms, that rides with the ship.

Hits:

- Hull hit: a white flash, orange sparks and a puff of dark smoke.
- Shield hit: the shield shows itself, a bubble round the ship that flashes brightest where the shot struck
  and fades in about a third of a second, with blue sparks.
- A shot stopped by a rock: a puff of dust and a few sparks.

Missiles and shells:

- A missile is a small built shape (body, nose, four fins, a glowing tail) trailing smoke that lingers about
  a second and spreads, over a short hot flame. Flak shells are hot tracers with a short trail.
- Trails are laid by distance travelled, not per frame, so they look the same at any frame rate and cost no
  more at high frame rates.

Explosions:

- A flash; a fireball whose particles cool from white through yellow, orange and red to dark; sparks;
  smoke that hangs about two seconds; dark debris shards; and, for ships, a shockwave ring sized to the ship.
- Lance beams flicker, with a flare where they leave the ship and sparks where they strike.

Cost and the spike:

- **Every effect material is created when the view is built and compiled there** (`renderer.compile`), with
  per-instance colour buffers made up front so no mesh switches shader on its first bolt. Nothing compiles
  mid-fight.
- No allocation per event (shared colours). Particle pools are fixed: 3000 additive, 1500 smoke; one
  explosion adds at most 160 additive particles and 40 smoke; when a pool is full new particles are dropped,
  never grown.

## Non-goals

New weapons, gameplay or sim changes, sound, the HUD. Damage decals on hulls and ships breaking apart are a
later step.

## Tests

- The fireball ramp cools: brightest at the start of life, dark at the end, never brightening as it cools.
- Trails laid by distance: the same flight in one step or in ten lays the same number of puffs.
- Pools: a storm of explosions, hits and trails never exceeds either pool and never throws; a big explosion
  uses more particles than a small one and uses smoke.
- A shield flash rides with its ship's mesh and is gone after its life; a muzzle flash rides with its ship.
- Bolts draw one core and one glow per live projectile.
- Every instanced effect mesh has its per-instance colour buffer from the start.
- Disposing the effects and ordnance views removes everything they added to the scene.
- In the browser: after the view is built, the first volley, hit, missile, beam and explosion compile no new
  shader programs.
