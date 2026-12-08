# Ground sites, PR 3: the six layouts

Spec: `docs/superpowers/specs/2026-12-07-ground-sites-design.md`, §2 (and §4's linkage for the shield network).
Branch `site-layouts`.

## What changes

1. **Layouts by biome** (`gen/sites.js` `LAYOUTS`): fortified base (rocky, ice, desert, lava), ridge battery (rocky,
   ice, desert, alien), canyon run (rocky, desert, lava, alien), spread outpost (every open-ground biome), shield
   network (rocky, ice, desert; a city's districts too) and island or shelf outposts (ocean, lava). The alien world's
   sites are nests in the ridge, canyon and spread shapes (spires for masts and bunkers, pods for tanks, root-veins
   for links). Each surface shuffles its biome's layouts from its own stream and takes them in turn, a used one only
   when no unused one fits; an old open circle (a camp, or a nest) only when none fits at all.
2. **Built on the ground as it is.** No single levelled pad: each layout finds its feature (a ridge or cliff edge, a
   canyon floor, gentle ground for emplacements, islands or shelves by the liquid) and levels only small pads for what
   stands on it (`site.pads`). A fortified base keeps a courtyard pad, its walls on an irregular outline with a gate
   toward its approach, bunkers by the gate, its targets off centre.
3. **Targets open.** Each target has its own `approach`, a way it can be shot along (the line clear of the ground) with
   nothing else of its site in a 35° wedge out to 130; and it can always be shot from above.
4. **Counts unchanged.** The roles are dealt as before (two sites up to four, else three, at most three a site); each
   layout plans room for three. Guards as before by sector (flak, then the extras from their own stream, so they never
   displace the rest), standing where the layout puts them.
5. **Shield network.** A pad with the targets under a dome, powered by 2–3 relays 120–260 outside it on pads of their
   own (generators, optional: not in the objective, but marked on the HUD while they power a dome). A city may make one
   district a network: its generator plus one or two relays on rooftops (stands), from its own stream.
6. **Domes carry a list of sources** (`sim/domes.js`): `sources: [{ id, from, path, lost, fall }]`. Each source's line
   drains on its own; the dome dims a step per lost source and falls with the last; it comes back from a break while any
   stands. Events carry `sources` (the live ids). The view draws a line, a socket (up to 3 a dome) and a radar link per
   source; a rooftop relay's line runs over the roof, down its side and along the street.
7. **Links** (`render/sites.js`): a spread outpost's emplacements are joined by trenches, roads or pipes (root-veins on
   the alien world), one merged mesh for the surface; the props and buildings keep off them and off the lines.
8. **Fixes found on the way:** `main.js` lets `domeDown` fall through into `objectiveDone` (a missing `break`).

## Tests first

- sites: same seed same sites; each layout only in its biomes; a surface never repeats a layout while another fits;
  counts and roles as before; pads dry and level, clear of the start, inside the field, apart; targets open (wedge,
  line of sight, from above); guards by sector and never displacing; each layout's shape (ridge ledges higher than
  either side, canyon floor lower, spread 300–600 across in 4–6 emplacements, islands by the liquid, base walls with a
  gate, network relays outside the dome).
- domes: several sources; down only when all are; back while any stands; each line drains on its own; events carry the
  live sources; the radar links each live source.
- sim: in a run every required target stands where its site says; a network's relays are optional and its dome covers
  its targets; the props keep off pads, links and lines.

## Then

The harness (curve files, `surfacefight`), a measurement of each layout's time to clear against main
(`tests/tools/siteclear.mjs`), perf files, the browser at port 5211, the review, the spec's Built section, the
roadmap line, `changes/site-layouts.md`, a verify-checklist line.
