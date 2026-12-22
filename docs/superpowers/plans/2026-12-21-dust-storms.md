# The wall of dust and the tornado (plan)

Spec: `docs/superpowers/specs/2026-12-21-surface-look-design.md` §3 to §7 build 2, and "Decided by the owner". Branch
`dust-storms`. Tier: full.

1. **The rule** (`src/sim/hazards.js`): a desert plans two walls (`storms`: a lobed oval across its heading, a level
   top, a domed shoulder) and two tornadoes. `stormGap` gives how far a point is outside a wall; `inStorm` is its sign,
   and the fog and the drawing use the same measure. A wall at the arena's edge goes back the way it came.
2. **The tornado is a spout**: `h.spouts` on a desert as on an ocean, each with its `funnel` (`SPOUT` or `TORNADO`: size,
   profile, lean), stepped, touched and hurting through the one code path. Its open ground is flat sand clear of mesas,
   the clearings and the walls; a wall turns back from a tornado too, so neither ever crosses the other.
3. **The drawing** (`src/render/storm.js`): both as soft bodies marched in the fragment shader inside a plain hull (one
   draw each), the shape written in scalar GLSL that a test runs as JavaScript against the rule; noise baked once at 16
   bits and a ground-height map, at load, deserts only. Fog, sky (`surface.js`), puffs and near-fade by depth into the edge.
4. **Look**: shot scenario `storms` (open sand, a mesa, entry, inside, two at once, the tornado near and far; High and
   Low), read, tuned; the GPU cost measured against §6.
5. **Finish**: the docs (how to play, spec Built, roadmap, checklist, fragment), a fresh review, the full suite, the PR.
