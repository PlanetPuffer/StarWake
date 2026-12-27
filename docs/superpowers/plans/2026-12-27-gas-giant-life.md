# The gas giant filled out (branch gas-giant-life)

The owner: "a few more things floating", and "the forks and anvil also act as a defense here".

1. `src/gen/gasfloats.js`: what floats besides the works, as plain data: where (`planFloats(seed, works)`), how each hangs or moves
   (`floatAt`), how a felled one falls (`fallAt`), its solids. Six kinds, 10 to 16 in all: way buoys and sounding balloons (shot down), a line of
   gas barges (shot down, moving), a loading station, a spent works, flare towers (cover).
2. `src/gen/shipkit/gasfloats.js`: their shapes, in the works' paints; `modelcheck` clean. Looks first, by stills.
3. `src/render/gasgiant/floats.js`: one instanced draw a kind; the flames and the smoke of the fallen in the works' own gas shader.
4. `src/sim/gasfloats.js`: solid hulls, the breakable ones also structures (points, blast, every weapon). Lightning keeps off the big ones.
5. Racks under the stern of every works (`RACK` in `src/gen/gasworks.js`), a Fork, an Anvil and a Fork on each.
   `src/sim/worksguard.js`: who rides when, in place of the surface director's groups, one for one; where an Anvil stands and a
   Fork's round. Roles `fork` and `anvil` take a `holds` (a works) beside the Organ's `fort`. `simtrace` holds the Organ to what it was.
6. Lists, radio, sounds; figures by `surfacefight` before and after; frames by `gpuframe`; film; review; PR.
