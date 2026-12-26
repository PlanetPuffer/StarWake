# The new dropships and the stalkers in the attack

Spec: `../specs/2026-12-25-home-planet-design.md` §4 and its Built notes. Models: `shipkit/dropships.js`, `stalkers.js`, `stalkerleap.js`.

1. **The dropships in the fight.** `planLander` (45 big, foot 17, its own guns' mounts), drawn as raider `lander` (kit scale 4, worn). `sim/lander.js`: how far it
   is open (`act`), its solids flying or open, what is shot off it. `dropships.js` lets a fight's own ship stand open till its load is out. The load is planned
   as it is sent, seen aboard, and drives out by the hold's way to its lane.
2. **What comes off it**: guns, engines or fans, jaws, deck; the deck in flight takes the load.
3. **The stalker**: a load of its own from sector 7, its walk, its leap, what hits it when, what it goes for inside.
4. **Measures**: `basebands*`, base alone, three pilots at 5, 8, 12, 14, `gpuframe`, `heat`, `simtrace`.
5. The film, the documents, the review, the PR.

## Where it stands after the dropships

Done: step one, both dropships in the fight, drawn and tested. **Open before the stalker: one limit does not hold.** A good pilot in a stock ship with the usual base at sector 5 (120 fights: ten
ships, three guns, seeds 1 to 4) wins 72%, where the base branch gives 91% (limit 80, `tests/basebandsstock.test.js`); shot down in 26% where it was 7%, by frigates most, and hurt twice as much a
minute. Ruled out: the dropships' own fire (51 to 54 shots in 40 s, was 72), and shots missing the new hulls (98 to 99% of those near the middle land, was 93). Fights last longer; not yet tried: how long
the load is safe in the hold, and whether the pilots of `tests/basepilots.js` spend themselves on a dropship whose load is still aboard.
`tests/basebandsweak.test.js` misses by its two seeds at sector 5 (34% of 30), but 16 seeds give 23% on both builds.
