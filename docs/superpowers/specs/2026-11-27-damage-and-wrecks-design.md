# Damage states and breaking wrecks

Two owner-approved detail features. A ship should look hurt when it is hurt, and a destroyed hull should break into
pieces of itself; big wrecks stay as cover for a while.

## 1. Damage states (PR 1)

### States

A ship's damage state is a pure function of its hull share, `hull / hullMax`, read from the sim each frame. Nothing is
written back to the sim, so the sim stays deterministic.

| State     | Hull share | Look                                                                                   |
|-----------|------------|----------------------------------------------------------------------------------------|
| intact    | over 50%   | as built                                                                               |
| smoking   | 50% or less | a thin grey trail of smoke from one wound                                             |
| burning   | 25% or less | darker smoke, flickering flame venting, sparks, an occasional small pop; two wounds  |
| critical  | 10% or less | heavy black smoke, bigger flames, more pops, loose hull panels; three wounds         |

The thresholds are inclusive. The encounters show floors its ships at 25% (`sim/show.js` `FLOOR`), so its mini-fight
shows every state up to burning.

It covers every drawn ship with a hull: the player, enemies, elites, aces, wingmen, the freighter, bosses and each boss
part, all by their own hull. A ship that is hidden (a cloaked player, a veiled veilwing, a mimic lying as a rock) or
still arriving from hyperspace shows nothing, so the damage never gives it away.

### Wounds

Each ship gets fixed wound points on its hull, chosen once from its own plan's parts (not glow parts), drawn from an
rng seeded by the ship's id so a ship always smokes from the same places. A state opens its count of wounds: one,
two, three; a ship of radius 15 or more (the bosses) has twice as many, so a command ship burns along its length.

Each wound emits at fixed rates per second through carried accumulators (not a dice roll per frame), so the look
does not depend on the frame rate. The puffs are left in the world where they are laid, so a moving ship draws a
trail. Sizes scale with the ship's radius, clamped so a fighter's puff is not lost and a boss's is not a wall.

The player's ship sits right in front of the chase camera, in its own trail: its puffs are capped small and short so
they never cover the view.

### Bounds and cost

Everything is drawn by the existing pooled particle buffers in `render/effects.js` (smoke and light) plus one new
pooled `InstancedMesh` of loose panels (48 at most, one draw call, one material that exists from the start). Damage
effects stand aside when either particle pool is over 70% full, so a fight's explosions always find room. No new
render pass, nothing allocated per frame.

### Boss phase marks

When a boss enters a new phase (`bossPhase` event), it sheds a burst of armour panels and sparks from its wounds (a creature bleeds a gout of ichor instead). A boss not yet seen (still jumping in, hidden or cloaked) sheds nothing: the show stages a boss straight into a phase while it arrives.

## 2. Breaking wrecks (PR 2)

### The cut

A destroyed ship splits into chunks of its own model. The sim picks the cut: `count` seed points in the ship's own
frame, spaced along the longest axis of the plan's extent and jittered sideways, from the sim's own `wrecks` rng
fork (so it shifts no other draw). Each cell is everything nearer its seed than any other.

- the view cuts the ship's drawn mesh by the cells, triangle by triangle (each triangle goes to the seed nearest its
  centroid), so every chunk is literally a piece of that ship's hull, with its own geometry and colours;
- the sim measures each cell from the plan's parts (their centres and box corners): its centre and its reach.

Chunks per wreck: 3 for a small ship, 4 for a big one, 6 for a boss.

### Small and big

A wreck's class goes by its kind of ship, never the one ship's own size, so every ship of a kind breaks alike (a
strafer, sized 3–4.5, would otherwise sometimes leave hulks and sometimes not). A wreck is big when its kind is never
smaller than radius 4 (missile frigates 4–5, gunboats 5–6, mimics, the hostile satellites, the freighter), and a boss's
(the carrier, dreadnought, leviathan, ringfort, ironmaw and ovarch) is capital, whatever its size. Either only in space (not on
a surface), never a boss's part (a boss's parts break with it, as visual chunks) and never the player.

- **Small wrecks** are visual only. Chunks fly off with the ship's momentum plus an outward kick, tumble, trail smoke
  and throw embers as they tear away, and shrink away after 2.5–3.5 s. On a surface they fall to the ground and scrape
  to a stop there. A creature's chunks are flesh: unscorched, bleeding ichor in place of smoke, and no embers.
- **Big wrecks** keep their largest cells as sim hulks: 2 for a frigate-class wreck, 3 for a boss. Each is one
  unbreakable sphere (`hp: Infinity`, the existing hulk rule) in the obstacle grid, at the cell's centre and 0.8 of its
  reach, so bolts, beams, missiles and ships meet it exactly as they meet a field hulk: real cover, and a crash if
  flown into. It drifts with half the ship's momentum plus a small outward kick, slowing with drag, for 20 s
  (frigate-class) or 40 s (boss), then shrinks away over its last 2 s, its sphere shrinking with it. The view draws its
  chunk at the sim's sphere, scaled by it. The other cells are visual chunks.
- A hulk is never born overlapping a living ship (the player, a wingman, the freighter, another enemy), which would
  crash into it at once: that cell stays visual. A boss's own parts, which go down with it, don't count.

### Bounds

- The sim keeps at most 12 wreck hulks; a new one past that starts the oldest fading.
- The view keeps at most 32 visual chunks; a new one past that retires the oldest at once.
- All chunks share one vertex-coloured material (the hull's colours, scorched darker), made with the view so it
  compiles once; a chunk is one mesh, one draw call.

### Events

`explode` gains a `wreck` field for a ship's own blast (not a boss's extra hull blasts or a structure's):
`{ quaternion, velocity, cells: [{ seed, center, hulk }] }`, the cell points in the ship's frame and `hulk` the sim
sphere or null. The view cuts the mesh before the `despawn` that follows takes it away.

Needlefins are drawn together as one instanced swarm and are smaller than a chunk would read: they only burst.

## Tests

- the damage state by hull share at and either side of each threshold;
- the particle pools and the panel pool stay bounded under a storm of damaged ships;
- the chunks come from the ship's own parts (every chunk triangle is a triangle of the ship's mesh, and together they
  are all of it);
- a big wreck spawns sim hulks that stop a bolt and push a ship out; a small one spawns none;
- the wreck hulk pool stays bounded, and fades and goes;
- determinism: two sims with the same seed break the same way, and wrecks shift no other draw.
