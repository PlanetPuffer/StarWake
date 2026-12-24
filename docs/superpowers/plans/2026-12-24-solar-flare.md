# The solar flare (space events design §2 and §6, PR 2)

- `src/sim/spaceevents.js`: the draw (its own stream), the course, who burns, the line. `world.js` draws it for a sector
  with nothing else going on, steps it and says its line; `sim.space` is what everyone else reads.
- `ai.js`: everyone steers off its course from the moment it shows, unless who they are after is in it.
- `src/render/spaceevents.js`: the river, its streaks, flame off who burns, and your shield's shimmer. Built with the
  sector, compiled before it is on screen.
- `src/ui/radarmodel.js`, `radar.js`: its band, true to size. `messages.js`: its line is never the one dropped.
- `audio.js` `setFlare`: the hiss, held while you burn.
- `Tab+P` brings one now. `tests/tools/spaceevents.mjs`: what it costs and how often it comes; `gpuframe`'s `flare` and
  `noflare`; `npm run shot -- flare`.
- Tests first: `tests/spaceevents.test.js`, `tests/spaceeventview.test.js`, and its lines in the radar's, the messages'
  and the sound's.
